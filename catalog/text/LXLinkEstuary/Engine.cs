using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;

namespace Estuary
{
    public enum Status { Ready, Missing, Conflict, Review }

    public sealed class Problem : Exception
    {
        public readonly string Key, Detail;
        public Problem(string key, string detail = "") : base(key+" "+detail) { Key=key; Detail=detail; }
        public string Describe(bool zh)
        {
            string message;
            switch (Key) {
                case "local": message = zh ? "请选择本机磁盘上的普通文件夹。" : "Choose a regular folder on a local drive."; break;
                case "linked": message = zh ? "检测到链接或联接。请改用不含链接的本地文件夹。" : "A file link or junction was found. Choose a local folder without links."; break;
                case "empty": message = zh ? "未找到 .md 笔记。请选择其他文件夹。" : "No .md notes found. Choose a different folder."; break;
                case "encoding": message = zh ? "请先将这篇笔记另存为 UTF-8 文本。" : "Save this note as UTF-8 text before scanning."; break;
                case "size": message = zh ? "超出处理上限。请分成较小的笔记集再试。" : "This collection exceeds the limit. Try a smaller set of notes."; break;
                case "changed": message = zh ? "笔记已更改。请重新扫描后再导出。" : "Notes changed. Scan again before saving."; break;
                case "nested": message = zh ? "请选择原笔记文件夹以外的位置。" : "Choose a destination outside the notes folder."; break;
                case "write": message = zh ? "保存中断。请检查空间与权限，舍弃不完整的副本后重试。" : "Save interrupted. Check space and permissions. Discard any partial copy and retry."; break;
                default: message = zh ? "读取失败。请检查路径长度和权限，重新选择文件夹。" : "Check path lengths and read access, then choose the folder again."; break;
            }
            return message + (Detail.Length==0 ? "" : "  "+Detail);
        }
    }

    public sealed class Row
    {
        public string Source, Literal, Replacement;
        public int Line, Column;
        internal int Start;
        public Status State;
        public List<string> Paths = new List<string>();
        internal string Reason;
        public string Explain(bool zh)
        {
            switch (Reason) {
                case "ready": return zh ? "唯一匹配，副本中将替换为相对链接。" : "One match. The copy will use a relative link.";
                case "heading": return zh ? "笔记和标题均唯一。请在目标编辑器中复查锚点。" : "Unique note and heading. Check the anchor in your target editor.";
                case "missing": return zh ? "没有匹配的笔记，保留原文。" : "No matching note. Original text kept.";
                case "conflict": return zh ? "多个路径匹配，保留原文。" : "Several paths match. Original text kept.";
                case "anchor": return zh ? "无法确认唯一的普通标题，保留原文。" : "No unique plain heading confirmed. Original text kept.";
                case "embed": return zh ? "嵌入语法，保留原文。" : "Embedded content. Original text kept.";
                default: return zh ? "格式或路径不确定，保留原文。" : "Unsupported syntax or path. Original text kept.";
            }
        }
    }

    public sealed class Note
    {
        public string Path;
        internal string Text;
        internal bool Bom;
        internal List<Row> Links = new List<Row>();
        internal Dictionary<string,List<string>> Headings = new Dictionary<string,List<string>>();
        internal byte[] Output()
        {
            var text = new StringBuilder();
            int next = 0;
            foreach (Row r in Links) if (r.State == Status.Ready) {
                text.Append(Text,next,r.Start-next).Append(r.Replacement);
                next = r.Start+r.Literal.Length;
            }
            text.Append(Text,next,Text.Length-next);
            return Encoding.UTF8.GetBytes((Bom ? "\uFEFF" : "") + text);
        }
    }

    public sealed class Book
    {
        internal string Root;
        public readonly List<Note> Notes = new List<Note>();
        public readonly List<Row> Rows = new List<Row>();
        public string Name { get { return Path.GetFileName(Root); } }
    }

