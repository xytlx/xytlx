using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml;

namespace Ferry
{
    public sealed class Issue
    {
        public string Code, Detail;
        public int Line;
        public bool Warning;
        public Chapter Chapter;
    }

    public sealed class Chapter
    {
        public string Source, Title, File;
        public List<Block> Blocks = new List<Block>();
        public HashSet<string> Anchors = new HashSet<string>(StringComparer.Ordinal);
    }

    public sealed class Block
    {
        public int Line;
        public string Tag, Id;
        public List<Part> Parts = new List<Part>();
        public string Text { get { return string.Concat(Parts.Select(x => x.Text)); } }
    }

    public sealed class Part
    {
        public string Kind, Text, Target, Url;
    }

    public sealed class Plate
    {
        public string Source, File;
        public byte[] Data;
    }

    public sealed class Book
    {
        public List<Chapter> Chapters = new List<Chapter>();
        public List<Issue> Issues = new List<Issue>();
        public List<Plate> Images = new List<Plate>();
        public int Links, Errors;
        long imageBytes, textBytes;
        int blocks, references;
        static readonly StringComparer Paths = StringComparer.OrdinalIgnoreCase;
        static readonly Regex Heading = new Regex(@"^ {0,3}(#{1,6})\s+(.+?)\s*$");
        static readonly Regex Inline = new Regex(
            @"(?<code>\x60[^\x60]+\x60)|(?<image>!)?\[(?<label>[^\]\r\n]{0,2048})\]\((?<target>(?:[^()\r\n]|\([^()\r\n]*\))*)\)|(?<strong>\*\*[^*]+\*\*)|(?<em>\*[^*]+\*)",
            RegexOptions.None, TimeSpan.FromMilliseconds(300));

        public static string Limit(string value, int length)
        {
            if (value.Length <= length) return value;
            if (char.IsHighSurrogate(value[length-1])) length--;
            return value.Substring(0, length);
        }

