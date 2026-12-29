using System;
using System.IO;
using System.Linq;
using Birch;
using System.Collections.Generic;
using System.Threading;

partial class Checks {
    static int count;
    static void Verify(bool ok, string label) {
        if (!ok) throw new Exception("FAIL " + label);
        Console.WriteLine("PASS " + label);
        count++;
    }
    static readonly Display Left = new Display(new string('A',64), -1920,-200,1920,1080,96,false);
    static readonly Display Right = new Display(new string('B',64), 0,0,2560,1440,192,true);
    static void Geometry() {
        Verify(Left.Hit(-1920,-200)==0, "negative origin");
        Verify(Left.Hit(-1,-200)==1 && Left.Hit(0,-200)==-1, "right exclusive");
        Verify(Left.Hit(-1920,879)==2 && Left.Hit(-1,879)==3 && Left.Hit(-1,880)==-1, "bottom exclusive");
        Verify(Right.Hit(0,0)==0 && Right.Hit(-1,0)==-1, "adjacent seam");
        Verify(Right.Hit(11,11)==0 && Right.Hit(12,12)==-1 && Left.Hit(-1914,-194)==-1, "96 and 192 DPI");
        Verify(Right.Hit(13,12,true)==0, "wider release region");
        Verify(Right.Covered(-10,-5,2560,1440) && !Right.Covered(0,0,2560,1400), "full display vs work area");
        var moved = new Display(Left.Id,30,50,1200,1600,144,true);
        Verify(moved.Key(2)==Left.Key(2) && moved.Key(2)!=Right.Key(2), "rotate and reorder");
    }
    static void Timing() {
        var g=new Gate();
        Func<int,string,bool> at=(t,id)=>g.Visit(t,id,id!=null,false,300,800);
        Verify(!at(0,"A") && !at(300,"A"),"starts unarmed");
        at(310,null);
        Verify(!at(320,"A") && !at(619,"A") && at(620,"A"),"dwell boundary");
        Verify(!at(900,"A") && !at(1500,"A"),"held only once");
        g.Visit(1510,null,true,false,300,800);
        Verify(!at(1520,"A")&&!at(1820,"A"),"edge jitter stays locked");
        at(1830,null); at(1840,"A"); at(2000,"B");
        Verify(!at(2140,"B")&&at(2300,"B"),"crossing restarts timer");
        at(2310,null); at(2320,"A");
        Verify(!at(2620,"A")&&!at(3120,"A"),"cooldown entry cannot queue");
        at(3130,null); at(3140,"A");
        g.Visit(3300,"A",true,true,300,800);
        Verify(!at(3440,"A")&&!at(3740,"A"),"blocked even after fullscreen ends");
        at(3750,null);at(3760,"B");g.Reset();
        Verify(!at(4060,"B"),"pause or hotplug cancels pending");
        at(4100,null);at(4200,"B");
        Verify(!at(8000,"B"),"sleep and long gaps fail closed");
        at(8010,null);at(8020,"A");at(8200,null);at(8210,"A");
        Verify(!at(8350,"A")&&at(8510,"A"),"exit resets dwell");
    }
    static void Storage(string dir) {
        string path=Path.Combine(dir,"settings.xml");
        bool error;
        var p=Prefs.Load(path,out error);
        Verify(!error && p.Language=="en" && p.Rules.Count==0 && p.Avoid,"safe English defaults");
        p.Language="zh-CN";p.Paused=true;p.Delay=950;p.Cooldown=2700;
        p.Set(Left.Key(2),ActionKind.Folder,dir);
        p.Set(Right.Key(1),ActionKind.Desktop,null);
        Verify(p.Save(path) && p.Save(path),"new and replace");
        var restored=Prefs.Load(path,out error);
        Verify(!error && restored.Language=="zh-CN" && restored.Paused && restored.Delay==950 && restored.Cooldown==2700,"restart language and guards");
        Verify(restored.Get(Left.Key(2)).Path==dir && restored.Get(Right.Key(1)).Kind==ActionKind.Desktop,"distinct persisted actions");
        restored.Set(Right.Key(1),ActionKind.None,null);
        Verify(restored.Rules.Count==1 && restored.Get(Right.Key(1)).Kind==ActionKind.None,"clear one");
        File.WriteAllText(path, File.ReadAllText(path).Replace("zh-CN","fr"));
        Verify(Prefs.Load(path,out error).Language=="en","unknown language");
        File.WriteAllText(path, File.ReadAllText(path).Replace("Desktop","RunAnything"));
        Verify(Prefs.Load(path,out error).Rules.Count==0 && error,"reject unknown action");
        File.WriteAllText(path,"<broken");
        Verify(Prefs.Load(path,out error).Language=="en" && error,"malformed storage");
        Verify(!p.Save(Path.Combine(path,"child")) && p.Language=="zh-CN","unwritable keeps session");
        Verify(Folders.Valid(dir) && !Folders.Valid(path),"existing local directory only");
        foreach(string bad in new[]{null,"cmd.exe","shell:AppsFolder",@"\\server\share",@"C:\foo"" /x",@"C:\.\test",dir+@"\..\other",dir+@"\gone",dir+":stream"})
            Verify(!Folders.Valid(bad),"reject unsafe or missing path");
    }
    [STAThread] static int Main(string[] args) {
        string dir=Directory.CreateDirectory(Path.Combine(Path.GetTempPath(),"Birch-"+Guid.NewGuid().ToString("N"))).FullName;
        try {
            Geometry(); Timing(); Storage(dir); CheckPlatform(dir,args);
            Console.WriteLine("TOTAL "+count);
            return 0;
        } catch(Exception ex) {Console.Error.WriteLine(ex);return 1;}
        finally {Directory.Delete(dir,true);}
    }
    static partial void CheckPlatform(string dir,string[] args);
}