    public static class Engine
    {
        static readonly StringComparer Names = StringComparer.OrdinalIgnoreCase;
        static readonly UTF8Encoding Strict = new UTF8Encoding(false,true);
        static readonly Regex Heading = new Regex(@"^ {0,3}#{1,6}[ \t]+(.+)$");
        static readonly Regex Plain = new Regex(@"^[\p{L}\p{Nd}_-]+( [\p{L}\p{Nd}_-]+)*$");
        static readonly Regex Fence = new Regex(@"^(?: {0,3}>[ \t]?)*[ \t]*(" + "\u0060" + @"{3,}|~{3,})(.*)$");

        [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
        static extern bool CreateDirectory(string path, IntPtr security);
        [DllImport("kernel32.dll", CharSet=CharSet.Unicode)]
        static extern uint GetLongPathName(string path, StringBuilder buffer, uint capacity);

        static FileAttributes Inspect(string path)
        {
            var attr = File.GetAttributes(path);
            if ((attr & FileAttributes.ReparsePoint) != 0) throw new Problem("linked",Path.GetFileName(path));
            return attr;
        }

        internal static string LocalFolder(string path)
        {
            if (String.IsNullOrWhiteSpace(path) || !Regex.IsMatch(path,@"^[A-Za-z]:[\\/]") ||
                path.IndexOf(':',2)>=0) throw new Problem("local");
            string full = Path.GetFullPath(path);
            string drive = Path.GetPathRoot(full);
            DriveType kind = new DriveInfo(drive).DriveType;
            if (kind != DriveType.Fixed && kind != DriveType.Removable && kind != DriveType.Ram)
                throw new Problem("local");
            string current = drive;
            foreach (string part in full.Substring(drive.Length).Split(new[]{'\\'},StringSplitOptions.RemoveEmptyEntries)) {
                current = Path.Combine(current,part);
                if ((Inspect(current) & FileAttributes.Directory)==0) throw new Problem("local");
            }
            var buffer = new StringBuilder(32768);
            uint n = GetLongPathName(current,buffer,(uint)buffer.Capacity);
            if (n==0 || n>=buffer.Capacity) throw new Problem("local");
            return buffer.ToString();
        }

        static Book Read(string source)
        {
            var b = new Book { Root = LocalFolder(source) };
            if (b.Root.Length<=3) throw new Problem("local");
            var work = new Stack<string>();
            work.Push(b.Root);
            long total = 0;
            int entries = 0;
            while (work.Count>0) {
                var folder = LocalFolder(work.Pop());
                foreach (string path in Directory.EnumerateFileSystemEntries(folder)) {
                    if (++entries>100000) throw new Problem("size");
                    var attributes = Inspect(path);
                    if ((attributes & FileAttributes.Directory)!=0) { work.Push(path); continue; }
                    if (!path.EndsWith(".md",StringComparison.OrdinalIgnoreCase)) continue;
                    var relative = path.Substring(b.Root.Length+1).Replace('\\','/');
                    if (relative.Split('/').Any(p=>p=="" || p.EndsWith(".") || p.EndsWith(" "))) throw new Problem("local");
                    if (b.Notes.Count>=10000) throw new Problem("size");
                    byte[] bytes;
                    using (var stream = new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read)) {
                        long size = stream.Length;
                        if (size>8*1024*1024 || (total+=size)>64*1024*1024) throw new Problem("size",relative);
                        bytes = new byte[(int)size];
                        int offset = 0;
                        while (offset<bytes.Length) {
                            int length = stream.Read(bytes,offset,bytes.Length-offset);
                            if (length==0) throw new Problem("changed",relative);
                            offset+=length;
                        }
                    }
                    bool bom = bytes.Length>=3 && bytes[0]==239 && bytes[1]==187 && bytes[2]==191;
                    string content;
                    try { content = Strict.GetString(bytes,bom?3:0,bytes.Length-(bom?3:0)); }
                    catch (DecoderFallbackException) { throw new Problem("encoding",relative); }
                    if (content.IndexOf('\0')>=0) throw new Problem("encoding",relative);
                    b.Notes.Add(new Note { Path=relative, Text=content, Bom=bom });
                }
            }
            if (b.Notes.Count==0) throw new Problem("empty");
            b.Notes.Sort((a,z)=>Names.Compare(a.Path,z.Path));
            for(int i=1;i<b.Notes.Count;i++) if (Names.Equals(b.Notes[i-1].Path,b.Notes[i].Path))
                throw new Problem("local",b.Notes[i].Path);
            return b;
        }

