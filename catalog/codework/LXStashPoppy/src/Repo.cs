
using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Text.RegularExpressions;

namespace LX {
    internal sealed class Change {
        internal string Path, Stage, Work, Reason;
        internal bool Ready {get {return Reason==null;}}
    }
    internal sealed class Snapshot {
        internal string Id, Name;
        internal DateTime Time;
    }
    internal sealed class State {
        internal readonly Dictionary<string,string> Base=new Dictionary<string,string>();
        internal readonly Dictionary<string,string> Index=new Dictionary<string,string>();
        internal readonly List<Change> Files=new List<Change>();
        internal readonly List<Snapshot> Stack=new List<Snapshot>();
        internal string Head, Branch, Fingerprint, IndexHash;
    }
    internal sealed class Item {
        internal string Path, FromIndex, ToIndex, Reason;
        internal byte[] Before, After, StagedPreview;
    }
    internal sealed class Plan {
        internal string Name, Id;
        internal State State;
        internal List<Item> Items=new List<Item>();
        internal bool Taking {get {return Id!=null;}}
        internal bool Blocked {get {return Items.Any(i=>i.Reason!=null);}}
    }

    internal sealed class Repo {
        readonly Git git;
        internal Repo(string path,string exe) {git=new Git(path,exe);}
        internal string Root { get {return git.Root;} }
        string Meta(string file) {return Path.Combine(git.Dir,file);}
        static string Hash(byte[] bytes) {using(var h=SHA256.Create()) return Convert.ToBase64String(h.ComputeHash(bytes));}
        static string Hash(string s) {return Hash(Git.Utf.GetBytes(s));}
        static string[] Parts(string s) {return s.Split(new[]{'\0'},StringSplitOptions.RemoveEmptyEntries);}
        static string Entry(Dictionary<string,string> map,string path) {
            string value;
            return map.TryGetValue(path,out value)?value:null;
        }
        static bool Regular(string e) {return e!=null && (e.StartsWith("100644 ")||e.StartsWith("100755 "));}
        static byte[] Load(string path) {
            Guard.Need(new FileInfo(path).Length<=Git.Limit,"size",Path.GetFileName(path));
            return File.ReadAllBytes(path);
        }
        byte[] Work(string path) {
            var p=git.PathOf(path);
            Git.Plain(p);
            return Load(p);
        }
        static string Oid(string e) {return e.Substring(7);}
        byte[] Blob(string e) {
            Guard.Need(Regular(e));
            return git.Run("cat-file blob "+Oid(e));
        }
        void Parse(string output,bool index,Dictionary<string,string> map) {
            var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach(string line in Parts(output)) {
                int tab=line.IndexOf('\t');
                Guard.Need(tab>0);
                string[] fields=line.Substring(0,tab).Split(' ');
                if(index) Guard.Need(fields.Length==4 && fields[0]=="H" && fields[3]=="0","special");
                else Guard.Need(fields.Length==3);
                var path=line.Substring(tab+1);
                var mode=fields[index?1:0];
                Guard.Need(mode!="160000","module",path);
                Guard.Need(mode!="120000","link",path);
                Guard.Need(Regex.IsMatch(fields[2],"^[0-9a-f]{40}$") && seen.Add(path),"path",path);
                map.Add(path,mode+" "+fields[2]);
            }
        }
        Dictionary<string,string> Tree(string id) {
            var map=new Dictionary<string,string>();
            Parse(git.Text("ls-tree -rz "+id),false,map);
            return map;
        }
        static string Delta(string a,string b) {
            return a==b?"same":(a==null?"added":(b==null?"deleted":"modified"));
        }