        // Reject network paths before querying the file system. Inspect each ancestor
        // before inspecting the next component, including the file itself.
        public static void Local(string path, bool output)
        {
            if (!Regex.IsMatch(path, @"^[A-Za-z]:\\") || path.Substring(2).Contains(":"))
                throw new IOException();
            var drive = new DriveInfo(path.Substring(0, 1)).DriveType;
            if (drive != DriveType.Fixed && drive != DriveType.Removable) throw new IOException();
            string current = path.Substring(0, 3);
            var parts = path.Substring(3).Split('\\');
            for (int i = 0; i < parts.Length; i++)
            {
                string name = parts[i];
                if (name.Length == 0 || name.EndsWith(".") || name.EndsWith(" ") ||
                    Regex.IsMatch(name, @"^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]) *(?:\.|$)", RegexOptions.IgnoreCase))
                    throw new IOException();
                current = Path.Combine(current, name);
                if (output && i == parts.Length - 1 && !File.Exists(current)) break;
                if ((File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0) throw new IOException();
            }
        }

        void Report(Chapter chapter, int line, string code, string detail, bool warning = false)
        {
            if (!warning) Errors++;
            if (Issues.Count < 500)
                Issues.Add(new Issue { Chapter=chapter, Line=line, Code=code, Detail=Limit(detail,240), Warning=warning });
        }

        public static Book Inspect(IEnumerable<string> files)
        {
            var b = new Book();
            foreach (var file in files.Distinct(Paths))
            {
                string fallback = Path.GetFileNameWithoutExtension(file);
                var c = new Chapter { Source=file, File="c"+(b.Chapters.Count+1)+".xhtml", Title=fallback };
                b.Chapters.Add(c);
                try
                {
                    Local(file, false);
                    long n = new FileInfo(file).Length;
                    if (!Regex.IsMatch(file, @"\.(md|markdown)$", RegexOptions.IgnoreCase) ||
                        n > 2097152 || (b.textBytes += n) > 8388608) throw new IOException();
                    string text = new UTF8Encoding(false,true).GetString(File.ReadAllBytes(file)).TrimStart('\uFEFF');
                    XmlConvert.VerifyXmlChars(text);
                    b.Parse(c, text.Replace("\r\n","\n").Replace('\r','\n'));
                    if (c.Blocks.Count == 0) b.Report(c,1,"empty","");
                }
                catch (Exception) { c.Blocks.Clear(); b.Report(c,1,"read",""); }
            }
            foreach (var c in b.Chapters)
                foreach (var block in c.Blocks)
                    foreach (var part in block.Parts)
                        if (part.Target != null) b.Resolve(c, block.Line, part);
            return b;
        }

        void Parse(Chapter c, string text)
        {
            bool titled = false, math = false, html = false;
            string fence = null;
            Block code = null;
            int number = 0;
            var counts = new Dictionary<string,int>();
            foreach (var raw in text.Split('\n'))
            {
                number++;
                if (raw.Length > 65536) throw new IOException();
                var line = raw.Trim();
                if (fence != null)
                {
                    if (line == fence) fence = null;
                    else code.Parts.Add(new Part { Text=raw+"\n" });
                    continue;
                }
                if (line == "") continue;
                if (++blocks > 40000) throw new IOException();
                var block = new Block { Line=number, Tag="p" };
                c.Blocks.Add(block);
                if (line.StartsWith("\x60\x60\x60") || line.StartsWith("~~~"))
                {
                    fence = Regex.Match(line, @"^(\x60{3,}|~{3,})").Value;
                    code = block;
                    code.Tag = "pre";
                    continue;
                }
                if (!math && Regex.IsMatch(line, @"\$\$|\$[^$\n]+\$|\\(?:\[|\(|begin\{|frac\{|sum\b)"))
                {
                    Report(c,number,"math","",true); math = true;
                }
                if (!html && Regex.IsMatch(line, @"</?[A-Za-z!][^>]*>"))
                {
                    Report(c,number,"html","",true); html = true;
                }
                Match heading = Heading.Match(raw);
                string custom = null;
                if (heading.Success)
                {
                    block.Tag = "h"+heading.Groups[1].Length;
                    line = Regex.Replace(heading.Groups[2].Value, @"\s+#+$","");
                    Match id = Regex.Match(line,@"\s+\{#([\p{L}\p{M}\p{N}_.-]+)\}$");
                    if (id.Success) { custom = id.Groups[1].Value; line = line.Substring(0,id.Index); }
                }
                else if (line.StartsWith("> ")) { block.Tag="blockquote"; line=line.Substring(2); }
                else if (Regex.IsMatch(line,@"^[-*+] ")) { block.Tag="li"; line=line.Substring(2); }
                int start = 0;
                foreach (Match m in Inline.Matches(line))
                {
                    if (m.Index > start) block.Parts.Add(new Part { Text=line.Substring(start,m.Index-start) });
                    Part p = new Part();
                    if (m.Groups["target"].Success)
                    {
                        if (++references > 12000) throw new IOException();
                        p.Kind = m.Groups["image"].Success ? "img" : "a";
                        p.Target = m.Groups["target"].Value.Trim();
                        p.Text = m.Groups["label"].Value;
                    }
                    else
                    {
                        int cut = m.Groups["strong"].Success ? 2 : 1;
                        p.Kind = cut==2 ? "strong" : m.Groups["code"].Success ? "code" : "em";
                        p.Text = m.Value.Substring(cut,m.Length-cut*2);
                    }
                    block.Parts.Add(p);
                    start = m.Index+m.Length;
                }
                if (start < line.Length) block.Parts.Add(new Part { Text=line.Substring(start) });
                if (heading.Success)
                {
                    var label = block.Text.Trim();
                    if (!titled && block.Tag=="h1" && label.Length > 0)
                    {
                        c.Title = Limit(label,160); titled = true;
                    }
                    string slug = custom ?? Regex.Replace(Regex.Replace(label.ToLowerInvariant(),
                        @"[^\p{L}\p{N}\p{M}_\s-]",""),@"\s+","-");
                    if (slug=="") slug="section";
                    int n;
                    counts.TryGetValue(slug,out n);
                    string unique = slug;
                    while (!c.Anchors.Add(unique)) unique=slug+"-"+(++n);
                    counts[slug] = n;
                    block.Id=unique;
                }
            }
            if (fence != null) Report(c,code.Line,"fence","",true);
        }

        void Resolve(Chapter src, int line, Part part)
        {
            bool image = part.Kind=="img";
            string error = "unsafe";
            try
            {
                var target = Regex.Replace(part.Target, "\\s+\"[^\"]*\"$", "").Trim();
                if (target.StartsWith("<") && target.EndsWith(">")) target=target.Substring(1,target.Length-2);
                int hash = target.IndexOf('#');
                string id = hash < 0 ? "" : Uri.UnescapeDataString(target.Substring(hash+1));
                string rel = Uri.UnescapeDataString(hash < 0 ? target : target.Substring(0,hash)).Replace('/','\\');
                if (target.Length==0 || rel.StartsWith("\\") || rel.Contains(":") || rel.Contains("?") ||
                    rel.IndexOfAny(Path.GetInvalidPathChars()) >= 0 || rel.Length>1024) throw new IOException();
                string dir = Path.GetDirectoryName(src.Source);
                string full = rel.Length==0 ? src.Source : Path.GetFullPath(Path.Combine(dir,rel));
                if (image)
                {
                    if (hash>=0 || rel.Split('\\').Contains("..") ||
                        !full.StartsWith(dir.TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase) ||
                        !Regex.IsMatch(full,@"\.(png|jpe?g)$",RegexOptions.IgnoreCase)) throw new IOException();
                    error = "image";
                    var plate = Images.FirstOrDefault(x=>Paths.Equals(x.Source,full));
                    if (plate==null)
                    {
                        Local(full,false);
                        if (Images.Count>=512 || new FileInfo(full).Length>16777216) throw new IOException();
                        var bytes = CleanImage(full);
                        if ((imageBytes+=bytes.Length)>134217728) throw new IOException();
                        plate = new Plate { Source=full, File="i"+(Images.Count+1)+".png", Data=bytes };
                        Images.Add(plate);
                    }
                    part.Url=plate.File;
                }
                else
                {
                    error="chapter";
                    // Links are matched in memory. Never open an unselected chapter.
                    var dest = Chapters.FirstOrDefault(x=>Paths.Equals(x.Source,full));
                    if (dest==null) throw new IOException();
                    if (id.Length>0 && !dest.Anchors.Contains(id))
                    {
                        error="anchor";
                        throw new IOException();
                    }
                    part.Url=dest.File+(id.Length==0 ? "" : "#"+id);
                    Links++;
                }
            }
            catch (Exception) { Report(src,line,error,part.Target); }
        }

        // Re-encode pixels, leaving file metadata and appended data behind.
        static byte[] CleanImage(string file)
        {
            using (var stream = File.OpenRead(file))
            using (var image = Image.FromStream(stream,false,false))
            using (var output = new MemoryStream())
            {
                if ((image.RawFormat.Guid != ImageFormat.Png.Guid && image.RawFormat.Guid != ImageFormat.Jpeg.Guid) ||
                    (long)image.Width*image.Height>16000000 || Math.Max(image.Width,image.Height)>8192) throw new IOException();
                using (var copy = new Bitmap(image.Width,image.Height))
                {
                    using (var g = Graphics.FromImage(copy)) g.DrawImageUnscaled(image,0,0);
                    copy.Save(output, ImageFormat.Png);
                }
                return output.ToArray();
            }
        }
    }
}