        public static Book Scan(string source)
        {
            try {
                Book b = Read(source);
                var files = b.Notes.ToDictionary(n=>n.Path,Names);
                var titles = b.Notes.ToLookup(n=>Path.GetFileName(n.Path),Names);
                foreach (Note note in b.Notes) Parse(note,b.Rows);
                long candidates=0;
                foreach (Row row in b.Rows) {
                    Resolve(row,files,titles);
                    if ((candidates+=row.Paths.Count)>100000) throw new Problem("size");
                }
                return b;
            } catch (Problem) { throw; }
            catch (Exception) { throw new Problem("read"); }
        }

        static bool Escaped(string s, int i)
        {
            int n=0;
            while (i>0 && s[--i]=='\\') n++;
            return (n&1)!=0;
        }

        static string Slug(string title) { return title.ToLowerInvariant().Replace(' ','-'); }

        static void Parse(Note note, List<Row> rows)
        {
            int fenceSize=0, ticks=0, lineNumber=0;
            char marker='\0';
            bool properties=false, comment=false;
            string text=note.Text;
            for (int at=0, next=0; at<text.Length; at=next) {
                int end=at;
                while (end<text.Length && text[end]!='\n' && text[end]!='\r') end++;
                next=end+1;
                if (end+1<text.Length && text[end]=='\r' && text[end+1]=='\n') next++;
                string s=text.Substring(at,end-at);
                lineNumber++;
                if (lineNumber==1 && s=="---") { properties=true; continue; }
                if (properties) { if (s=="---" || s=="...") properties=false; continue; }
                var fence=Fence.Match(s);
                if (fence.Success) {
                    string run=fence.Groups[1].Value;
                    if (fenceSize==0) { marker=run[0]; fenceSize=run.Length; ticks=0; }
                    else if (marker==run[0] && run.Length>=fenceSize && fence.Groups[2].Value.Trim()=="") fenceSize=0;
                    continue;
                }
                if (fenceSize!=0 || s.StartsWith("    ",StringComparison.Ordinal) || s.StartsWith("\t",StringComparison.Ordinal)) continue;
                if (!comment && ticks==0) {
                    var h=Heading.Match(s);
                    if (h.Success) {
                        string title=Regex.Replace(h.Groups[1].Value.Trim(),@"\s#+$","").Trim();
                        string key=Slug(Regex.Replace(title,@"[^\p{L}\p{Nd}_ -]",""));
                        if (!note.Headings.ContainsKey(key)) note.Headings[key]=new List<string>();
                        note.Headings[key].Add(title);
                    }
                }
                for (int i=0; i<s.Length;) {
                    if (comment) {
                        int close=s.IndexOf("-->",i,StringComparison.Ordinal);
                        if (close<0) break;
                        i=close+3; comment=false; continue;
                    }
                    if (s[i]=='\u0060' && (ticks!=0 || !Escaped(s,i))) {
                        int start=i++;
                        while (i<s.Length && s[i]=='\u0060') i++;
                        if (ticks==0) ticks=i-start;
                        else if (ticks==i-start) ticks=0;
                        continue;
                    }
                    if (ticks!=0) { i++; continue; }
                    if (s[i]=='<' && i+4<=s.Length && String.CompareOrdinal(s,i,"<!--",0,4)==0) { comment=true; i+=4; continue; }
                    if (s[i]!='[' || i+1>=s.Length || s[i+1]!='[' || Escaped(s,i)) { i++; continue; }
                    int stop=i+2;
                    while (stop+1<s.Length && !(s[stop]==']' && s[stop+1]==']' && !Escaped(s,stop))) stop++;
                    if (stop+1>=s.Length) break;
                    if (rows.Count>=50000 || stop-i>4096) throw new Problem("size",note.Path);
                    var row = new Row { Start=at+i, Column=i+1, Line=lineNumber, Source=note.Path,
                        Literal=s.Substring(i,stop+2-i), State=Status.Review };
                    if (i>0 && s[i-1]=='!') row.Reason="embed";
                    else if ((stop+2<s.Length && ("](".Contains(s[stop+2]) ||
                        (s[stop+2]=='[' && (stop+3==s.Length || s[stop+3]!='[')))) || (i>0 && s[i-1]=='[')) row.Reason="syntax";
                    note.Links.Add(row);
                    rows.Add(row);
                    i=stop+2;
                }
            }
        }