        internal State Scan() {
            git.Validate();
            var s=new State();
            var signature=new StringBuilder();
            s.Head=git.Id("rev-parse --verify HEAD");
            var head=File.ReadAllText(Meta("HEAD")).Trim();
            s.Branch=head.StartsWith("ref: refs/heads/")?head.Substring(16):s.Head.Substring(0,10);
            s.IndexHash=Hash(Load(Meta("index")));
            signature.AppendLine(Root).AppendLine(head).AppendLine(s.Head).AppendLine(s.IndexHash)
                .AppendLine(Hash(Load(Meta("config"))));
            Parse(git.Text("ls-files -v --stage -z"),true,s.Index);
            Parse(git.Text("ls-tree -rz "+s.Head),false,s.Base);
            var output=git.Text("status --porcelain=v1 -z --untracked-files=all --no-renames --ignore-submodules=all");
            signature.AppendLine(Hash(output));
            foreach(var row in Parts(output)) {
                Guard.Need(row.Length>3);
                string name=row.Substring(3);
                var file=git.PathOf(name);
                var b=Entry(s.Base,name); var i=Entry(s.Index,name);
                string reason=null;
                if(row.StartsWith("??")) reason="untracked";
                else if(!Regular(b)||!Regular(i)||b.Substring(0,6)!=i.Substring(0,6)||!File.Exists(file))
                    reason="structural";
                else if((File.GetAttributes(file)&FileAttributes.ReadOnly)!=0) reason="readonly";
                else if(new FileInfo(file).Length>Git.Limit) reason="size";
                // Status alone cannot distinguish two revisions of an untracked file.
                if(File.Exists(file)) {
                    Git.Plain(file);
                    var info=new FileInfo(file);
                    signature.AppendLine(info.Attributes.ToString());
                    if(info.Length<=Git.Limit) signature.AppendLine(Hash(Load(file)));
                    else signature.AppendLine(info.Length+"-"+info.LastWriteTimeUtc.Ticks);
                }
                var stage=Delta(b,i);
                string work=row[1]==' '?"same":row[1]=='?'?"untracked":row[1]=='D'?"deleted":"modified";
                s.Files.Add(new Change {Path=name,Stage=stage,Work=work,Reason=reason});
            }
            var top=git.Text("for-each-ref --format=%(objectname) refs/stash").Trim();
            if(top!="") {
                var list=git.Text("reflog show -100 --format=%H%x09%ct%x09%gs refs/stash");
                signature.AppendLine(Hash(list));
                foreach(string row in list.Split(new[]{'\n'},StringSplitOptions.RemoveEmptyEntries)) {
                    var cols=row.TrimEnd('\r').Split(new[]{'\t'},3);
                    Guard.Need(cols.Length==3 && Regex.IsMatch(cols[0],"^[a-f0-9]{40}$"));
                    s.Stack.Add(new Snapshot{Id=cols[0],Name=cols[2],
                        Time=DateTimeOffset.FromUnixTimeSeconds(long.Parse(cols[1])).LocalDateTime});
                }
                Guard.Need(s.Stack.Count>0 && s.Stack[0].Id==top,"special","refs/stash");
            }
            s.Fingerprint=Hash(signature.ToString());
            return s;
        }

        internal Plan Save(State s,IEnumerable<string> paths,string name) {
            git.Validate();
            name=(name??"").Trim();
            Guard.Need(name.Length>0 && name.Length<=80 && !Regex.IsMatch(name,@"[""\\\p{Cc}\p{Cf}]"),"name");
            var plan=new Plan{State=s,Name=name};
            long size=0;
            foreach(string path in paths.Distinct()) {
                var change=s.Files.FirstOrDefault(c=>c.Path==path);
                Guard.Need(change!=null && change.Ready,"structural",path);
                byte[] before=Work(path), after=Blob(s.Base[path]);
                size+=before.Length+after.Length;
                Guard.Need(size<=64L*1024*1024 && plan.Items.Count<100,"size");
                Guard.Need(s.Index[path]!=s.Base[path] || !before.SequenceEqual(after),"changed",path);
                plan.Items.Add(new Item{Path=path,FromIndex=s.Index[path],ToIndex=s.Base[path],Before=before,After=after,StagedPreview=Blob(s.Index[path]).Take(4097).ToArray()});
            }
            Guard.Need(plan.Items.Count>0,"select");
            return plan;
        }

