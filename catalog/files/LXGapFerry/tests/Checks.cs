using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Web.Script.Serialization;
using Ferry;

partial class Checks
{
    static int count;
    static string root;
    static string Folder(string name) { return Directory.CreateDirectory(Path.Combine(root, name)).FullName; }
    static void Check(bool ok, string what)
    {
        if (!ok) throw new Exception("Failed: " + what);
        Console.WriteLine("PASS " + what);
        count++;
    }
    static void Block(Action action, string what)
    {
        try { action(); }
        catch (IOException) { Check(true, what); return; }
        catch (UnauthorizedAccessException) { Check(true, what); return; }
        catch (OperationCanceledException) { Check(true, what); return; }
        throw new Exception("Expected rejection: " + what);
    }

    // Count UTF-16 units including the separator and extension. The ordinary
    // lock test keeps headroom on both sides; boundary tests use exact lengths.
    static string Leaf(int limit, string extension, params string[] parents)
    {
        int room = limit - parents.Max(p => Path.Combine(p, "x").Length - 1) - extension.Length;
        if (room < 1 || room + extension.Length > 255)
            throw new Exception("Cannot build the path fixture. Use a shorter local TEMP folder.");
        return new string('A',room) + extension;
    }

    static void TooLong(Action action, string title)
    {
        try { action(); }
        catch (PathTooLongException) { Check(true,title); return; }
        throw new Exception("Expected path length error: " + title);
    }

    static void Boundaries()
    {
        string src = Folder("limitA"), dst = Folder("limitB"), bigger = Folder("limitCX");
        foreach (int length in new [] { 258,259 }) {
            string leaf = Leaf(length,".txt",src,dst);
            string source = Path.Combine(src,leaf), target = Path.Combine(dst,leaf);
            File.WriteAllText(source,"edge " + length);
            var preview = Backup.Scan(src,dst);
            Check(source.Length == length && target.Length == length && preview.Missing == 1 &&
                !File.Exists(target), "preview path " + length);
            preview.Copy();
            Check(preview.Copied == 1 && File.ReadAllText(target) == "edge " + length,
                "verified copy path " + length);
        }
        TooLong(() => Backup.Scan(src,bigger), "prospective backup path 260");
        Check(!Directory.EnumerateFileSystemEntries(bigger).Any(), "reject before creating any entries");
        // Renaming a short parent makes an actual 260-unit file without using
        // a long path in the fixture writer or changing system settings.
        string longer = src + "X";
        Directory.Move(src,longer);
        try {
            TooLong(() => Backup.Scan(longer,dst),"existing source path 260");
            TooLong(() => Backup.Scan(dst,longer),"existing backup path 260");
        } finally { Directory.Move(longer,src); }
        var plan = Backup.Scan(src,dst);
        string log = Path.Combine(root, Leaf(259,".json",root));
        plan.Export(log,false);
        Check(log.Length == 259 && File.ReadAllText(log).Contains("sourceSHA256"),"export path 259");
        TooLong(() => plan.Export(Path.Combine(root,Leaf(260,".json",root)),true),"export path 260");
        TooLong(() => Backup.Scan(Path.Combine(root,Leaf(260,".txt",root)),dst),"selection path 260");
    }

