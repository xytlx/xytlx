using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using D = System.Drawing;
using R = System.Drawing.Rectangle;
using P = System.Drawing.Point;
using Frame;

class Checks : ISession {
    [DllImport("user32")] static extern IntPtr GetThreadDesktop(uint id);
    [DllImport("kernel32")] static extern uint GetCurrentThreadId();
    [DllImport("user32")] static extern IntPtr GetThreadDpiAwarenessContext();
    [DllImport("user32")] static extern bool AreDpiAwarenessContextsEqual(IntPtr first,IntPtr second);
    [DllImport("user32", CharSet=CharSet.Unicode)] static extern bool GetUserObjectInformation(
        IntPtr h, int index, StringBuilder name, int bytes, out int needed);
    [DllImport("user32")] static extern IntPtr LoadCursor(IntPtr h, IntPtr id);
    [DllImport("user32")] static extern IntPtr CreateCursor(IntPtr h, int x, int y, int w, int height, byte[] and, byte[] xor);
    [DllImport("user32")] static extern bool DestroyCursor(IntPtr h);
    static void Check(bool ok, string message) { if (!ok) throw new Exception(message); }
    static void Report(string message) { File.AppendAllText("report.txt", message + "\n"); }
    [STAThread]
    static int Main(string[] args) {
        try {
            var name = new StringBuilder(256); int needed;
            Check(GetUserObjectInformation(GetThreadDesktop(GetCurrentThreadId()), 2, name, 512, out needed)
                && args.Length == 1 && args[0] == name.ToString() && args[0].StartsWith("FrameLab"), "Desktop isolation");
            foreach (string key in new[]{"LOCALAPPDATA","TEMP","TMP"})
                Environment.SetEnvironmentVariable(key, Environment.CurrentDirectory);
            System.Threading.Thread.CurrentThread.CurrentUICulture = new System.Globalization.CultureInfo("zh-CN");
            var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            Check(AreDpiAwarenessContextsEqual(GetThreadDpiAwarenessContext(),new IntPtr(-4)),"Per-monitor V2 manifest");
            var tests = new Checks();
            tests.Startup();
            tests.Geometry();
            tests.Pixels();
            tests.Overlays();
            tests.Menu();
            tests.Gui();
            tests.Workflow();
            app.Shutdown();
            File.WriteAllText("success", "ok");
            return 0;
        } catch (Exception e) { Report(e.ToString()); return 1; }
    }
    void Startup() {
        using (var p = Process.Start(new ProcessStartInfo("LXCursorFrame.exe") { UseShellExecute=false })) {
            try {
                p.WaitForInputIdle(7000);
                for(int i=0;i<80 && p.MainWindowHandle==IntPtr.Zero;i++) { System.Threading.Thread.Sleep(50); p.Refresh(); }
                Check(p.MainWindowTitle.Contains("LXCursorFrame"), "EXE startup");
                Check(p.CloseMainWindow() && p.WaitForExit(6000) && p.ExitCode==0, "Normal close");
            } finally { if(!p.HasExited) p.Kill(); }
        }
        Report("PASS private desktop, EXE launch and close");
    }
    void Geometry() {
        var bounds = new R(-2560,-240,4480,1440);
        Check(Area.Drag(new P(59,79),new P(-80,-60),bounds)==new R(-80,-60,140,140),"Reverse drag / signed axes");
        Check(Area.Drag(new P(-3000,-300),new P(2010,2000),bounds)==bounds,"Clamping");
        Check(!Area.Valid(new R(0,0,0,0)) && !Area.Valid(new R(0,0,20000,20000)),"Empty/huge");
        foreach (double scale in new[]{1.0,1.25,1.5,2.0}) {
            int x = (int)(80*scale);
            Check(Area.Drag(new P(-x,0),new P(79,19),bounds).Width==x+80,"No DIP conversion");
        }
        Report("PASS reverse drag, negative origin, 100/125/150/200% synthetic physical edges and limits");
    }
    static int Pixel(BitmapSource image, int x,int y) {
        var b = new byte[4]; image.CopyPixels(new Int32Rect(x,y,1,1),b,4,0);
        return b[2]*65536+b[1]*256+b[0];
    }
    [DllImport("gdi32")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [DllImport("gdi32")] static extern IntPtr SelectObject(IntPtr dc,IntPtr h);
    [DllImport("gdi32")] static extern bool DeleteObject(IntPtr h);
    [DllImport("gdi32")] static extern bool DeleteDC(IntPtr dc);
    static Shot Compose(D.Bitmap b, P origin, R box, R[] screens, IntPtr cursor, P tip) {
        var dc=CreateCompatibleDC(IntPtr.Zero);
        var surface=b.GetHbitmap();
        var old=SelectObject(dc,surface);
        try { return Compositor.Read(box,screens,dc,origin,cursor,tip); }
        finally { SelectObject(dc,old); DeleteObject(surface); DeleteDC(dc); }
    }
    void Pixels() {
        using(var b = new D.Bitmap(240,180,System.Drawing.Imaging.PixelFormat.Format32bppRgb)) {
            using(var g=D.Graphics.FromImage(b)) {
                g.Clear(D.Color.DarkRed); g.FillRectangle(D.Brushes.LightBlue,120,0,120,180);
            }
            var origin=new P(-120,-90);
            var screens=new[]{new R(-120,-90,120,180),new R(0,-60,120,150)};
            var area = new R(-40,-80,121,150);
            var plain=Compose(b,origin,area,screens,IntPtr.Zero,new P());
            Report(String.Format("Pixels {0:X}, {1:X}, {2:X}",Pixel(plain.Image,39,0),Pixel(plain.Image,40,0),Pixel(plain.Image,40,20))); Check(Pixel(plain.Image,39,0)==0x8b0000 && Pixel(plain.Image,40,0)==0 &&
                Pixel(plain.Image,40,20)==0xadd8e6 && !plain.HasPointer,"Seam, gap and hidden cursor");
            var ibeam=LoadCursor(IntPtr.Zero,new IntPtr(32513));
            var text=Compose(b,origin,area,screens,ibeam,new P(30,-5));
            int changes=0;
            for(int y=40;y<110;y++) for(int x=41;x<100;x++)
                if(Pixel(plain.Image,x,y)!=Pixel(text.Image,x,y)) changes++;
            Check(text.HasPointer && changes>3, "I-beam on colored background");
            using(var green=new D.Bitmap(24,24)) {
                using(var g=D.Graphics.FromImage(green)) g.Clear(D.Color.LimeGreen);
                var icon=green.GetHicon();
                try {
                    var blend=Compose(b,origin,area,screens,icon,new P(-10,-15));
                    Check(blend.HasPointer && Pixel(blend.Image,30,65)==0x32cd32,"Color cursor");
                } finally {DestroyCursor(icon);}
            }
            IntPtr pen=Pointer();
            try {
                var hit=Compose(b,origin,area,screens,pen,new P(-10,-15));
                Check(hit.HasPointer && Pixel(hit.Image,30,65)==0xffffff && Pixel(hit.Image,29,64)==0x8b0000,"Offset hotspot");
                var edge=Compose(b,origin,area,screens,pen,new P(-41,-10));
                Check(edge.HasPointer && Pixel(edge.Image,1,73)!=0x8b0000,"Partial cursor at left edge");
                Check(!Compose(b,origin,area,screens,pen,new P(-100,5)).HasPointer,"Outside cursor");
            } finally { DestroyCursor(pen); }
        }
        Report("PASS split synthetic displays, black gap, color, native I-beam, custom hotspot, clipping, missing pointer");
    }
    static IntPtr Pointer() {
        var mask=Enumerable.Repeat((byte)255,128).ToArray(); var ink=new byte[128];
        var rows=new[]{"W","WW","WBW","WBBW","WBBBW","WBBBBW","WBBBBBW","WBBBBBBW","WBBBBBBBW",
            "WBBBBBBBBW","WBBBBBBBBBW","WBBBBBBBBBBW","WBBBBBBBBBBBW","WBBBBBBBBBBBBW",
            "WBBBBBBBWWWWWWW","WBBBWBBBW","WBBWWBBBBW","WBW  WBBBW","WW   WBBBBW","W     WBBBW",
            "      WBBBBW","       WBBBW","       WBBWW","        WW"};
        for(int y=0;y<rows.Length;y++) for(int x=0;x<rows[y].Length;x++) {
            if(rows[y][x]==' ') continue;
            int i=(y+4)*4+(x+3)/8; byte bit=(byte)(128 >> ((x+3)%8));
            mask[i]&=(byte)~bit;
            if(rows[y][x]=='W') ink[i]|=bit;
        }
        var h=CreateCursor(IntPtr.Zero,3,4,32,32,mask,ink);
        Check(h!=IntPtr.Zero,"Custom cursor"); return h;
    }
    [DllImport("user32")] static extern bool PostMessage(IntPtr window, uint msg,IntPtr w,IntPtr l);
    static void WaitUntil(Func<bool> complete) {
        var clock=Stopwatch.StartNew();
        while(!complete() && clock.ElapsedMilliseconds<5000) {
            Pump(); System.Threading.Thread.Sleep(12);
        }
        Check(complete(),"Timed out waiting for an isolated window");
    }
    void Overlays() {
        int calls=0;
        R? result=null;
        Action<R?> selected=delegate(R? r) { calls++; result=r; };
        var bounds = new R(0,0,600,400);
        var picker = new Picker(bounds,"Test drag",selected);
        var points = new System.Collections.Generic.Queue<P>(new[]{new P(225,172),new P(122,55),new P(122,55)});
        picker.Sample=delegate {return points.Dequeue();};
        picker.Show(); Pump();
        Check(picker.Visible && picker.Bounds==bounds,"Picker bounds");
        foreach(uint msg in new uint[]{0x201,0x200,0x202})
            Check(PostMessage(picker.Handle,msg,new IntPtr(msg==0x202?0:1),new IntPtr(0x0037007a)),"Send drag");
        WaitUntil(delegate{return calls>0;});
        Check(calls==1 && result==new R(122,55,104,118) && !picker.Visible,"One selection");
        picker=new Picker(bounds,"Cancel drag",selected); picker.Show(); Pump();
        PostMessage(picker.Handle,0x100,new IntPtr(27),IntPtr.Zero);
        WaitUntil(delegate{return calls>1;});
        Check(calls==2 && !result.HasValue && !picker.Visible,"Esc selection");
        picker=new Picker(new R(-960,-100,1920,800),"Signed region",selected);
        picker.Show(); Pump(); Check(picker.Bounds==new R(-960,-100,1920,800),"Signed picker window");
        PostMessage(picker.Handle,0x100,new IntPtr(27),IntPtr.Zero);
        WaitUntil(delegate{return calls>2;});
        calls=0; bool fire=true;
        Action<bool> end=delegate(bool elapsed){calls++; fire=elapsed;};
        var timer=new Countdown(bounds,3,"Cancel",end);
        timer.Show(); Pump();
        timer.Controls.OfType<System.Windows.Forms.Button>().Single().PerformClick();
        Check(calls==1 && !fire && !timer.Visible,"Cancel button");
        timer=new Countdown(bounds,1,"Cancel",end);
        var watch=Stopwatch.StartNew();
        timer.Show(); WaitUntil(delegate{return calls>1;}); timer.Cancel();
        Check(calls==2 && fire && !timer.Visible && watch.ElapsedMilliseconds>=990,"Deadline single shot");
        Report("PASS private picker drag/escape, cancel control, non-activating timer and exactly one timeout");
    }
    void Menu() {
        using(var menu=new System.Windows.Forms.ContextMenuStrip()) {
            menu.Items.Add("Fit to canvas"); menu.Items.Add("Actual size"); menu.Items.Add("Show grid");
            menu.Show(new P(110,100)); menu.Items[2].Select(); Pump();
            Check(menu.Visible && menu.Items[2].Selected,"Native menu open");
            using(var bmp=new D.Bitmap(menu.Width,menu.Height)) {
                menu.DrawToBitmap(bmp,new R(P.Empty,menu.Size));
                var box=new R(new P(-100,10),menu.Size);
                var tip=new P(box.X+44, box.Y+menu.Items[2].Bounds.Top+4);
                var pen=Pointer();
                try {
                    var frame=Compose(bmp,box.Location,box,new[]{box},pen,tip);
                    Check(menu.Visible && frame.HasPointer && Pixel(frame.Image,44,tip.Y-box.Y)==0xffffff
                          && Pixel(frame.Image,46,tip.Y-box.Y+4)==0,"Native menu and pointer");
                } finally {DestroyCursor(pen);}
            }
            menu.Close();
        }
        Report("PASS private native drop-down rendered to a memory bitmap, pointer at menu item");
    }
    R box = new R(-220,0,620,298);
    Studio window;
    int reads,delay;
    bool fail, cancelPick;
    Action<bool> finish;
    string file;
    public void Pick(Action<R?> done) { Check(!window.IsVisible,"Hide during pick"); done(cancelPick ? (R?)null : box); }
    public void Wait(R region,int seconds,Action<bool> done) {
        Check(!window.IsVisible && region==box,"Hidden while waiting"); delay=seconds; finish=done;
    }
    public Shot Snap(R r) {
        Check(!window.IsVisible && r==box,"Hidden during capture"); reads++;
        if(fail) throw new IOException();
        using(var b=new D.Bitmap(620,298,System.Drawing.Imaging.PixelFormat.Format32bppRgb)) {
            using(var g=D.Graphics.FromImage(b)) DrawScene(g);
            var h=Pointer();
            try {return Compose(b,box.Location,box,new[]{box},h,new P(290,166));}
            finally {DestroyCursor(h);}
        }
    }
    static void DrawScene(D.Graphics g) {
        using(var sky=new D.Drawing2D.LinearGradientBrush(new R(0,0,620,298),
             D.Color.FromArgb(73,110,144),D.Color.FromArgb(250,187,140),90f))
        using(var face=new D.Font("Segoe UI",11))
        using(var bold=new D.Font("Segoe UI",11,D.FontStyle.Bold))
        using(var ridge=new D.SolidBrush(D.Color.FromArgb(53,88,111)))
        using(var shade=new D.SolidBrush(D.Color.FromArgb(24,55,72))) {
            g.SmoothingMode=D.Drawing2D.SmoothingMode.AntiAlias;
            g.FillRectangle(sky,0,0,620,298);
            g.FillEllipse(D.Brushes.PeachPuff,147,74,86,86);
            g.FillPolygon(ridge,new[]{new P(0,193),new P(83,121),new P(158,172),new P(182,159),new P(278,211),new P(435,99),new P(620,227),new P(620,298),new P(0,298)});
            g.FillPolygon(shade,new[]{new P(0,149),new P(120,190),new P(173,221),new P(265,199),new P(325,159),new P(461,205),new P(620,138),new P(620,298),new P(0,298)});
            g.FillRectangle(D.Brushes.WhiteSmoke,0,0,620,44);
            g.DrawString("Ridge study",bold,shade,18,11);
            g.DrawString("View     "+(char)0x2304,bold,shade,439,11);
            g.FillRectangle(D.Brushes.White,407,44,196,158);
            g.FillRectangle(D.Brushes.PaleTurquoise,413,145,184,38);
            g.DrawString("Fit to canvas",face,shade,431,61);
            g.DrawString("Actual size",face,shade,431,103);
            g.DrawString("Show grid",bold,shade,431,153);
        }
    }
    static void Pump() {
        Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(delegate{}));
    }
    Button B(string id) { return (Button)window.Body.FindName(id); }
    void Click(string id) {
        var b=B(id); Check(b.IsEnabled && b.IsVisible && b.ActualWidth>0,id+" reachable");
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent)); Pump();
    }
    void Render(string fileName,double scale) {
        var root=window.Body; root.UpdateLayout();
        foreach (var button in Walk(root).OfType<Button>().Where(b=>b.IsVisible)) {
            var p=button.TranslatePoint(new Point(),root);
            Check(!string.IsNullOrEmpty(AutomationProperties.GetName(button)) &&
                p.X>=-1 && p.Y>=-1 && p.X+button.ActualWidth<=root.ActualWidth+1 &&
                p.Y+button.ActualHeight<=root.ActualHeight+1,button.Name+" bounds / accessibility");
        }
        foreach(var label in Walk(root).OfType<TextBlock>().Where(t=>t.IsVisible && t.Text.Length!=0)) {
            var p=label.TranslatePoint(new Point(),root);
            Check(p.X>=-1 && p.Y>=-1 && p.X+label.ActualWidth<=root.ActualWidth+1 &&
                  p.Y+label.ActualHeight<=root.ActualHeight+1 && label.ActualHeight>0 &&
                  label.ActualWidth+label.Margin.Left+label.Margin.Right>=label.DesiredSize.Width-2,
                  "Text bounds "+label.Text+" at "+p+" width "+label.ActualWidth+" desired "+label.DesiredSize.Width);
        }
        var img=new RenderTargetBitmap((int)Math.Ceiling(root.ActualWidth*scale),
            (int)Math.Ceiling(root.ActualHeight*scale),96*scale,96*scale,PixelFormats.Pbgra32);
        img.Render(root);
        Export.Write(img,fileName+".png");
    }
    static System.Collections.Generic.IEnumerable<DependencyObject> Walk(DependencyObject n) {
        for(int i=0;i<VisualTreeHelper.GetChildrenCount(n);i++) {
            var c=VisualTreeHelper.GetChild(n,i); yield return c;
            foreach(var d in Walk(c)) yield return d;
        }
    }
    void Open(string path, bool small) {
        window=new Studio(path,this);
        window.Width=small?680:920; window.Height=small?430:620;
        window.Show(); Pump();
    }
    void Workflow() {
        bool hidden=false;
        int calls=0;
        var host=new Session(key=>key,delegate(R r,R[] displays) {
            calls++;
            hidden=!window.IsVisible && !System.Windows.Forms.Application.OpenForms.Cast<System.Windows.Forms.Form>().Any(f=>f.Visible);
            using(var bitmap=new D.Bitmap(r.Width,r.Height)) {
                using(var g=D.Graphics.FromImage(bitmap)) g.Clear(D.Color.RoyalBlue);
                return Compose(bitmap,r.Location,r,displays,IntPtr.Zero,P.Empty);
            }
        });
        window=new Studio("workflow.txt",host) { Width=680,Height=430 };
        window.Show(); Pump(); Click("Select");
        var picker=System.Windows.Forms.Application.OpenForms.OfType<Picker>().Single();
        var points=new System.Collections.Generic.Queue<P>(new[]{new P(15,18),new P(314,217)});
        picker.Sample=delegate {return points.Count==2?points.Dequeue():new P(314,217);};
        foreach(uint msg in new uint[]{0x201,0x202})
            Check(PostMessage(picker.Handle,msg,IntPtr.Zero,new IntPtr(0x0012000f)),"Workflow drag");
        WaitUntil(delegate{return window.IsVisible;});
        Check(calls==1 && hidden && window.Current!=null && window.Current.Image.PixelWidth==300 &&
            Pixel(window.Current.Image,15,20)==0x4169e1,"Hidden before single frame");
        Click("Repeat");
        var retry=System.Windows.Forms.Application.OpenForms.OfType<Countdown>().Single();
        retry.Cancel();
        Pump(); Check(window.IsVisible && calls==1 && window.Current!=null,"Cancel real retake");
        window.Close(); Report("PASS integrated WPF selection, real 3 s wait, hidden at memory capture, cancel on retake");
    }
    void Gui() {
        Open("pref",false);
        Check(!window.Chinese && !File.Exists("pref"),"Default English"); Render("en",1);
        Click("Sec5"); cancelPick=true; Click("Select");
        Check(reads==0 && window.IsVisible,"Cancel selection"); cancelPick=false;
        Click("Select"); finish(false); Pump();
        Check(reads==0 && window.IsVisible && delay==5,"Cancel wait");
        Click("Select"); finish(true); Pump();
        Check(reads==1 && window.Current!=null,"Manual one shot"); Render("action",1);
        var image=window.Current;
        Click("Zoom"); var pic=(Image)window.Body.FindName("Picture");
        Check(!Double.IsNaN(pic.Width) && pic.ActualWidth>0,"Actual pixels");
        Click("Zoom"); Check(Double.IsNaN(pic.Width),"Fit restored");
        Click("Zh"); Check(window.Chinese && window.Current==image,"Switch keeps preview");
        Click("Repeat"); Check(delay==5,"Delay retained"); finish(false); Pump();
        Check(window.Current==image,"Keep on cancel");
        Click("Save"); Check(window.Current==image && !File.Exists("out.png"),"Cancel save");
        file="wrong.jpeg"; Click("Save"); Check(!File.Exists(file),"Reject incorrect extension");
        file="missing/test.png"; Click("Save"); Check(window.Current==image,"Failed save recoverable");
        file="out.png"; Click("Save");
        using(var png=new D.Bitmap(file)) {
            Check(png.Width==620 && png.Height==298 && png.GetPixel(510,166).R==255 &&
                png.GetPixel(510,166).G==255 && png.GetPixel(510,166).B==255,"Lossless PNG hotspot");
        }
        File.WriteAllText(file,"existing");
        var first=File.ReadAllBytes(file); Click("Save");
        Check(first.SequenceEqual(File.ReadAllBytes(file)), "Existing file unchanged");
        fail=true; Click("Repeat"); finish(true); Pump(); fail=false;
        Check(window.Current==image,"Keep after error");
        Click("Drop"); Check(window.Current==null,"Discard"); Render("zh",1);
        window.Close(); Open("pref",true); Check(window.Chinese,"Reload");
        Click("Sec10"); Render("small-ready",2); Click("En"); Render("small-first",2); Click("Zh");
        Click("Sec3"); Click("Select"); finish(true); Pump(); Render("small-zh",2);
        Click("En"); Check(!window.Chinese && window.Current!=null,"English immediate"); Render("small-en",2);
        Click("Repeat"); Check(delay==3,"Compact retry"); finish(true); Pump();
        file="compact.png"; Click("Save"); Check(File.Exists(file),"Compact save"); Click("Drop");
        window.Close(); Open("pref",true); Check(!window.Chinese,"English reload"); window.Close();
        File.WriteAllText("pref","invalid"); Open("pref",true); Check(!window.Chinese,"Invalid fallback");
        window.Close(); Open("pref/no",true); Click("Zh"); Check(window.Chinese,"Unavailable storage"); window.Close();
        var localized=new Countdown(box,5,"取消",end=>{}, "秒");
        localized.Show(); Pump();
        Check(localized.Controls.OfType<System.Windows.Forms.Label>().Single().Text=="5 秒","Localized timer");
        localized.Cancel();
        Report("PASS WPF EN/ZH, preference, unavailable storage, cancel, retry, errors, PNG, discard, small window at 2x");
    }
    public string Destination(Window owner) { return file; }
}
