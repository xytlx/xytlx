using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using Microsoft.Win32.SafeHandles;

namespace Ferry
{
    internal sealed class Entry
    {
        internal string Name, Stamp, Hash, Id;
        internal long Size;
        internal bool Directory;
    }

    public sealed class Row
    {
        internal Entry Source, Target;
        public string Path { get; internal set; }
        public string Kind { get; internal set; }
        public bool Added { get; internal set; }
        public long Size { get { return (Source ?? Target).Size; } }
        public string SourceHash { get { return Source == null ? null : Source.Hash; } }
        public string BackupHash { get { return Added ? SourceHash : Target == null ? null : Target.Hash; } }
    }

    public sealed class Backup
    {
        static readonly StringComparer Names = StringComparer.OrdinalIgnoreCase;
        readonly Dictionary<string, Entry> source = new Dictionary<string, Entry>(Names);
        readonly Dictionary<string, Entry> target = new Dictionary<string, Entry>(Names);
        readonly string left, right;
        readonly DateTime started = DateTime.UtcNow;
        DateTime? finished;
        int attempted;
        public ReadOnlyCollection<Row> Rows { get; private set; }
        public int Missing { get; private set; }
        public int Copied { get; private set; }
        public long Bytes { get; private set; }
        public string State { get; private set; }

        static string Digest(FileStream input, FileStream output, CancellationToken token)
        {
            using (var sha = SHA256.Create()) {
                byte[] block = new byte[131072];
                int n;
                while ((n = input.Read(block, 0, block.Length)) != 0) {
                    token.ThrowIfCancellationRequested();
                    if (output != null) output.Write(block, 0, n);
                    sha.TransformBlock(block, 0, n, block, 0);
                }
                sha.TransformFinalBlock(block,0,0);
                return BitConverter.ToString(sha.Hash).Replace("-", "").ToLowerInvariant();
            }
        }

        static void Visit(Dictionary<string,Entry> tree, string root, SafeFileHandle folder, string prefix,
                          CancellationToken token, Action<string> progress, int level)
        {
            token.ThrowIfCancellationRequested();
            if (level > 128) throw new IOException("path");
            foreach (var child in Native.Entries(folder)) {
                token.ThrowIfCancellationRequested();
                string name = prefix.Length == 0 ? child.Key : prefix + "\\" + child.Key;
                Native.CheckLength(root,name);
                if (tree.ContainsKey(name)) throw new IOException("collision");
                using (var handle = Native.Open(folder,child.Key,child.Value,false)) {
                    var info = Native.Read(handle);
                    var entry = new Entry { Name=name, Directory=child.Value, Stamp=info.Stamp, Id=info.Id, Size=info.Length };
                    tree.Add(name,entry);
                    if (child.Value) Visit(tree,root,handle,name,token,progress,level+1);
                    else {
                        if (progress != null) progress(name);
                        using (var stream = new FileStream(handle,FileAccess.Read)) {
                            entry.Hash = Digest(stream,null,token);
                            if (Native.Read(handle).Stamp != info.Stamp) throw new IOException("changed");
                        }
                    }
                }
            }
        }

        Backup(Native.Root a, Native.Root b, CancellationToken token, Action<string> progress)
        {
            if (a.Ids.Contains(b.Id) || b.Ids.Contains(a.Id)) throw new IOException("nested");
            left = a.Path;
            right = b.Path;
            source.Add("",new Entry { Directory=true, Id=a.Id, Stamp=Native.Read(a.Handle).Stamp });
            target.Add("",new Entry { Directory=true, Id=b.Id, Stamp=Native.Read(b.Handle).Stamp });
            Visit(source,left,a.Handle,"",token,progress,0);
            Visit(target,right,b.Handle,"",token,progress,0);
            a.Guard();
            b.Guard();
            var list = new List<Row>();
            foreach (string name in source.Keys.Union(target.Keys,Names).OrderBy(s => s,Names)) {
                Entry src, dst;
                source.TryGetValue(name,out src);
                target.TryGetValue(name,out dst);
                if ((src != null && src.Directory) || (dst != null && dst.Directory)) {
                    if (src != null && dst != null && src.Directory != dst.Directory) throw new IOException("collision");
                    continue;
                }
                string kind = src == null ? "extra" : dst == null ? "missing" : src.Hash == dst.Hash ? "same" : "different";
                list.Add(new Row { Path=name, Source=src, Target=dst, Kind=kind });
                if (dst == null) {
                    // A valid source path can be too long under the other root.
                    Native.CheckLength(right,name);
                    Missing++;
                    Bytes += src.Size;
                }
            }
            Rows = list.AsReadOnly();
            State = "preview";
        }

        public static Backup Scan(string a, string b, CancellationToken token=default(CancellationToken),
                                  Action<string> progress=null)
        {
            using (var first = new Native.Root(a))
            using (var second = new Native.Root(b)) return new Backup(first,second,token,progress);
        }

        static bool Matches(Dictionary<string,Entry> old, Dictionary<string,Entry> current)
        {
            if (old.Count != current.Count) return false;
            foreach (var pair in old) {
                Entry e;
                if (!current.TryGetValue(pair.Key,out e) || pair.Value.Stamp != e.Stamp ||
                    pair.Value.Name != e.Name || pair.Value.Hash != e.Hash || pair.Value.Directory != e.Directory)
                    return false;
            }
            return true;
        }