    static void Core()
    {
        string a = Folder("source"), b = Folder("target"), sub = Folder(@"source\inside");
        string newFile = Path.Combine(sub, "旅途.notes");
        File.WriteAllText(newFile, "abcd");
        File.WriteAllText(a + @"\empty", "");
        File.WriteAllText(a + @"\one", "abc");
        File.WriteAllText(b + @"\one", "def");
        File.SetLastWriteTimeUtc(b + @"\one", File.GetLastWriteTimeUtc(a + @"\one"));
        File.WriteAllText(a + @"\two", "ok");
        File.WriteAllText(b + @"\two", "ok");
        File.WriteAllText(b + @"\extra", "original");
        string nested = Folder(@"nested\sub"), output = Folder("output");
        string longName = Leaf(247, ".txt",nested,Path.Combine(output,"sub"));
        Console.WriteLine("Path fixture: TEMP={0}, leaf={1}, source={2}, target={3}",
            Path.GetTempPath().TrimEnd('\\').Length,longName.Length,Path.Combine(nested,longName).Length,
            Path.Combine(output,"sub",longName).Length);
        File.WriteAllText(Path.Combine(nested,longName),"leaf");
        var safe = Backup.Scan(root+@"\nested",output);
        bool lockedParent=false;
        safe.Copy(default(CancellationToken), step => {
            if (step!="publish") return;
            try { Directory.Move(output+@"\sub",root+@"\moved"); }
            catch (IOException) { lockedParent=true; }
            catch (UnauthorizedAccessException) { lockedParent=true; }
        });
        Check(lockedParent && File.ReadAllText(Path.Combine(output, "sub",longName))=="leaf",
              "long filename and parent replacement during copy");
        var plan = Backup.Scan(a, b);
        Check(plan.Rows.Count == 5 && plan.Missing == 2 && plan.Bytes == 4 &&
              plan.Rows.Single(x => x.Path == "one").Kind == "different" &&
              plan.Rows.Single(x => x.Path == "two").Kind == "same" &&
              plan.Rows.Single(x => x.Path == "extra").Kind == "extra", "content, not size or date");
        Check(!Directory.Exists(b + @"\inside") && !File.Exists(b + @"\empty"), "dry run");
        Block(() => Backup.Scan(a, a), "same folder");
        Block(() => Backup.Scan(sub, a), "nested source");
        Block(() => Backup.Scan(a, sub), "nested backup");
        Block(() => Backup.Scan(a, root + @"\trap"), "backup junction loop");
        Block(() => Backup.Scan(root + @"\trap", b), "source junction loop");
        Block(() => Backup.Scan(root + @"\trap\loop", b), "redirected root");
        Block(() => Backup.Scan(a + @"\..\source", b), "parent traversal");
        Block(() => Backup.Scan(@"\\localhost\never", b), "UNC");
        Block(() => Backup.Scan(@"\\?\C:\fake", b), "device syntax");
        Block(() => plan.Export(a + @"\log.json", false), "no report in source");
        Block(() => plan.Export(b + @"\inside.json", true), "no report in backup");
        Block(() => plan.Export(root + @"\trap\loop\x.json", true), "redirected export");
        string log = root + @"\audit.json";
        plan.Export(log, false);
        string snapshot = File.ReadAllText(log);
        Block(() => plan.Export(log, true), "existing record");
        Check(File.ReadAllText(log) == snapshot && snapshot.Contains("旅途.notes") &&
              new JavaScriptSerializer().DeserializeObject(snapshot) != null && !snapshot.Contains("GapTest-"), "private relative JSON");
        var stamp = File.GetLastWriteTimeUtc(newFile);
        File.WriteAllText(newFile, "wxyz");
        File.SetLastWriteTimeUtc(newFile, stamp);
        Block(() => plan.Copy(), "source changed with restored mtime");
        Check(!File.Exists(b + @"\empty") && !Directory.Exists(b + @"\inside"), "preflight before writes");
        var reverted = Backup.Scan(a, b);
        Thread.Sleep(25);
        File.WriteAllText(newFile, "temp");
        File.WriteAllText(newFile, "wxyz");
        File.SetLastWriteTimeUtc(newFile, stamp);
        Block(() => reverted.Copy(), "transient edit with original data restored");
        var locked = Backup.Scan(a, b);
        using (File.Open(newFile, FileMode.Open, FileAccess.Write, FileShare.ReadWrite))
            Block(() => locked.Copy(), "active writer");
        var unplugged = Backup.Scan(a,b);
        Directory.Move(b, b + "-unplugged");
        Block(() => unplugged.Copy(), "simulated unplug");
        Check(!Directory.Exists(b), "missing drive never recreated");
        Directory.CreateDirectory(b);
        Block(() => Backup.Scan(a,b + "-unplugged").Export(b + "-unplugged" + @"\log.json", true), "protect chosen backup");
        var swapped = Backup.Scan(a,b);
        Directory.Move(b, b + "-moved");
        Directory.CreateDirectory(b);
        Block(() => swapped.Copy(), "replaced target identity");
        b += "-unplugged";
        var valid = Backup.Scan(a,b);
        valid.Copy();
        Check(valid.Copied == 2 && File.ReadAllText(b + @"\inside\旅途.notes") == "wxyz" &&
              File.ReadAllText(b + @"\empty") == "", "verified nested and empty files");
        Check(File.ReadAllText(b + @"\one") == "def" && File.ReadAllText(b + @"\extra") == "original" &&
              File.ReadAllText(a + @"\one") == "abc" && !File.Exists(a + @"\extra"), "originals and direction");
        Check(Backup.Scan(a,b).Missing == 0, "repeat preview");
        valid.Export(root + @"\result.json", true);
        Check(File.ReadAllText(root + @"\result.json").Contains("已复制"), "translated results");
        string mix = Folder("mix"), outbox = Folder("outbox");
        File.WriteAllText(mix + @"\alpha", "first");
        File.WriteAllText(mix + @"\bravo", "second");
        var partial = Backup.Scan(mix, outbox);
        int turn = 0;
        Block(() => partial.Copy(default(CancellationToken), p => {
            if (p == "publish" && ++turn == 2) throw new IOException("removed");
        }), "unplug during second file");
        Check(partial.Copied == 1 && partial.State == "stopped" && File.ReadAllText(outbox + @"\alpha") == "first" &&
            Directory.GetFiles(outbox).Length == 1,"partial run records completed files");
        partial.Export(root + @"\partial.json",false);
        Check(File.ReadAllText(root + @"\partial.json").Contains("stopped"),"stopped report");
        var changed = Backup.Scan(mix,outbox);
        File.WriteAllText(outbox + @"\bravo","late");
        Block(() => changed.Copy(), "new destination before copy");
        Check(File.ReadAllText(outbox + @"\bravo") == "late","late destination preserved");
        var redirect = Backup.Scan(mix,outbox);
        Block(() => redirect.Export(root + @"\trap\loop\out.json",false), "redirected log");
        string src = Folder("race"), dst = Folder("other");
        File.WriteAllBytes(src + @"\data", new byte[400000]);
        var raced = Backup.Scan(src,dst);
        Block(() => raced.Copy(default(CancellationToken), p => {
            if (p == "publish") File.WriteAllText(dst + @"\data","winner");
        }), "collision at publication");
        Check(File.ReadAllText(dst + @"\data") == "winner" && Directory.GetFiles(dst).Length == 1 && raced.Copied == 0, "winner survives, stage removed");
        dst = Folder("stopped");
        var stop = Backup.Scan(src,dst);
        var cancel = new CancellationTokenSource();
        Block(() => stop.Copy(cancel.Token, p => { if (p == "publish") cancel.Cancel(); }), "late cancellation");
        Check(Directory.GetFiles(dst).Length == 0, "cancel cleanup");
        var fault = Backup.Scan(src,dst);
        Block(() => fault.Copy(default(CancellationToken), p => {
            if (p == "publish") throw new IOException("disconnected");
        }), "simulated I/O loss during copy");
        Check(Directory.GetFiles(dst).Length == 0, "no partial file");
        var held = Backup.Scan(src,dst);
        bool protectedSource = false, protectedTemp = false;
        held.Copy(default(CancellationToken), p => {
            if (p != "publish") return;
            try { File.WriteAllText(src + @"\data", "change"); } catch (IOException) { protectedSource = true; }
            try { File.WriteAllText(Directory.GetFiles(dst).Single(), "change"); } catch (IOException) { protectedTemp = true; }
        });
        Check(protectedSource && protectedTemp && new FileInfo(dst + @"\data").Length == 400000, "source and staging locks");
        File.WriteAllText(src + @"\blocked","file");
        Folder(@"stopped\blocked");
        Block(() => Backup.Scan(src,dst), "directory/file conflict");
    }

    [STAThread]
    public static int Main(string[] args)
    {
        try {
            root = args[0];
            var image = File.ReadAllBytes(Path.Combine(root,"LXGapFerry.exe"));
            Check(System.Text.Encoding.Unicode.GetString(image).Contains("--session-only") ||
                  System.Text.Encoding.Unicode.GetString(image,1,image.Length-1).Contains("--session-only"),
                  "session-only entry supported");
            Launch();
            Core();
            Boundaries();
            Interface(args.Length > 1 ? args[1] : null);
            Console.WriteLine("PASS {0} checks", count);
            return 0;
        } catch (Exception ex) { Console.Error.WriteLine(ex); return 1; }
    }
}
