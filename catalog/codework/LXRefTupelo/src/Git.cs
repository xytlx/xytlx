using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace Tupelo
{
    public sealed class Ref
    {
        public string Name, Object;
        public override string ToString() { return Name; }
    }

    public sealed class Commit
    {
        public string Id, Side, Author, Date, Title;
        public bool Match, Boundary;
        public readonly List<Commit> Peers = new List<Commit>();
        public string[] Parents;
        public string Short { get { return Id.Substring(0, 8); } }
        public bool Merge { get { return Parents.Length > 1; } }
        public bool Contains(string query)
        {
            return new[] { Id, Title, Author, Date }.Any(
                field => field.IndexOf(query, StringComparison.OrdinalIgnoreCase) >= 0);
        }
    }

    public sealed class Snapshot
    {
        public string Root, Left, Right, LeftId, RightId;
        public bool Shallow;
        public readonly List<Commit> All = new List<Commit>();
        public List<Commit> Side(string key) { return All.Where(c => c.Side == key).ToList(); }

        public void Save(string path, bool zh)
        {
            // Plain text only. Never truncate an existing file, even through a hard link.
            try
            {
                string full = History.Local(path);
                if (full.StartsWith(Root.TrimEnd('\\') + "\\", StringComparison.OrdinalIgnoreCase)
                    || Path.GetExtension(full).ToLowerInvariant() != ".txt" || full.IndexOf(':', 2) >= 0)
                    throw new Exception("inside");
                var text = new StringBuilder("LXRefTupelo  0.1.0\r\n");
                text.AppendLine((zh ? "左侧  " : "Left   ") + Left + "  " + LeftId);
                text.AppendLine((zh ? "右侧  " : "Right  ") + Right + "  " + RightId);
                text.AppendLine(zh ? "补丁等效不代表语义一致。合并提交不参与补丁匹配。" :
                    "Matching patches may behave differently. Merge commits are excluded from patch matching.");
                if (Shallow) text.AppendLine(zh ? "浅库，历史不完整。" : "Shallow repository. History is incomplete.");
                if (!All.Any(c => c.Side == "B"))
                    text.AppendLine(Shallow ? (zh ? "本地未见共同祖先。" : "No visible common base.") :
                        (zh ? "历史无关。" : "Unrelated histories."));
                foreach (var c in All)
                {
                    string side = c.Side == "B" ? (zh ? "共同祖先" : "Base") :
                        c.Side == "L" ? (zh ? "仅左侧" : "Left only") : (zh ? "仅右侧" : "Right only");
                    text.AppendLine();
                    text.AppendLine("[ ] " + side + "  " + c.Id + "  " + c.Date +
                        (c.Match ? (zh ? "  等效补丁" : "  Patch match") : "") +
                        (c.Boundary ? (zh ? "  浅库边界" : "  Shallow boundary") : ""));
                    text.AppendLine("    " + c.Title);
                    foreach (var peer in c.Peers)
                        text.AppendLine((zh ? "    对应提交  " : "    Counterpart  ") + peer.Id);
                    if (c.Match && c.Peers.Count == 0)
                        text.AppendLine(zh ? "    对应编号未确定" : "    Counterpart ID unresolved");
                    if (c.Parents.Length != 0)
                        text.AppendLine((zh ? "    父提交  " : "    Parents  ") + String.Join(" ", c.Parents));
                }
                using (var file = new FileStream(full, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                using (var w = new StreamWriter(file, new UTF8Encoding(true))) w.Write(text.ToString());
            }
            catch (Exception e) { throw new Exception(e.Message == "inside" ? "inside" : "save"); }
        }
    }

    public sealed class History
    {
        public string Root, Current;
        public readonly List<Ref> Refs = new List<Ref>();
        readonly HashSet<string> shallow = new HashSet<string>(StringComparer.Ordinal);
        string git, objects;
        int width;
        const int Max = 32 * 1024 * 1024;

        [System.Runtime.InteropServices.DllImport("kernel32.dll", CharSet=System.Runtime.InteropServices.CharSet.Unicode)]
        static extern uint GetLongPathName(string path, StringBuilder result, uint length);

        internal static string Local(string path)
        {
            if (String.IsNullOrWhiteSpace(path) || !Regex.IsMatch(path, @"^[A-Za-z]:[\\/]"))
                throw new Exception("local");
            var full = Path.GetFullPath(path);
            if (new DriveInfo(full.Substring(0, 3)).DriveType != DriveType.Fixed)
                throw new Exception("local");
            for (var dir = new DirectoryInfo(full); dir != null; dir = dir.Parent)
                if ((dir.Exists || File.Exists(dir.FullName)) &&
                    (File.GetAttributes(dir.FullName) & FileAttributes.ReparsePoint) != 0)
                    throw new Exception("local");
            // Compare canonical directory names, including Windows short aliases.
            bool directory = Directory.Exists(full);
            string folder = directory ? full : Path.GetDirectoryName(full);
            if (Directory.Exists(folder))
            {
                var canonical = new StringBuilder(32768);
                uint length = GetLongPathName(folder,canonical,(uint)canonical.Capacity);
                if (length==0 || length>=canonical.Capacity) throw new Exception("local");
                full = directory ? canonical.ToString() : Path.Combine(canonical.ToString(),Path.GetFileName(full));
            }
            return full;
        }

        public static string FindGit()
        {
            var dirs = new[] { Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles) + @"\Git\cmd",
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) + @"\Programs\Git\cmd" }
                .Concat((Environment.GetEnvironmentVariable("PATH") ?? "").Split(';'));
            foreach (string dir in dirs)
            {
                try
                {
                    string f = Local(Path.Combine(dir.Trim('"'), "git.exe"));
                    if (File.Exists(f)) return f;
                }
                catch { }
            }
            throw new Exception("git");
        }

        static string Read(string file)
        {
            if (new FileInfo(Local(file)).Length > Max) throw new Exception("limit");
            return File.ReadAllText(file, new UTF8Encoding(false, true)).Trim();
        }

        static void CheckPath(string path)
        {
            if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
                throw new Exception("local");
        }

        // Take a snapshot of plain file refs only. Never read repository configuration,
        // invoke a shell or pass path / ref text supplied by the repository as options.
        public static History Open(string path, string executable = null)
        {
            var h = new History();
            h.Root = Local(path);
            var selected = new DirectoryInfo(h.Root);
            if (selected.Name.Equals(".git", StringComparison.OrdinalIgnoreCase) && selected.Parent!=null)
                h.Root = selected.Parent.FullName;
            var d = Path.Combine(h.Root, ".git");
            if (File.Exists(d)) throw new Exception("format");
            if (!Directory.Exists(d)) d = h.Root;
            if (!Directory.Exists(d)) throw new Exception("repo");
            Local(d);
            string head = Path.Combine(d, "HEAD"), refs = Path.Combine(d, "refs");
            h.objects = Path.Combine(d, "objects");
            if (!File.Exists(head) || !Directory.Exists(refs) || !Directory.Exists(h.objects))
                throw new Exception("repo");
            Local(refs);
            Local(h.objects);
            foreach (var sub in Directory.GetDirectories(h.objects)) CheckPath(sub);
            foreach (var sub in new[] { "pack", "info" })
            {
                var folder = Path.Combine(h.objects, sub);
                if (Directory.Exists(folder)) foreach (var f in Directory.GetFiles(folder)) CheckPath(f);
            }
            if (File.Exists(Path.Combine(h.objects, "info", "alternates")) ||
                Directory.Exists(Path.Combine(d, "reftable"))) throw new Exception("format");

            var map = new SortedDictionary<string, string>(StringComparer.Ordinal);
            string packed = Path.Combine(d, "packed-refs");
            if (File.Exists(packed))
                foreach (string line in Read(packed).Split('\n'))
                {
                    string[] parts = line.TrimEnd('\r').Split(' ');
                    if (parts.Length == 2 && (parts[1].StartsWith("refs/heads/") || parts[1].StartsWith("refs/tags/")))
                        map[parts[1]] = parts[0];
                }
            foreach (string kind in new[] { "heads", "tags" })
            {
                var pending = new Stack<string>();
                var root = Path.Combine(refs, kind);
                if (Directory.Exists(root)) pending.Push(root);
                while (pending.Count > 0)
                {
                    var folder = pending.Pop();
                    CheckPath(folder);
                    foreach (var child in Directory.GetDirectories(folder)) pending.Push(child);
                    foreach (var f in Directory.GetFiles(folder))
                        if (!f.EndsWith(".lock", StringComparison.OrdinalIgnoreCase))
                            map["refs/" + kind + f.Substring(root.Length).Replace('\\', '/')] = Read(f);
                }
            }
            string current = Read(head);
            if (current.StartsWith("ref: refs/heads/")) h.Current = current.Substring(16);
            else if (IsId(current)) { map["HEAD"] = current; h.Current = "HEAD"; }
            foreach (var item in map)
            {
                if (!IsId(item.Value) || (h.width != 0 && h.width != item.Value.Length)) throw new Exception("format");
                h.width = item.Value.Length;
                string name = item.Key == "HEAD" ? "HEAD" : item.Key.StartsWith("refs/tags/") ?
                    "tag: " + item.Key.Substring(10) : item.Key.Substring(11);
                h.Refs.Add(new Ref { Name = name, Object = item.Value });
            }
            if (h.Refs.Count == 0) throw new Exception("empty");
            string shallowFile = Path.Combine(d, "shallow");
            if (File.Exists(shallowFile))
                foreach (var id in Read(shallowFile).Split(new[] { '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    if (!IsId(id)) throw new Exception("format");
                    h.shallow.Add(id);
                }
            h.git = executable == null ? FindGit() : Local(executable);
            if (!File.Exists(h.git)) throw new Exception("git");
            return h;
        }

        static bool IsId(string id) { return Regex.IsMatch(id, @"\A(?:[0-9a-f]{40}|[0-9a-f]{64})\z"); }

        // Each call has an unrelated, disposable Git directory and no remote or hook definitions.
        // The real object directory is the only Git database it can see.
        string Run(string args, bool absentOk = false, string input = null, bool binary = false)
        {
            var work = Local(Path.Combine(Path.GetTempPath(), "ref-" + Guid.NewGuid().ToString("N")));
            Directory.CreateDirectory(work);
            try
            {
                Directory.CreateDirectory(Path.Combine(work, "refs"));
                File.WriteAllText(Path.Combine(work, "HEAD"), "ref: refs/heads/unused\n");
                File.WriteAllText(Path.Combine(work, "config"), "[core]\n bare=true\n" +
                    (width == 64 ? " repositoryformatversion=1\n[extensions]\n objectformat=sha256\n" : ""));
                if (shallow.Count > 0)
                    File.WriteAllText(Path.Combine(work, "shallow"), String.Join("\n", shallow) + "\n");
                var info = new ProcessStartInfo(git,
                    "--no-pager --no-lazy-fetch --no-replace-objects -c core.hooksPath=NUL -c core.fsmonitor=false " +
                    "-c protocol.allow=never -c maintenance.auto=false -c gc.auto=0 -c log.showSignature=false " +
                    "-c diff.renames=false -c color.ui=false " + args);
                info.UseShellExecute = false;
                info.WorkingDirectory = work;
                info.CreateNoWindow = true;
                info.RedirectStandardOutput = info.RedirectStandardError = info.RedirectStandardInput = true;
                // ISO-8859-1 is a lossless byte mapping for the internal patch stream.
                info.StandardOutputEncoding = binary ? Encoding.GetEncoding(28591) : new UTF8Encoding(false);
                var env = info.EnvironmentVariables;
                env.Clear();
                foreach (var k in new[] { "SystemRoot", "WINDIR", "TEMP", "TMP", "SystemDrive" })
                    env[k] = Environment.GetEnvironmentVariable(k) ?? "";
                env["PATH"] = Path.GetDirectoryName(git) + ";" + Environment.SystemDirectory;
                env["GIT_DIR"] = work;
                env["GIT_OBJECT_DIRECTORY"] = objects;
                env["GIT_CONFIG_NOSYSTEM"] = env["GIT_ATTR_NOSYSTEM"] = env["GIT_NO_LAZY_FETCH"] = "1";
                env["GIT_CONFIG_GLOBAL"] = "NUL";
                env["GIT_OPTIONAL_LOCKS"] = env["GIT_TERMINAL_PROMPT"] = env["GIT_PROTOCOL_FROM_USER"] = "0";
                env["GIT_ALLOW_PROTOCOL"] = "none";
                env["HOME"] = env["USERPROFILE"] = work;
                env["LC_ALL"] = "C";
                using (var p = Process.Start(info))
                {
                    Task send = null;
                    if (input == null) p.StandardInput.Close();
                    else send = Task.Run(() => {
                        using (var stream = p.StandardInput.BaseStream)
                        {
                            var bytes = Encoding.GetEncoding(28591).GetBytes(input);
                            stream.Write(bytes, 0, bytes.Length);
                        }
                    });
                    var err = p.StandardError.ReadToEndAsync();
                    var output = Task.Run(() => {
                        char[] buffer = new char[8192];
                        int count;
                        var result = new StringBuilder();
                        while ((count = p.StandardOutput.Read(buffer, 0, buffer.Length)) > 0)
                        {
                            if (result.Length + count > Max)
                            {
                                try { p.Kill(); } catch { }
                                throw new Exception("limit");
                            }
                            result.Append(buffer, 0, count);
                        }
                        return result.ToString();
                    });
                    if (!p.WaitForExit(45000))
                    {
                        try { p.Kill(); } catch { }
                        throw new Exception("timeout");
                    }
                    if (send != null) send.GetAwaiter().GetResult();
                    string data = output.GetAwaiter().GetResult();
                    string error = err.GetAwaiter().GetResult();
                    if (p.ExitCode == 1 && absentOk && error.Length == 0) return "";
                    if (p.ExitCode != 0) throw new Exception(error.Contains("no-lazy-fetch") ? "git" : "read");
                    return data;
                }
            }
            finally { try { Directory.Delete(work, true); } catch { } }
        }

        const string Fields = "--format=%m%H%x00%P%x00%an%x00%as%x00%s -z --encoding=UTF-8 --no-ext-diff --no-textconv ";
        static string Safe(string s)
        {
            return Regex.Replace(s, @"[\p{Cc}\u202a-\u202e\u2066-\u2069]", x => "\\u" + ((int)x.Value[0]).ToString("x4"));
        }

        void Add(Snapshot s, string raw, bool common)
        {
            var parts = raw.Split('\0');
            if ((parts.Length - 1) % 5 != 0) throw new Exception("read");
            for (int i = 0; i < parts.Length - 1; i += 5)
            {
                string id = parts[i].Substring(1);
                if (!IsId(id)) throw new Exception("read");
                var parents = parts[i+1].Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
                if (!parents.All(IsId)) throw new Exception("read");
                s.All.Add(new Commit {
                    Id = id, Side = common ? "B" : parts[i][0] == '<' ? "L" : "R",
                    Parents = parents, Author = Safe(parts[i+2]), Date = parts[i+3],
                    Title = Safe(parts[i+4]), Boundary = shallow.Contains(id)
                });
            }
        }

        public Snapshot Compare(Ref a, Ref b)
        {
            if (!Refs.Contains(a) || !Refs.Contains(b) || !IsId(a.Object) || !IsId(b.Object))
                throw new Exception("read");
            var tips = Run("rev-parse " + a.Object + "^{commit} " + b.Object + "^{commit}")
                .Split(new[] { '\r','\n' }, StringSplitOptions.RemoveEmptyEntries);
            if (tips.Length != 2 || !tips.All(IsId)) throw new Exception("read");
            var s = new Snapshot { Root = Root, Left = a.Name, Right = b.Name,
                LeftId = tips[0], RightId = tips[1], Shallow = shallow.Count != 0 };
            var range = tips[0] + "..." + tips[1] + " --";
            Add(s, Run("log --topo-order --left-right " + Fields + range), false);
            if (s.All.Any(c => c.Side == "L") && s.All.Any(c => c.Side == "R"))
            {
                var matched = new HashSet<string>(Run("rev-list --no-merges --left-right --cherry-mark " + range)
                    .Split('\n').Where(x => x.StartsWith("=")).Select(x => x.Substring(1).Trim()));
                foreach (var c in s.All) c.Match = matched.Contains(c.Id);
                IdentifyPeers(s.All.Where(c => c.Match).ToList());
            }
            var bases = Run("merge-base --all " + tips[0] + " " + tips[1], true)
                .Split(new[] { '\r','\n' }, StringSplitOptions.RemoveEmptyEntries);
            if (bases.Length > 0)
            {
                if (!bases.All(IsId)) throw new Exception("read");
                Add(s, Run("log --no-walk=unsorted " + Fields + String.Join(" ", bases) + " --"), true);
            }
            return s;
        }

        // Cherry marks decide membership. Stable patch IDs only disambiguate the
        // opposite commits. Keep unresolved marks if patch material is too large.
        void IdentifyPeers(List<Commit> candidates)
        {
            if (candidates.Count < 2 || candidates.Count > 200) return;
            if (candidates.Count == 2 && candidates[0].Side != candidates[1].Side)
            {
                candidates[0].Peers.Add(candidates[1]);
                candidates[1].Peers.Add(candidates[0]);
                return;
            }
            try
            {
                string patch = Run("log --no-walk=unsorted --no-renames --no-textconv --no-ext-diff " +
                    "--format=commit%x20%H --binary -p " + String.Join(" ", candidates.Select(c=>c.Id)) + " --",
                    false, null, true);
                var groups = Run("patch-id --stable",false,patch).Split('\n')
                    .Select(line=>line.Trim().Split(' ')).Where(pair=>pair.Length==2 && pair.All(IsId))
                    .GroupBy(pair=>pair[0]);
                foreach (var group in groups)
                {
                    var ids = new HashSet<string>(group.Select(pair=>pair[1]));
                    var peers = candidates.Where(c=>ids.Contains(c.Id)).ToArray();
                    foreach (var item in peers) item.Peers.AddRange(peers.Where(p=>p.Side!=item.Side));
                }
            }
            catch (Exception) { /* Unresolved counterpart is explicitly reported. */ }
        }

        public string[] Files(Commit c)
        {
            if (c.Boundary) throw new Exception("boundary");
            if (!IsId(c.Id) || !c.Parents.All(IsId)) throw new Exception("read");
            string revisions = (c.Parents.Length == 0 ? "--root " : c.Parents[0] + " ") + c.Id;
            string[] fields = Run("diff-tree -r --no-renames --no-commit-id --no-ext-diff --no-textconv " +
                "--ignore-submodules=none --name-status -z " + revisions + " --").Split('\0');
            var result = new List<string>();
            for (int i = 0; i < fields.Length-1; i += 2)
                result.Add(fields[i] + "  " + Safe(fields[i+1]));
            return result.ToArray();
        }
    }
}