        static void Stage(SafeFileHandle folder, string name, Action<FileStream> fill, Action<FileStream> verifyStage, Action verify)
        {
            string temp = ".lxgap-" + Guid.NewGuid().ToString("N") + ".part";
            using (var handle = Native.Open(folder,temp,false,true))
            using (var file = new FileStream(handle,FileAccess.ReadWrite)) {
                try {
                    fill(file);
                    file.Flush(true);
                    file.Position = 0;
                    verifyStage(file);
                    verify();
                    Native.Read(folder);
                    Native.Publish(handle,name);
                } catch {
                    Native.Discard(handle);
                    throw;
                }
            }
        }

        void Transfer(Row row, string[] parts, int index, string prefix, SafeFileHandle from,
                      SafeFileHandle to, CancellationToken token, Action<string> progress, Action guard)
        {
            token.ThrowIfCancellationRequested();
            string part = parts[index], key = prefix + part;
            if (index+1 < parts.Length) {
                Entry known;
                bool create = !target.TryGetValue(key,out known);
                using (var src = Native.Open(from,part,true,false))
                using (var dst = Native.Open(to,part,true,create)) {
                    string id = Native.Read(dst).Id;
                    if (Native.Read(src).Id != source[key].Id || (!create && known.Id != id)) throw new IOException("changed");
                    if (create) target.Add(key,new Entry { Directory=true, Id=id });
                    Transfer(row,parts,index+1,key+"\\",src,dst,token,progress,delegate {
                        guard();
                        if (Native.Read(src).Id != source[key].Id || Native.Read(dst).Id != id) throw new IOException("changed");
                    });
                }
                return;
            }
            if (progress != null) progress(row.Path);
            using (var handle = Native.Open(from,part,false,false))
            using (var input = new FileStream(handle,FileAccess.Read)) {
                if (Native.Read(handle).Stamp != row.Source.Stamp) throw new IOException("changed");
                Stage(to,part,output => {
                    if (Digest(input,output,token) != row.SourceHash) throw new IOException("changed");
                }, file => {
                    if (Digest(file,null,token) != row.SourceHash) throw new IOException("changed");
                }, delegate {
                    if (progress != null) progress("publish");
                    token.ThrowIfCancellationRequested();
                    guard();
                    if (Native.Read(handle).Stamp != row.Source.Stamp) throw new IOException("changed");
                });
            }
        }

        public void Copy(CancellationToken token=default(CancellationToken), Action<string> progress=null)
        {
            if (Interlocked.Exchange(ref attempted,1) != 0) throw new IOException("changed");
            State = "stopped";
            try {
                using (var a = new Native.Root(left))
                using (var b = new Native.Root(right)) {
                    var fresh = new Backup(a,b,token,progress);
                    if (!Matches(source,fresh.source) || !Matches(target,fresh.target)) throw new IOException("changed");
                    foreach (Row row in Rows.Where(x => x.Kind == "missing")) {
                        Transfer(row,row.Path.Split('\\'),0,"",a.Handle,b.Handle,token,progress,delegate { a.Guard(); b.Guard(); });
                        row.Added = true;
                        Copied++;
                    }
                }
                State = "done";
            } finally { finished = DateTime.UtcNow; }
        }

        public void Export(string path, bool zh)
        {
            path = Native.Local(path);
            if (!path.EndsWith(".json",StringComparison.OrdinalIgnoreCase)) throw new IOException("path");
            string parent = Path.GetDirectoryName(path);
            string filename = Path.GetFileName(path);
            if (Inside(path,left) || Inside(path,right)) throw new IOException("path");
            using (var folder = new Native.Root(parent)) {
                if (folder.Ids.Contains(source[""].Id) || folder.Ids.Contains(target[""].Id)) throw new IOException("path");
                var report = new {
                    application = "LXGapFerry", previewUtc = started.ToString("o"),
                    endUtc = finished.HasValue ? finished.Value.ToString("o") : null,
                    state = State, copied = Copied, planned = Missing,
                    files = Rows.Select(r => new {
                        path = r.Path, backupPath = r.Target == null ? (r.Added ? r.Path : null) : r.Target.Name,
                        status = r.Added ? "copied" : r.Kind,
                        result = Labels.Get(r.Added ? "copied" : r.Kind, zh),
                        sourceBytes = r.Source == null ? (long?)null : r.Source.Size,
                        backupBytes = r.Added ? r.Size : r.Target == null ? (long?)null : r.Target.Size,
                        sourceSHA256 = r.SourceHash, backupSHA256 = r.BackupHash
                    }).ToArray()
                };
                byte[] bytes = Encoding.UTF8.GetBytes(new JavaScriptSerializer { MaxJsonLength=Int32.MaxValue }.Serialize(report));
                Stage(folder.Handle,filename,o => o.Write(bytes,0,bytes.Length), f => {
                    using (var sha = SHA256.Create())
                        if (!sha.ComputeHash(f).SequenceEqual(sha.ComputeHash(bytes))) throw new IOException("changed");
                },folder.Guard);
            }
        }

        static bool Inside(string file,string folder)
        {
            return file.StartsWith(folder.TrimEnd('\\') + "\\",StringComparison.OrdinalIgnoreCase);
        }
    }
}
