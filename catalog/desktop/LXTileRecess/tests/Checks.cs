using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using System.Windows.Media.Imaging;
using R=System.Drawing.Rectangle;
using Forms=System.Windows.Forms;
using Tile;

class Model : IDesk {
    public List<Display> D=new List<Display> {
        new Display("A",new R(0,0,1920,1080),new R(0,40,1920,1040),96),
        new Display("B",new R(-2560,-100,2560,1440),new R(-2500,-100,2500,1440),144)
    };
    public bool Reused, Wrong, Steal, Gone, Blocked;
    public int Writes, Focus=8;
    public List<Display> Screens(){return D;}
    public long Foreground(){return Focus;}
    public bool Mark(Item i){i.Tag=42;return true;}
    public void Release(Item i){i.Tag=0;}
    public State Read(Item i){
        if (Gone) return State.Gone;
        if (Reused || i.Tag!=42) return State.Replaced;
        return Blocked ? State.Blocked : State.Normal;
    }
    public bool Move(Item i,R box,Display d,bool mini) {
        Writes++;
        if(Steal) Focus++;
        if(Wrong) box.Offset(60,0);
        i.Box=box; return true;
    }
}

class Checks {
    [DllImport("user32")] static extern bool ShowWindowAsync(IntPtr h,int mode);
    [DllImport("user32")] static extern bool PostMessage(IntPtr h,int m,IntPtr w,IntPtr l);
    [DllImport("user32")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
    [DllImport("user32")] static extern bool GetWindowRect(IntPtr h,out Edges e);
    [StructLayout(LayoutKind.Sequential)] struct Edges {public int l,t,r,b;}
    [DllImport("imm32")] static extern bool ImmDisableIME(uint thread);
    static string dir,desk;
    static void Log(string t){File.AppendAllText("report.txt",t+Environment.NewLine);}
    static void Assert(bool ok,string t){if(!ok) throw new Exception(t); Log("OK  "+t);}
    static R Rect(long h){Edges e;if(!GetWindowRect((IntPtr)h,out e))throw new Exception("invalid fixture");return R.FromLTRB(e.l,e.t,e.r,e.b);}
    static void Pump(int ms){
        var f=new DispatcherFrame();
        var t=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(ms)};
        t.Tick+=delegate {t.Stop();f.Continue=false;};
        t.Start();Dispatcher.PushFrame(f);
    }
    static void Wait(Func<bool> ok,string label,int ms=5500){
        Stopwatch sw=Stopwatch.StartNew();
        while(!ok() && sw.ElapsedMilliseconds<ms) Pump(55);
        Assert(ok(),label);
    }
    static void Snapshot(Shell w,string file){
        Pump(130);
        var v=(FrameworkElement)w.Content;
        v.UpdateLayout();
        var b=new RenderTargetBitmap((int)v.ActualWidth,(int)v.ActualHeight,96,96,System.Windows.Media.PixelFormats.Pbgra32);
        b.Render(v);
        var e=new PngBitmapEncoder();e.Frames.Add(BitmapFrame.Create(b));
        using(var s=File.Create(file+".png")) e.Save(s);
    }
    static void Click(Button b){
        if(!b.IsEnabled)throw new Exception("Disabled "+b.Content);
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Pump(70);
    }
    static void Pick(Shell w,string title) {
        var c=w.Rows.Children.OfType<CheckBox>().Single(x=>((Item)x.Tag).Title==title);
        if(!c.IsEnabled)throw new Exception("disabled row "+title);
        var p=new System.Windows.Automation.Peers.CheckBoxAutomationPeer(c);
        ((System.Windows.Automation.Provider.IToggleProvider)p).Toggle(); Pump(60);
        Assert(c.IsChecked==w.Session.Items.Any(i=>i.Title==title && !i.Leaving),"accessible selection "+title);
    }
    static void Steps(Session s){for(int k=0;k<6;k++)s.Pulse();}
    static void Logic(){
        var m=new Model();
        foreach(var d in m.D.Concat(new[]{new Display("P",new R(0,0,1080,1920),new R(0,0,1080,1880),120)})) {
            for(int n=1;n<=9;n++){
                var zones=Layout.Split(d,n);
                if(zones.Count!=n || zones.Any(z=>!d.Work.Contains(z) || z.Width<1 || z.Height<1) ||
                   zones.Any(a=>zones.Count(b=>a.IntersectsWith(b))!=1)) throw new Exception("geometry");
            }
            Assert(Layout.Split(d,1)[0].X-d.Work.X==d.Dpi/12,"contained distinct zones / DPI "+d.Dpi);
        }
        var left=m.D[1];
        var old=new R(-2370,230,700,500);
        Assert(left.ToScreen(left.ToWorkspace(old))==old && left.ToWorkspace(old).X==-2430,"workspace offsets");
        var x=new Item{H=7,Pid=4,Thread=3,Born=2,Box=old,Title="private title"};
        string file=Path.Combine(dir,"model");
        var s=new Session(m,file);
        s.Add(x);Steps(s);
        Assert(m.Writes==0 && s.Plan().Single().Target.X<0,"preview on secondary without writes");
        s.Start();Steps(s);
        Assert(m.Writes==1 && left.Work.Contains(x.Box) && !File.ReadAllText(file).Contains("private"),"journal before placement without titles");
        m.D.Remove(left);Steps(s);
        Assert(s.Mode=="paused" && m.Writes==1,"unplug pauses reflow");
        s.Stop();Steps(s);
        Assert(m.D[0].Work.Contains(x.Box) && !File.Exists(file),"lost display restores on remaining work area");
        var twin=new Item{H=9,Pid=4,Thread=3,Born=2,Box=new R(25,65,500,400)};
        m=new Model();s=new Session(m,file);x.Box=old;s.Add(x);s.Add(twin);s.Start();Steps(s);
        Assert(m.D[1].Work.Contains(x.Box) && m.D[0].Work.Contains(twin.Box),"two screens with 96/144 DPI stay independent");
        m.D[1]=new Display("B",left.Bounds,left.Work,192);Steps(s);
        Assert(s.Mode=="paused" && m.Writes==2,"scale change stops further writes");
        s.Stop();Steps(s);
        Assert(x.Box==old && twin.Box==new R(25,65,500,400),"mixed DPI recovery");
        m=new Model();s=new Session(m,file);s.Add(x);s.Add(twin);s.Start();s.Pulse();s.Stop();Steps(s);
        Assert(m.Writes==2 && x.Box==old,"stop interrupts reflow before next client");
        m=new Model();s=new Session(m,file);x.Box=old;s.Add(x);s.Start();Steps(s);
        m.Blocked=true;s.Pulse();
        m.Gone=true;Steps(s);
        Assert(s.Mode=="preview" && s.Items.Count==0 && m.Writes==1,"transiently hidden then destroyed");
        foreach(string failure in new[]{"focus","offset","changed","reused","denied","closed"}){
            m=new Model();s=new Session(m,file); x.Box=old;
            s.Add(x);s.Start();
            m.Steal=failure=="focus";m.Wrong=failure=="offset";m.Reused=failure=="reused";
            m.Blocked=failure=="denied";m.Gone=failure=="closed";
            Steps(s);
            if(failure=="changed"){x.Box=old;Steps(s);}
            if(m.Gone) Assert(m.Writes==0 && s.Items.Count==0,"closed client gone");
            else Assert(s.Mode=="paused" && m.Writes==(m.Reused||m.Blocked?0:1),"pause on "+failure);
            m.Steal=m.Wrong=m.Blocked=false;
            s.Stop();Steps(s);
            Assert(!m.Reused || m.Writes==0,"safe stop / "+failure);
        }
        s=new Session(new Model(),Path.Combine(dir,"model","bad"));
        File.WriteAllText(file,"broken");
        s.Add(x);s.Start();Steps(s);
        Assert(s.Mode=="paused" && x.Box==old,"storage failure prevents move");
        s.Stop();Steps(s);
        var corrupt=new Session(new Model(),file);
        Assert(corrupt.Mode=="damaged","unreadable recovery never applied");
        Assert(!Words.Save(file,"zh-CN") && new Words(file).Code=="en","storage unavailable");
        File.Delete(file);
    }
    static void Fixtures(){
        var forms=new List<Forms.Form>();
        int j=0;
        foreach(string name in new[]{"Atlas notes","Reading list","Field sketches","Plan for Friday","Pinned tool","Fixed panel"}){
            var f=new Forms.Form{Text=name,StartPosition=Forms.FormStartPosition.Manual,
                Bounds=new R(38+j*42,52+j*38,460+j*10,320)};
            if(j==4)f.FormBorderStyle=Forms.FormBorderStyle.SizableToolWindow;
            if(j==5)f.FormBorderStyle=Forms.FormBorderStyle.FixedSingle;
            f.Show();forms.Add(f);j++;
        }
        var timer=new Forms.Timer{Interval=300};
        timer.Tick+=delegate{if(File.Exists("done") || !File.Exists("live")) Forms.Application.Exit();};
        timer.Start();
        File.WriteAllLines("handles",forms.Select(f=>f.Handle.ToInt64().ToString()));
        Forms.Application.Run();
    }
    static void Gui(){
        new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
        var win=new Shell(dir);
        win.Show();Pump(350);
        Assert(win.Lang.Code=="en" && win.Rows.Children.Count==0 && !win.Go.IsEnabled,"empty English startup");
        win.Close();Pump(100);
        File.WriteAllText("live","1");
        using(var f=PrivateRun.Child(desk,"Checks",desk+" fixtures",dir)) try {
            Wait(()=>File.Exists("handles"),"fixtures on private desktop");
            var h=File.ReadAllLines("handles").Select(long.Parse).ToArray();
            foreach(long a in h){
                uint id;GetWindowThreadProcessId((IntPtr)a,out id);
                if(id!=f.Id)throw new Exception("foreign window");
            }
            var home=h.Select(Rect).ToArray();
            win=new Shell(dir); win.Show();Pump(500);
            Assert(win.Rows.Children.Count==4 && win.Lang.Code=="en","only normal windows listed");
            Snapshot(win,"en");
            win.Width=800;win.Height=495;Pump(160);
            Assert(win.Go.IsVisible && win.Go.ActualHeight>=42 && win.Go.TranslatePoint(new Point(0,0),win).Y>0,"compact window controls");
            win.Width=1060;win.Height=700;Pump(180);
            Pick(win,"Atlas notes");Pick(win,"Reading list");
            Assert(home.SequenceEqual(h.Select(Rect)),"preview untouched");
            win.Export(Path.Combine(dir,"en.txt"));
            Assert(File.ReadAllText("en.txt").Contains("Zone 2") && !File.ReadAllText("en.txt").Contains("Reading list"),"English geometry-only export");
            Click(win.Chinese);
            Assert(win.Lang.Code=="zh-CN" && win.Session.Items.Count==2,"switch retains picks");
            win.Export(Path.Combine(dir,"plan.txt"));
            var plan=File.ReadAllText("plan.txt");
            Assert(plan.Contains("分区") && !plan.Contains("Atlas"),"localized anonymous layout export");
            Click(win.English); Click(win.Go);
            Wait(()=>win.Session.Mode=="live" && Rect(h[0])!=home[0] && Rect(h[1])!=home[1],"start tiles only picks");
            var first=Rect(h[0]);var second=Rect(h[1]);
            Assert(!first.IntersectsWith(second) && Rect(h[2])==home[2],"separate cells");
            Pick(win,"Field sketches");
            Wait(()=>Rect(h[2])!=home[2] && !Rect(h[1]).IntersectsWith(Rect(h[2])),"live opt-in reflow");
            Snapshot(win,"action");
            ShowWindowAsync((IntPtr)h[1],7);
            Wait(()=>IsIconic((IntPtr)h[1]) && Rect(h[2])==second,"minimized remains asleep");
            PostMessage((IntPtr)h[1],0x112,(IntPtr)0xF120,IntPtr.Zero);
            Wait(()=>!IsIconic((IntPtr)h[1]) && Rect(h[2])!=second,"unminimize rejoins");
            Pick(win,"Field sketches");
            Wait(()=>Rect(h[2])==home[2] && Rect(h[1])==second,"uncheck restores only removed");
            Pick(win,"Field sketches"); Wait(()=>Rect(h[2])!=home[2],"re-add");
            Assert(PostMessage((IntPtr)h[2],16,IntPtr.Zero,IntPtr.Zero),"fixture close requested");
            Pump(80);
            Wait(()=>win.Session.Items.Count==2 && Rect(h[1])==second,"closed window reflows");
            Assert(!win.Rows.Children.OfType<CheckBox>().Any(c=>((Item)c.Tag).H==h[2]),"closed window removed immediately");
            Click(win.Chinese); Snapshot(win,"zh");
            ShowWindowAsync((IntPtr)h[1],7);
            Wait(()=>IsIconic((IntPtr)h[1]) && Rect(h[0])!=first,"minimize before stop");
            Assert(win.Session.Items[1].Home==home[1],"retains original coordinates through reflow");
            Click(win.End);
            Wait(()=>win.Session.Mode=="preview" && Rect(h[0])==home[0] && IsIconic((IntPtr)h[1]),"stop keeps minimized");
            Assert(new Desktop().List().Single(a=>a.H==h[1]).Box==home[1],"saved minimized position");
            PostMessage((IntPtr)h[1],0x112,(IntPtr)0xF120,IntPtr.Zero);
            Pump(180);
            Wait(()=>Rect(h[1])==home[1],"restored normal rectangle");
            Assert(h.Skip(3).Select(Rect).SequenceEqual(home.Skip(3)),"no bystander moved");
            win.Close();Pump(100);
            win=new Shell(dir);win.Show();Pump(270);
            Assert(win.Lang.Code=="zh-CN","reopen preference");
            Pick(win,"Atlas notes"); Click(win.Go);
            Wait(()=>Rect(h[0])!=home[0],"single-window session");
            win.Close(); Wait(()=>!win.IsVisible && Rect(h[0])==home[0],"exit restores");
            File.WriteAllText("language","invalid");
            var d=new Desktop();
            var interrupted=new Session(d,Path.Combine(dir,"session"));
            interrupted.Add(d.List().Single(a=>a.H==h[0]));
            interrupted.Start();Steps(interrupted);
            Assert(Rect(h[0])!=home[0],"interrupted session prepared");
            win=new Shell(dir);win.Show();Pump(250);
            Assert(win.Session.Mode=="recover" && win.Lang.Code=="en","recovery requires explicit action and invalid setting falls back");
            Click(win.End);
            Wait(()=>Rect(h[0])==home[0] && win.Session.Mode=="preview","recovery from journal");
            Pick(win,"Atlas notes");Click(win.Go);
            Wait(()=>Rect(h[0])!=home[0],"tiling before minimized exit");
            ShowWindowAsync((IntPtr)h[0],7);
            Wait(()=>IsIconic((IntPtr)h[0]),"minimized at exit");
            win.Close();Wait(()=>!win.IsVisible,"exit while minimized");
            Assert(File.Exists("session") && IsIconic((IntPtr)h[0]),"verified backup retained for minimized exit");
            PostMessage((IntPtr)h[0],0x112,(IntPtr)0xF120,IntPtr.Zero);
            Wait(()=>!IsIconic((IntPtr)h[0]),"client awake");
            win=new Shell(dir);win.Show();Pump(240);
            Click(win.End);
            Wait(()=>win.Session.Mode=="preview" && Rect(h[0])==home[0] && !File.Exists("session"),"reopen after minimized exit");
            win.Close();
            File.WriteAllText("session","bad data");
            win=new Shell(dir);win.Show();Pump(180);
            Assert(win.Session.Mode=="damaged" && !win.Go.IsVisible && Rect(h[0])==home[0],"bad recovery cannot start");
            win.Session.Discard();Pump(200);win.Close();
            string locked=Path.Combine(dir,"not-a-folder");
            File.WriteAllText(locked,"test");
            win=new Shell(locked);win.Show();Pump(180);Click(win.Chinese);
            Assert(win.Lang.Code=="zh-CN","session language without storage");
            Pick(win,"Atlas notes");Click(win.Go);
            Assert(win.Session.Mode=="paused" && Rect(h[0])==home[0],"real GUI blocks on journal failure");
            Click(win.End);Wait(()=>win.Session.Mode=="preview","exit blocked session");win.Close();
        } finally {File.WriteAllText("done","1");if(!f.WaitForExit(3000)){f.Kill();f.WaitForExit();}}
    }
    [STAThread] static int Main(string[] args) {
        if(args.Length==0)return 5;
        desk=args[0];dir=Environment.CurrentDirectory;
        PrivateRun.Guard(desk);
        ImmDisableIME(uint.MaxValue);
        foreach(var k in new[]{"APPDATA","LOCALAPPDATA","USERPROFILE","TEMP","TMP"})Environment.SetEnvironmentVariable(k,dir);
        try{
            if(args.Length==2){Fixtures();return 0;}
            Logic();
            using(var smoke=PrivateRun.Child(desk,"LXTileRecess","",dir)) try{
                Wait(()=>{smoke.Refresh();return smoke.MainWindowHandle!=IntPtr.Zero;},"actual EXE standalone",10000);
                IntPtr handle=smoke.Handle;
                smoke.CloseMainWindow();
                Assert(smoke.WaitForExit(4000) && PrivateRun.Exit(handle)==0,"clean launch and exit");
            }finally{if(!smoke.HasExited){smoke.Kill();smoke.WaitForExit();}}
            Gui();
            Log("PASS");return 0;
        } catch(Exception e){Log(e.ToString());return 1;}
    }
}