        static void Resolve(Row r, Dictionary<string,Note> files, ILookup<string,Note> titles)
        {
            if (r.Reason!=null) return;
            r.Reason="syntax";
            string body=r.Literal.Substring(2,r.Literal.Length-4);
            if (body.IndexOfAny(new[]{'[',']','\u0060'})>=0 || body.Any(Char.IsControl)) return;
            string[] parts=Regex.Split(body,@"(?<!\\)\|");
            if (parts.Length>2 || parts.Any(String.IsNullOrWhiteSpace)) return;
            string[] dest=parts[0].Split('#');
            string title=dest[0];
            if (dest.Length>2 || title!=title.Trim() || title.IndexOfAny(new[]{':','\\','%','?','<','>','*','"'})>=0) return;
            bool self=title.Length==0;
            var choices=new List<Note>();
            if (self) choices.Add(files[r.Source]);
            else {
                bool relative=title.StartsWith("./",StringComparison.Ordinal);
                string name=relative ? title.Substring(2) : title;
                if (name.Split('/').Any(p=>p=="" || p=="." || p==".." || p!=p.Trim())) return;
                if (!name.EndsWith(".md",StringComparison.OrdinalIgnoreCase)) name+=".md";
                if (!relative && !name.Contains("/")) choices.AddRange(titles[name]);
                else {
                    Note match;
                    string near=r.Source.Substring(0,r.Source.LastIndexOf('/')+1)+name;
                    if (!relative && files.TryGetValue(name,out match)) choices.Add(match);
                    if (files.TryGetValue(near,out match) && !choices.Contains(match)) choices.Add(match);
                }
            }
            r.Paths.AddRange(choices.Select(x=>x.Path));
            if (choices.Count==0) { r.State=Status.Missing; r.Reason="missing"; return; }
            if (choices.Count>1) { r.State=Status.Conflict; r.Reason="conflict"; return; }
            Note target=choices[0];
            string href=self ? "" : Relative(r.Source,target.Path);
            if (dest.Length==2) {
                string heading=dest[1], key=Slug(heading);
                List<string> matches;
                if (!Plain.IsMatch(heading) || !target.Headings.TryGetValue(key,out matches)
                    || matches.Count!=1 || matches[0]!=heading) { r.Reason="anchor"; return; }
                href+="#"+Uri.EscapeDataString(key);
            }
            string label=parts.Length==2 ? parts[1].Replace("\\|","|") : (self ? dest[1] : parts[0]);
            if (label.Contains("\\")) return;
            label=Regex.Replace(label,@"([*_<>~|&])",@"\$1");
            r.Replacement="["+label+"]("+href+")";
            r.State=Status.Ready;
            r.Reason=dest.Length==2 ? "heading" : "ready";
        }

