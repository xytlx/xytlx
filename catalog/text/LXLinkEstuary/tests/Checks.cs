using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Diagnostics;
using System.Threading;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Automation;
using System.Windows.Threading;
using Estuary;

partial class Checks
{
    static string root, input, capture;
    static int count;
    static void Check(bool ok, string reason)
    {
        if (!ok) throw new Exception(reason);
        count++;
    }
    static void Reject(Action attempt, string reason)
    {
        try { attempt(); } catch (Problem) { count++; return; }
        throw new Exception(reason);
    }
    static void Put(string path, string body)
    {
        string file = Path.Combine(input, path);
        Directory.CreateDirectory(Path.GetDirectoryName(file));
        File.WriteAllText(file, body, new UTF8Encoding(false));
    }
    static void Core()
    {
        input = Directory.CreateDirectory(Path.Combine(root, "Edge")).FullName;
        Put("North/Tide.md", "## Morning\n## Morning");
        Put("South/Tide.md", "# Low water");
        Put("North/海 岸.md", "## 风向\n## Sea Salt\r\n### Echo\n### Echo\n~~~\n# Secret\n~~~");
        Put("South/Home.md", "# Local");
        string safe = "~~~cs\n[[Home]]\n~~~~\n" + new string((char)96,3) + "\n[[Home]]\n" + new string((char)96,3)
            + "\n\u0060[[Home]]\u0060\n\\[[Home]]\n    [[Home]]\n\u0060\u0060a\n[[Home]]\u0060\u0060\n";
        string kept = "[[Tide]] [[Gone]] [[海 岸#Echo]] [[海 岸#Secret]] [[../../escape]] "
            + "![[Home]] [[https://outside]] [[Home#^block]] [[/Home]] [[Home#Absent]] [[Home|]]";
        string source = "# Local\r\n[[海 岸#风向|风]] [[North/Tide.md|N]] [[#Local]] [[海 岸#Sea Salt]] [[Home|A*B]]\n" + safe + kept;
        string file = Path.Combine(input, "South", "Home.md");
        File.WriteAllText(file,source,new UTF8Encoding(true));
        byte[] original = File.ReadAllBytes(file);
        Book book = Engine.Scan(input);
        Check(book.Notes.Count == 4, "note tree");
        Check(book.Rows.Count == 16, "code and escapes excluded " + book.Rows.Count);
        Check(book.Rows.Count(r => r.State == Status.Ready) == 5, "unique only");
        Check(book.Rows[5].State == Status.Conflict && book.Rows[5].Paths.Count == 2, "two candidates");
        Check(book.Rows[6].State == Status.Missing, "missing");
        Check(book.Rows[0].Line == 2 && book.Rows[0].Column == 1, "location");
        string dest = Directory.CreateDirectory(Path.Combine(root, "Copies")).FullName;
        Reject(() => Engine.Export(book,input,false), "nested output");
        Reject(() => Engine.Export(book,Path.Combine(input,"North"),false), "descendant");
        var first = Engine.Export(book,dest,false);
        var output = Path.Combine(first,"notes","South","Home.md");
        var read = File.ReadAllText(output);
        Check(read.StartsWith("# Local\r\n[风](../North/%E6%B5%B7%20%E5%B2%B8.md#%E9%A3%8E%E5%90%91) [N](../North/Tide.md) [Local](#local) [海 岸#Sea Salt](../North/%E6%B5%B7%20%E5%B2%B8.md#sea-salt) [A\\*B](Home.md)\n",StringComparison.Ordinal), "relative links and slug\n" + read);
        Check(read.EndsWith(safe+kept,StringComparison.Ordinal), "kept literals changed");
        Check(File.ReadAllBytes(output).Take(3).SequenceEqual(original.Take(3)), "UTF-8 BOM");
        Check(File.ReadAllBytes(file).SequenceEqual(original), "original changed");
        Check(File.ReadAllBytes(Path.Combine(first,"notes","North","Tide.md")).SequenceEqual(File.ReadAllBytes(Path.Combine(input,"North","Tide.md"))),"untouched note");
        string report = File.ReadAllText(Path.Combine(first,"report.txt"));
        Check(report.Contains("North/Tide.md") && report.Contains("South/Tide.md") && report.Contains("[[Gone]]") && !report.Contains(root), "report evidence");
        File.WriteAllText(output,"sentinel");
        string second = Engine.Export(book,dest,true);
        Check(first != second && File.ReadAllText(output)=="sentinel", "no overwrite");
        Check(File.ReadAllText(Path.Combine(second,"report.txt")).Contains("缺失"),"Chinese report");
        Put("Later/Home.md","new duplicate");
        Reject(() => Engine.Export(book,dest,false),"stale tree");
        book = Engine.Scan(input);
        Put("Later/Home.md","changed");
        Reject(() => Engine.Export(book,dest,false),"changed content");
        File.WriteAllBytes(Path.Combine(input,"Broken.md"), new byte[]{255,1,0});
        Reject(() => Engine.Scan(input),"invalid bytes");
        input = Directory.CreateDirectory(Path.Combine(root,"Empty")).FullName;
        Reject(() => Engine.Scan(input),"empty folder");
        string outside = Directory.CreateDirectory(Path.Combine(root,"Other")).FullName;
        File.WriteAllText(Path.Combine(outside,"Other.md"),"untouched");
        string alias = Path.Combine(input,"junction");
        Put("Test.md","[[Test]]");
        using (var p=Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"cmd.exe"),@"/d /c mklink /J Empty\junction Other"){WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true}))
        {
            p.WaitForExit();
            Check(p.ExitCode==0,"create fixture junction");
        }
        try {
            Reject(() => Engine.Scan(input),"junction in folder");
            Reject(() => Engine.Scan(alias),"junction as root");
            Reject(() => Engine.Export(Engine.Scan(outside),alias,false),"output junction");
        } finally { Directory.Delete(alias); }

        input=Directory.CreateDirectory(Path.Combine(root,"Syntax")).FullName;
        Put("A.md","# One\n## Two");
        Put("Dir/A.md","## Two");
        Put("Dir/B.md","---\nkey: [[Gone]]\n---\n> ~~~\n> [[Gone]]\n> ~~~\n<!-- [[Gone]] -->\n[[./A#Two]][[./A]] [[A#One]] [[B|ab\\|cd]]\n[[Dir/A]] [[../A]] [[#No]] [[D/A]] [[%2e%2e/A]]\n[old](A.md) [[Space (2)]]");
        Put("D/A.md",""); Put("Dir/D/A.md",""); Put("Space (2).md","");
        var syntax=Engine.Scan(input).Rows;
        Check(syntax.Count==10,"protected regions");
        Check(syntax[0].Replacement=="[./A#Two](A.md#two)" && syntax[1].Replacement=="[./A](A.md)","adjacent links");
        Check(syntax[2].State==Status.Conflict && syntax[2].Paths.Count==4,"headings do not break ties");
        Check(syntax[3].Replacement=="[ab\\|cd](B.md)","escaped separator");
        Check(syntax[4].Replacement=="[Dir/A](A.md)" && syntax[5].State==Status.Review,"root path and traversal");
        Check(syntax[6].State==Status.Review && syntax[7].State==Status.Conflict && syntax[8].State==Status.Review,"missing heading, two bases, encoded dots");
        Check(syntax[9].Replacement=="[Space (2)](../Space%20%282%29.md)","encoded path");
        Check(!Directory.EnumerateFiles(outside).Skip(1).Any(),"junction target unchanged");
    }
    [STAThread]
    static int Main()
    {
        root = AppDomain.CurrentDomain.BaseDirectory;
        capture = Path.Combine(root,"shots");
        Directory.CreateDirectory(capture);
        try {
            foreach (string key in new[]{"APPDATA","LOCALAPPDATA","USERPROFILE","TMP","TEMP"})
                Environment.SetEnvironmentVariable(key,Directory.CreateDirectory(Path.Combine(root,"sandbox",key)).FullName);
            Core();
#if GUI
            Check(IsolatedDesktop.Run(Path.Combine(root,"LXLinkEstuary.exe"),root,true)==0,"standalone GUI launch");
            Gui();
#endif
            File.WriteAllText(Path.Combine(root,"result.txt"), "PASS " + count + " checks");
            return 0;
        } catch(Exception e) {
            File.WriteAllText(Path.Combine(root,"result.txt"),e.ToString());
            return 1;
        }
    }
}