        internal Plan Restore(State s,string id) {
            git.Validate();
            var snap=s.Stack.FirstOrDefault(x=>x.Id==id);
            Guard.Need(snap!=null,"changed");
            var parents=git.Text("rev-list --parents -1 "+id).Trim().Split(' ');
            Guard.Need(parents.Length==3 && parents[1]==s.Head,"base");
            Guard.Need(git.Text("rev-list --parents -1 "+parents[2]).Trim()==parents[2]+" "+s.Head,"base");
            var index=Tree(parents[2]); var work=Tree(id);
            var plan=new Plan{State=s,Id=id,Name=snap.Name};
            long size=0;
            foreach(var path in s.Base.Keys.Union(index.Keys).Union(work.Keys)) {
                var b=Entry(s.Base,path); var i=Entry(index,path); var w=Entry(work,path);
                if(b==i&&b==w) continue;
                var item=new Item{Path=path,FromIndex=Entry(s.Index,path),ToIndex=i};
                plan.Items.Add(item);
                Guard.Need(plan.Items.Count<=100,"size");
                var p=git.PathOf(path);
                if(!Regular(b)||!Regular(i)||!Regular(w)||b.Substring(0,6)!=i.Substring(0,6)||
                    b.Substring(0,6)!=w.Substring(0,6)) {item.Reason="structural";continue;}
                if(item.FromIndex!=b) {item.Reason="indexConflict";continue;}
                if(!File.Exists(p)) {item.Reason="missing";continue;}
                if((File.GetAttributes(p)&FileAttributes.ReadOnly)!=0) {item.Reason="readonly";continue;}
                item.Before=Work(path);
                if(!item.Before.SequenceEqual(Blob(b))) {item.Reason="workConflict";continue;}
                item.After=Blob(w); item.StagedPreview=(w==i?item.After:Blob(i)).Take(4097).ToArray(); size+=item.Before.Length+item.After.Length;
                Guard.Need(size<=64L*1024*1024,"size");
            }
            Guard.Need(plan.Items.Count>0,"unsupported");
            return plan;
        }

        // A normal path-limited stash may carry unrelated staged blobs in
        // its second parent. Build both trees from HEAD using only the plan.
        void SetEntries(string index,Plan plan,Func<Item,string> pick) {
            var lines=new StringBuilder();
            foreach(var item in plan.Items) lines.Append(pick(item)).Append('\t').Append(item.Path).Append('\0');
            git.Run("update-index -z --index-info",Git.Utf.GetBytes(lines.ToString()),index);
        }
        string BuildStash(Plan plan,string scratch) {
            var head=plan.State.Head;
            git.Run("read-tree "+head,null,scratch);
            SetEntries(scratch,plan,i=>i.FromIndex);
            var it=git.Id("write-tree",null,scratch);
            var parent=git.Id("commit-tree "+it+" -p "+head,Git.Utf.GetBytes("Index "+Guid.NewGuid().ToString("N")+"\n"));
            SetEntries(scratch,plan,i=>i.FromIndex.Substring(0,7)+git.Id("hash-object -w --no-filters --stdin",i.Before));
            var wt=git.Id("write-tree",null,scratch);
            return git.Id("commit-tree "+wt+" -p "+head+" -p "+parent,Git.Utf.GetBytes(plan.Name+"\n"));
        }

        void CheckState(Plan plan) {
            Guard.Need(plan.State.Fingerprint==Scan().Fingerprint,"changed");
            foreach(var item in plan.Items)
                Guard.Need(item.Before.SequenceEqual(Work(item.Path)),"changed",item.Path);
        }
        static void Cleanup(string path) {
            try { if(File.Exists(path)) File.Delete(path); } catch(IOException) {} catch(UnauthorizedAccessException) {}
        }