        // Compare indexed paths only. No link target is used for filesystem access.
        static string Relative(string from, string to)
        {
            string[] a=from.Split('/'), b=to.Split('/');
            int same=0;
            while (same<a.Length-1 && same<b.Length-1 && a[same]==b[same]) same++;
            return String.Concat(Enumerable.Repeat("../",a.Length-1-same)) +
                String.Join("/",b.Skip(same).Select(x=>Uri.EscapeDataString(x).Replace("(","%28").Replace(")","%29")));
        }

        public static string Caption(Status state, bool zh)
        {
            switch(state) {
                case Status.Ready: return zh ? "可转换" : "Ready";
                case Status.Missing: return zh ? "缺失" : "Missing";
                case Status.Conflict: return zh ? "重名" : "Ambiguous";
                default: return zh ? "待复核" : "Review";
            }
        }

        static void Report(Book book, StreamWriter writer, bool zh)
        {
            writer.WriteLine(zh ? "LXLinkEstuary  ·  链接检查报告" : "LXLinkEstuary  ·  Link report");
            writer.WriteLine((zh ? "笔记数 " : "Notes ") + book.Notes.Count);
            foreach (Status s in Enum.GetValues(typeof(Status)))
                writer.WriteLine(Caption(s,zh)+"  "+book.Rows.Count(r=>r.State==s));
            writer.WriteLine(zh ? "只转换唯一匹配项。请在目标编辑器中检查标题锚点。" :
                "Only unique matches were converted. Check heading anchors in the target editor.");
            foreach (Row row in book.Rows) {
                writer.WriteLine();
                writer.WriteLine("{0}  {1}:{2}:{3}  {4}",Caption(row.State,zh),row.Source,row.Line,row.Column,row.Literal);
                writer.WriteLine(row.Explain(zh));
                foreach (string path in row.Paths) writer.WriteLine("    "+path);
                if (row.Replacement!=null) writer.WriteLine(" -> "+row.Replacement);
            }
        }

        static string NewFolder(string parent, string leaf)
        {
            string path=Path.Combine(LocalFolder(parent),leaf);
            if (!CreateDirectory(path,IntPtr.Zero)) throw new Problem("write",leaf);
            return LocalFolder(path);
        }

        public static string Export(Book book, string parent, bool zh)
        {
            string leaf="";
            try {
                parent=LocalFolder(parent);
                if (Names.Equals(book.Root,parent) || parent.StartsWith(book.Root+"\\",StringComparison.OrdinalIgnoreCase))
                    throw new Problem("nested");
                Book now=Read(book.Root);
                if (book.Notes.Count!=now.Notes.Count || book.Notes.Where((note,i)=>
                    note.Path!=now.Notes[i].Path || note.Bom!=now.Notes[i].Bom || note.Text!=now.Notes[i].Text).Any())
                    throw new Problem("changed");
                leaf="Link copy "+DateTime.Now.ToString("yyyyMMdd-HHmmss",CultureInfo.InvariantCulture)+"-"+Guid.NewGuid().ToString("N").Substring(0,8);
                string result=NewFolder(parent,leaf);
                var made=new Dictionary<string,string>(StringComparer.Ordinal) { {"",NewFolder(result,"notes")} };
                foreach (Note note in book.Notes) {
                    string[] parts=note.Path.Split('/');
                    string key="";
                    for (int i=0;i<parts.Length-1;i++) {
                        string sub=key+parts[i]+"/";
                        if (!made.ContainsKey(sub)) made[sub]=NewFolder(made[key],parts[i]);
                        key=sub;
                    }
                    string file=Path.Combine(LocalFolder(made[key]),parts.Last());
                    using (var writer=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                        byte[] data=note.Output();
                        writer.Write(data,0,data.Length);
                    }
                }
                using (var stream=new FileStream(Path.Combine(LocalFolder(result),"report.txt"),FileMode.CreateNew,FileAccess.Write,FileShare.None))
                using (var writer=new StreamWriter(stream,Encoding.UTF8)) Report(book,writer,zh);
                return result;
            } catch (Problem) { throw; }
            catch (Exception) { throw new Problem("write",leaf); }
        }
    }
}
