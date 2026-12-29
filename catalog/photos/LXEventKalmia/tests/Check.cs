using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Threading;
using System.Security.Cryptography;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using System.Windows.Media.Imaging;
using Kalmia;

partial class Check {
    static string dir, folder;
    static void Assert(bool ok, string test) {
        if (!ok) throw new Exception(test);
        Console.WriteLine("PASS " + test);
    }
    static void Rejected(Action a, string test) {
        try { a(); } catch (Exception) { Assert(true, test); return; }
        throw new Exception(test);
    }
    static string Hash(string file) {
        using(var sha=SHA256.Create()) using(var s=File.OpenRead(file))
            return BitConverter.ToString(sha.ComputeHash(s));
    }
    static string Snapshot() {
        return string.Join("\n",Directory.GetFiles(folder,"*",SearchOption.AllDirectories)
            .OrderBy(x=>x,StringComparer.Ordinal).Select(x=>Hash(x)+" "+x.Substring(folder.Length)));
    }
    [STAThread] static int Main(string[] args) {
        try {
            dir=args[0];
            folder=Path.Combine(dir,"Coastal journal");
            Directory.CreateDirectory(folder);
            CultureInfo.CurrentCulture=new CultureInfo("zh-CN");
            Fixtures(folder);
            string before=Snapshot();
            File.WriteAllText(Path.Combine(dir,"before.txt"),before);
            TestPhotos();
            TestDesktop();
            var after=Snapshot();
            File.WriteAllText(Path.Combine(dir,"after.txt"),after);
            Assert(before==after,"all original names and SHA-256 values unchanged");
            return 0;
        } catch(Exception e) { Console.Error.WriteLine(e); return 1; }
    }
    static void TestPhotos() {
        var cancel=new CancellationTokenSource();
        try {
            Photos.Scan(folder,cancel.Token,n=>{ if(n>12)cancel.Cancel(); });
            throw new Exception("Expected cancellation");
        } catch(OperationCanceledException){ Assert(true,"mid-scan cancellation"); }
        var a=Photos.Scan(folder,CancellationToken.None,null);
        Assert(a.Items.Count==1026 && a.Dated==1024 && a.Bad.Count==1,"1024 dated + 2 undated + 1 damaged");
        Assert(a.Items.Take(1024).Select(p=>p.When.Value).SequenceEqual(Enumerable.Range(0,1024).Select(Stamp)),"every shuffled date in order");
        Assert(a.Items[0].Offset=="+05:30" && a.Items[1].Offset=="-07:00" && a.Items[2].Offset=="","EXIF offset retained, no inferred zone");
        Assert(a.Items[2].When==a.Items[3].When && String.CompareOrdinal(a.Items[2].Key,a.Items[3].Key)<0,"same-second tie by path");
        Assert(a.Items[0].When.Value.Day==28 && a.Items[1].When.Value.Day==29,"leap midnight");
        var portrait=Photos.Load(a.Items[5],220);
        Assert(portrait.PixelHeight>portrait.PixelWidth,"orientation 6 upright");
        var e=new Events(a,60);
        Assert(e.Groups.Count==128 && e.Index(7)==0 && e.Index(8)==1,"cross-day group and 128 automatic events");
        e.Regroup(4);
        Assert(e.Index(0)==e.Index(1),"threshold equality stays together");
        e.Undo();
        e.Rename(3,"=2+5, \"早春\"");
        e.Split(3);
        Assert(e.Index(3)==1 && e.Name(0).StartsWith("="),"split before selected frame");
        e.Merge(3);
        Assert(e.Index(3)==0 && e.Name(3).Contains("早春"),"merge with previous keeps earlier title");
        e.Undo();
        Assert(e.Groups.Count==129,"undo restores split");
        var checkpoint=e.Revision;e.Undo();e.Split(3);
        Assert(e.Revision!=checkpoint,"undo then new edit gets distinct revision");
        string saved=Path.Combine(dir,"draft.kalmia"), csv=Path.Combine(dir,"events.csv");
        e.Save(saved);
        Assert(Events.RootOf(saved)==folder,"project folder");
        var r=Events.Open(saved,a);
        Assert(r.Name(1)==e.Name(1) && r.Groups.SequenceEqual(e.Groups) && r.Gap==60,"save and reopen exact boundaries and names");
        r.Export(csv,false);
        string list=File.ReadAllText(csv);
        Assert(list.Contains("'=2+5") && !list.Contains(folder) && File.ReadAllLines(csv).Length==1027,"relative CSV, formula guard, no dropped rows");
        r.Export(csv,true);
        Assert(File.ReadAllText(csv).Contains("拍摄") && File.ReadAllText(csv).Contains("早春"),"localized atomic overwrite");
        Rejected(()=>r.Export(a.Items[0].Path,false),"reject image destination");
        Rejected(()=>r.Split(0),"no empty event");
        Rejected(()=>r.Split(a.Dated),"undated cannot join dated events");
        var key=a.Items[0].Key;
        a.Items[0].Key="changed.jpg";
        Rejected(()=>Events.Open(saved,a),"changed snapshot rejected");
        a.Items[0].Key=key;
        File.AppendAllText(saved,"bad\n");
        Rejected(()=>Events.Open(saved,a),"invalid project rejected");
        string prefs=Path.Combine(dir,"language");
        Assert(!Preferences.Chinese(prefs),"English with Chinese system culture");
        File.WriteAllText(prefs,"fr");
        Assert(!Preferences.Chinese(prefs),"invalid preference");
        Assert(!Preferences.Store(folder,true),"unwritable preference handled");
    }
}