        // Keep original files until the index can be published. If the OS
        // refuses rollback, leave the backups and their path map for recovery.
        internal void Apply(Plan plan) {
            Guard.Need(!plan.Blocked,"conflict");
            string index=Meta("index"), gate=index+".lock";
            git.Validate();
            Guard.Need(!File.Exists(gate),"locked");
            var folder=Meta("lx-"+Guid.NewGuid().ToString("N"));
            bool owned=false, retain=false, saved=false;
            var backups=new List<Item>();
            var readers=new List<FileStream>();
            try {
                using(var lease=new FileStream(gate,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                    owned=true;
                    CheckState(plan);
                    Directory.CreateDirectory(folder);
                    var scratch=Path.Combine(folder,"tmp");
                    string oid=plan.Taking?null:BuildStash(plan,scratch);
                    var next=Path.Combine(folder,"next");
                    File.Copy(index,next);
                    SetEntries(next,plan,i=>i.ToIndex);
                    var nextBytes=Load(next);
                    lease.Write(nextBytes,0,nextBytes.Length);
                    lease.Flush(true);
                    File.Copy(index,Path.Combine(folder,"original.index"));
                    File.WriteAllLines(Path.Combine(folder,"paths.txt"),plan.Items.Select(i=>i.Path),Git.Utf);
                    for(int n=0;n<plan.Items.Count;n++) {
                        var item=plan.Items[n];
                        File.WriteAllBytes(Path.Combine(folder,"new"+n),item.After);
                        readers.Add(new FileStream(git.PathOf(item.Path),FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete));
                    }
                    CheckState(plan);
                    if(!plan.Taking) {
                        var old=plan.State.Stack.Count==0?new string('0',40):plan.State.Stack[0].Id;
                        git.Run("update-ref --no-deref --create-reflog -m "+Git.Quote(plan.Name)+" refs/stash "+oid+" "+old);
                        saved=true;
                    }
                    for(int n=0;n<plan.Items.Count;n++) {
                        var item=plan.Items[n];
                        if(item.After.SequenceEqual(item.Before)) continue;
                        Guard.Need(item.Before.SequenceEqual(Work(item.Path)),"changed",item.Path);
                        var backup=Path.Combine(folder,"old"+n);
                        File.Replace(Path.Combine(folder,"new"+n),git.PathOf(item.Path),backup);
                        backups.Add(item);
                        Guard.Need(Load(backup).SequenceEqual(item.Before),"changed",item.Path);
                    }
                    Guard.Need(Hash(Load(index))==plan.State.IndexHash &&
                        plan.State.Head==git.Id("rev-parse --verify HEAD"),"changed");
                    foreach(var item in plan.Items)
                        Guard.Need(item.After.SequenceEqual(Work(item.Path)),"changed",item.Path);
                }
                File.Replace(gate,index,null);
                owned=false;
            } catch (Exception error) {
                // ReplaceFile needs write access to the replacement (our original file).
                // Release our own read handles before using those backups.
                foreach(var reader in readers) reader.Dispose();
                readers.Clear();
                foreach(var item in backups.AsEnumerable().Reverse()) {
                    try {
                        int n=plan.Items.IndexOf(item);
                        Guard.Need(Work(item.Path).SequenceEqual(item.After),"changed");
                        File.Replace(Path.Combine(folder,"old"+n),git.PathOf(item.Path),null);
                    } catch(Exception) {retain=true;}
                }
                if(retain) throw new Guard("recovery",folder);
                if(saved) throw new Guard("kept");
                if(error is Guard) throw;
                throw new Guard("write");
            } finally {
                foreach(var r in readers) r.Dispose();
                if(owned) Cleanup(gate);
                if(!retain && Directory.Exists(folder)) {
                    try {Directory.Delete(folder,true);} catch(IOException) {} catch(UnauthorizedAccessException) {}
                }
            }
        }
    }
}
