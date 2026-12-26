using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;

namespace Reedlet
{
    public sealed class Reading
    {
        public readonly List<string> Rows = new List<string>();
        public int Skipped { get; private set; }
        public string Text { get { return String.Join("\r\n\r\n", Rows); } }

        public void Export(string path)
        {
            File.WriteAllText(path, Text, new UTF8Encoding(true));
        }

        // Keep normal paragraphs intact. Bound the time taken by any one speech request.
        void Add(string text)
        {
            int start = 0;
            while (start < text.Length)
            {
                int end = Math.Min(text.Length, start + 600);
                if (end < text.Length)
                {
                    int cut = end;
                    while (cut > start + 300 && ".!?。？！；;、,， \n".IndexOf(text[cut-1]) < 0) cut--;
                    if (cut > start + 300) end = cut;
                    if (Char.IsHighSurrogate(text[end-1])) end--;
                }
                string part = text.Substring(start, end - start).Trim();
                if (part.Length != 0) Rows.Add(part);
                start = end;
            }
        }

        static readonly Regex Marker = new Regex(@"^(?:#{1,6}|[-+*]|[0-9]{1,9}[.)])\s+");
        static readonly Regex Quote = new Regex(@"^(?: {0,3}>[ \t]?)+");
        static readonly Regex Link = new Regex(@"!?\[([^\[\]]{1,500})\]\([^()\s]{1,2048}\)");
        static readonly Regex Bold = new Regex(@"\*\*([^*]{1,1200})\*\*");

        public static Reading Parse(string source, bool skip, bool splitLines = false)
        {
            var result = new Reading();
            var buffer = new StringBuilder();
            int fence = 0, fenceDepth = 0;
            char mark = ' ';
            bool indented = false;
            Action flush = delegate {
                result.Add(buffer.ToString());
                buffer.Clear();
            };
            using (var input = new StringReader(source))
            {
                string raw;
                while ((raw = input.ReadLine()) != null)
                {
                    var quote = Quote.Match(raw);
                    string line = raw.Substring(quote.Length);
                    int depth = 0;
                    foreach (char c in quote.Value) if (c=='>') depth++;
                    string clean = line.Trim();
                    bool indent = line.StartsWith("    ", StringComparison.Ordinal)
                        || line.StartsWith("\t", StringComparison.Ordinal);
                    int run = 0;
                    if (clean.Length > 0 && (clean[0] == '`' || clean[0] == '~'))
                        while (run < clean.Length && clean[run] == clean[0]) run++;
                    if (fence != 0)
                    {
                        if (!indent && depth == fenceDepth && run >= fence && clean[0] == mark && run == clean.Length)
                        {
                            flush();
                            fence = 0;
                        }
                        else if (!skip) buffer.AppendLine(raw);
                        continue;
                    }
                    if (clean.Length == 0)
                    {
                        if (!indented) flush();
                        else if (!skip) buffer.AppendLine();
                        continue;
                    }
                    if (indent)
                    {
                        if (!indented)
                        {
                            flush();
                            indented = true;
                            if (skip) result.Skipped++;
                        }
                        if (!skip) buffer.AppendLine(line.TrimStart());
                        continue;
                    }
                    if (indented) { flush(); indented = false; }
                    if (run >= 3)
                    {
                        flush();
                        mark = clean[0];
                        fence = run;
                        fenceDepth = depth;
                        if (skip) result.Skipped++;
                        continue;
                    }
                    bool separate = splitLines || Marker.IsMatch(clean);
                    if (separate) flush();
                    clean = Bold.Replace(Link.Replace(Marker.Replace(clean, ""), "$1"), "$1");
                    if (buffer.Length != 0) buffer.Append(' ');
                    buffer.Append(clean);
                    if (separate) flush();
                }
            }
            flush();
            return result;
        }
    }

    public static class Preferences
    {
        public static string Read(string path)
        {
            try {
                if (new FileInfo(path).Length < 32 && File.ReadAllText(path) == "zh-CN") return "zh-CN";
            } catch (Exception) { }
            return "en";
        }

        public static bool Save(string path, string lang)
        {
            try {
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllText(path, lang, new UTF8Encoding(false));
                return true;
            } catch (Exception) { return false; }
        }
    }
}
