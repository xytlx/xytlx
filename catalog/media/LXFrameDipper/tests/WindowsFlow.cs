using System;
using System.Drawing;
using System.IO;
using LX;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media.Imaging;
using System.Windows.Media;
using System.Windows.Threading;
using System.Threading;
using System.Diagnostics;
using Rectangle=System.Drawing.Rectangle;
using Button=System.Windows.Controls.Button;

class WindowsFlow {
    static void Expect(bool ok,string title) { Checks.Check(ok,title); }
    static void RunOne() {
        var loop=new DispatcherFrame();
        Dispatcher.CurrentDispatcher.BeginInvoke(DispatcherPriority.ApplicationIdle,new Action(()=>loop.Continue=false));
        Dispatcher.PushFrame(loop);
    }
    static void Pump(int ms) {
        var sw=Stopwatch.StartNew();
        do { RunOne(); Thread.Sleep(8); } while(sw.ElapsedMilliseconds<ms);
    }
    static void Click(Window ui,string name) {
        var b=(Button)ui.FindName(name);
        Expect(b.IsEnabled && b.IsVisible,"active "+name);
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        RunOne();
    }
    static void Press(Window window,System.Windows.Input.Key key) {
        var input=new System.Windows.Input.KeyEventArgs(System.Windows.Input.Keyboard.PrimaryDevice,
            PresentationSource.FromVisual(window),Environment.TickCount,key);
        input.RoutedEvent=System.Windows.Input.Keyboard.PreviewKeyDownEvent;
        window.RaiseEvent(input);RunOne();
        Expect(input.Handled,"keyboard "+key);
    }
    static void Snap(Window ui,string file) {
        Pump(130);
        var client=(FrameworkElement)ui.Content;
        var bmp=new RenderTargetBitmap((int)client.ActualWidth,(int)client.ActualHeight,96,96,PixelFormats.Pbgra32);
        bmp.Render(client);
        var enc=new PngBitmapEncoder();enc.Frames.Add(BitmapFrame.Create(bmp));
        using(var stream=File.Create(file))enc.Save(stream);
    }
    [System.Runtime.InteropServices.DllImport("user32.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode,SetLastError=true)]
    static extern IntPtr CreateDesktop(string name,IntPtr device,IntPtr mode,int flags,uint access,IntPtr sa);
    [System.Runtime.InteropServices.DllImport("user32.dll",SetLastError=true)]
    static extern bool SetThreadDesktop(IntPtr desk);
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr desk);
    // Use a private, non-interactive desktop for window tests. Never switch the input desktop.
    public static void Isolated(string dir) {
        var desktop=CreateDesktop("FrameTest"+Guid.NewGuid().ToString("N"),IntPtr.Zero,IntPtr.Zero,0,0x00C7,IntPtr.Zero);
        if(desktop==IntPtr.Zero)throw new System.ComponentModel.Win32Exception();
        Exception failure=null;
        var thread=new Thread(()=>{
            try {
                if(!SetThreadDesktop(desktop))throw new System.ComponentModel.Win32Exception();
                Run(dir);
            }catch(Exception e){failure=e;}
        });
        thread.SetApartmentState(ApartmentState.STA);
        try {thread.Start();thread.Join();} finally {CloseDesktop(desktop);}
        if(failure!=null)throw new Exception("Window checks",failure);
    }
    static void Run(string dir) {
        var app=new Application {ShutdownMode=ShutdownMode.OnExplicitShutdown};
        System.Windows.Forms.Integration.WindowsFormsHost.EnableWindowsFormsInterop();
        var prefs=Path.Combine(dir,"ui","language");
        var editor=new Editor(prefs);
        var ui=editor.Window;
        ui.Show();Pump(200);
        Expect(!editor.Text.Chinese,"English first launch");
        Snap(ui,Path.Combine(dir,"en.png"));
        Click(ui,"Language");
        Expect(editor.Text.Chinese && Words.Read(prefs),"manual switch");
        Click(ui,"Language");
        Expect(!Words.Read(prefs),"switch back");
        var screen=System.Windows.Forms.Screen.PrimaryScreen.Bounds;
        Console.WriteLine("Display "+screen+" WPF scale "+VisualTreeHelper.GetDpi(ui).DpiScaleX);
        Expect(Recorder.Place(screen,screen,500,56).IsEmpty,"no room for stop bar rejects capture");
        ui.Hide();
        using(var scene=new Scene()) {
            scene.Show();Pump(140);
            var rect=scene.RectangleToScreen(scene.Crop);
            // Drive the real selection overlay on the private desktop. Return geometry only.
            var type=typeof(Recorder).Assembly.GetType("LX.Picker");
            var begin=type.GetMethod("Begin");
            Rectangle picked=Rectangle.Empty;
            Action<Rectangle> output=value=>picked=value;
            begin.Invoke(null,new object[]{editor.Text,output});
            Pump(130);
            System.Windows.Forms.Form form=null;
            foreach(System.Windows.Forms.Form view in System.Windows.Forms.Application.OpenForms)
                if(view.GetType()==type && view.Bounds.Contains(rect))form=view;
            Expect(form!=null,"real selection overlay");
            var from=form.PointToClient(new System.Drawing.Point(rect.Right,rect.Bottom));
            var to=form.PointToClient(rect.Location);
            var flags=System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance;
            foreach(var evt in new[]{"OnMouseDown","OnMouseMove","OnMouseUp"}) {
                var p=evt=="OnMouseDown"?from:to;
                type.GetMethod(evt,flags).Invoke(form,new object[]{new System.Windows.Forms.MouseEventArgs(System.Windows.Forms.MouseButtons.Left,1,p.X,p.Y,0)});
            }
            Pump(100);
            Expect(picked==rect,"reverse drag maps exact client rectangle");
            var clip=new Clip(720,400,15);
            var cancel=new Clip(720,400,10);
            int before=Directory.GetFiles(dir).Length;
            var first=new Recorder(rect,cancel,editor.Text,scene.Next,r=>{});
            Expect(first.Begin(),"begin cancel path");
            Pump(180);
            ((System.Windows.Forms.Button)first.Controls["Discard"]).PerformClick();
            Expect(scene.Count==0 && !cancel.Live && Directory.GetFiles(dir).Length==before,"cancel countdown without files");
            var shielded=new Clip(720,400,10);
            string hiddenReason=null;
            var hidden=new Recorder(rect,shielded,editor.Text,scene.Next,r=>hiddenReason=r);
            Expect(hidden.Begin(),"begin occlusion test");
            using(var cover=new System.Windows.Forms.Form{FormBorderStyle=System.Windows.Forms.FormBorderStyle.None,TopMost=true,StartPosition=System.Windows.Forms.FormStartPosition.Manual,Bounds=hidden.Bounds,ShowInTaskbar=false}) {
                cover.Show();Pump(620);
                Console.WriteLine("Covered stop bar: "+shielded.State+" reason "+hiddenReason);
                cover.Close();
            }
            bool protectedStop=hiddenReason=="lost" && !shielded.Live;
            if(shielded.Live)((System.Windows.Forms.Button)hidden.Controls["Stop"]).PerformClick();
            string reason=null;
            var bar=new Recorder(rect,clip,editor.Text,()=>{try{return scene.Next();}catch(Exception err){Console.WriteLine(err);throw;}},r=>reason=r);
            Expect(bar.Begin() && bar.Visible && !bar.Bounds.IntersectsWith(rect),"visible separate toolbar");
            Pump(3700);
            var pause=(System.Windows.Forms.Button)bar.Controls["Pause"];
            pause.PerformClick();int saved=scene.Count;Pump(250);
            Console.WriteLine("Paused: state "+clip.State+" frames "+saved+" now "+scene.Count+" enabled "+pause.Enabled+" visible "+bar.Visible+" reason "+reason+" bar "+bar.Bounds+" region "+rect); Expect(saved>0 && scene.Count==saved && clip.State==Mode.Paused,"real paused capture");
            pause.PerformClick();
            var wait=Stopwatch.StartNew();
            while(scene.Count<25 && wait.ElapsedMilliseconds<7000)Pump(25);
            ((System.Windows.Forms.Button)bar.Controls["Stop"]).PerformClick();
            Expect(scene.Count>=25 && reason=="" && !clip.Live && clip.Frames.Count==scene.Count,"stop and retain synthetic frames");
            Console.WriteLine("Captured ms "+string.Join(",",clip.Frames.ConvertAll(f=>f.Ms)));
            scene.Close();
            editor.Open(clip);ui.Show();Pump(180);
            Click(ui,"Next");Click(ui,"Next");Click(ui,"In");
            Click(ui,"Next");Click(ui,"Next");Click(ui,"Next");
            Click(ui,"Play");Pump(430);Click(ui,"Play");
            Expect(editor.Current>5 && editor.First==2,"play advances within trim");
            Snap(ui,Path.Combine(dir,"action.png"));
            Click(ui,"Out");int last=editor.Last;
            var speeds=(Panel)ui.FindName("Speeds");
            ((Button)speeds.Children[2]).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            Click(ui,"Mask");
            bool canExportDraft=((Button)ui.FindName("Export")).IsEnabled;
            Console.WriteLine("Export enabled with draft mask: "+canExportDraft);
            Expect(protectedStop && !canExportDraft,"covered bar stops and draft blocks export");
            Press(ui,System.Windows.Input.Key.Right);
            Press(ui,System.Windows.Input.Key.Enter);
            Expect(editor.MaskCount==1 && ((Button)ui.FindName("Export")).IsEnabled,"confirm keyboard mask");
            Click(ui,"Undo");
            Expect(editor.MaskCount==0,"undo redaction");
            editor.ApplyMask(new Rectangle(13,13,88,27));
            Click(ui,"Language");
            Expect(editor.Text.Chinese && editor.MaskCount==1 && editor.Last==last && editor.First==2 && editor.Speed==1.5,"locale preserves edit");
            Click(ui,"Prev");
            Press(ui,System.Windows.Input.Key.Home);
            Expect(editor.Current==2,"jump to selected first frame");
            Snap(ui,Path.Combine(dir,"zh.png"));
            ui.Width=780;ui.Height=550;
            Snap(ui,Path.Combine(dir,"compact.png"));
            editor.Write(Path.Combine(dir,"missing","out.gif"));
            Pump(450);
            Expect(((TextBlock)ui.FindName("Message")).Text==editor.Text["failed"] && editor.MaskCount==1,"save failure preserves edits");
            string export=Path.Combine(dir,"scene.gif");
            editor.Write(export);
            wait.Restart();
            while(!File.Exists(export) && wait.ElapsedMilliseconds<20000)Pump(60);
            Pump(100);
            Console.WriteLine(((TextBlock)ui.FindName("Message")).Text);
            Expect(File.Exists(export),"export from editor");
            using(var gif=System.Drawing.Image.FromFile(export)) {
                int length=gif.GetFrameCount(System.Drawing.Imaging.FrameDimension.Time);
                Expect(length==last-1 && System.Drawing.ImageAnimator.CanAnimate(gif),"independent animation reader");
                var durations=gif.GetPropertyItem(0x5100).Value;
                int sum=0,actual=0;
                for(int n=0;n<length;n++) {
                    sum+=clip.Frames[n+2].Ms;actual+=BitConverter.ToInt32(durations,4*n);
                    gif.SelectActiveFrame(System.Drawing.Imaging.FrameDimension.Time,n);
                    var f=(Bitmap)gif;
                    for(int i=13;i<101;i++)for(int j=13;j<40;j++)if(f.GetPixel(i,j).ToArgb()!=-16777216)throw new Exception("visible masked pixel");
                    if(f.GetPixel(104,20).B<95)throw new Exception("outside pixel");
                }
                Expect(Math.Abs(sum/15.0-actual)<=.51,"adjusted delays and all decoded masks");
                int ticks=0;
                EventHandler advance=(s,e)=>Interlocked.Increment(ref ticks);
                System.Drawing.ImageAnimator.Animate(gif,advance);
                wait.Restart();
                var seen=new System.Collections.Generic.HashSet<int>();
                while(ticks<length+2 && wait.ElapsedMilliseconds<6000) {
                    Pump(24);
                    lock(gif) {
                        System.Drawing.ImageAnimator.UpdateFrames(gif);
                        int hash=0;
                        for(int x=120;x<480;x+=8)hash=unchecked(hash*31+((System.Drawing.Bitmap)gif).GetPixel(x,100).ToArgb());
                        seen.Add(hash);
                    }
                }
                System.Drawing.ImageAnimator.StopAnimate(gif,advance);
                Expect(ticks>length && seen.Count>1,"GDI+ player loops with visible motion");
                Console.WriteLine("Playback events "+ticks+" distinct samples "+seen.Count+" output frames "+length);
            }
        }
        ui.Close();
        Expect(Directory.GetFiles(dir,"*.tmp").Length==0,"no temporary exports");
        var restart=new Editor(prefs);
        restart.Window.Show();Pump(100);
        Expect(restart.Text.Chinese,"reopened UI restores Chinese");
        Click(restart.Window,"Language");
        restart.Window.Close();
        File.WriteAllText(prefs,"zh-Hans");
        var invalid=new Editor(prefs);
        invalid.Window.Show();Pump(100);
        Expect(!invalid.Text.Chinese,"invalid UI preference restores English");
        invalid.Window.Close();
        var denied=new Editor(dir);
        denied.Window.Show();Pump(100);
        Click(denied.Window,"Language");
        Expect(denied.Text.Chinese && ((TextBlock)denied.Window.FindName("Message")).Text==denied.Text["storage"],"session language without storage");
        denied.Window.Close();
        app.Shutdown();
    }
}
