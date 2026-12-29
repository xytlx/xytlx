using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Windows.Interop;
using Birch;
using System.Reflection;
using System.Windows.Automation;
using System.Windows.Input;
using Forms=System.Windows.Forms;

partial class Checks {
    static T Field<T>(object o,string key) {
        return (T)o.GetType().GetField(key,BindingFlags.Instance|BindingFlags.NonPublic).GetValue(o);
    }
    static void Click(Button b) {
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent,b));
    }
    static void Frame(Board b,string dir,string file) {
        b.UpdateLayout();
        b.Dispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(()=>{}));
        var root=(FrameworkElement)b.Content;
        Verify(root.ActualWidth>=740 && root.ActualHeight>=440 && new WindowInteropHelper(b).Handle!=IntPtr.Zero,"live WPF window "+file);
        if(String.IsNullOrEmpty(dir))return;
        Directory.CreateDirectory(dir);
        var bmp=new RenderTargetBitmap((int)root.ActualWidth,(int)root.ActualHeight,96,96,PixelFormats.Pbgra32);
        bmp.Render(root);
        var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(bmp));
        using(var stream=File.Create(Path.Combine(dir,file+".png")))png.Save(stream);
    }
    static void Offscreen(Board b) {
        b.ShowActivated=false;b.ShowInTaskbar=false;
        b.WindowStartupLocation=WindowStartupLocation.Manual;
        b.Left=-29000;b.Top=-29000;b.Width=1060;b.Height=720;
        b.Show();b.UpdateLayout();
    }
    static partial void CheckWindow(string dir,Display[] real,string[] args) {
        string capture=args.Length>0?args[0]:null;
        var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
        string path=Path.Combine(dir,"ui.xml");
        var b=new Board(path);
        b.ChangeLayout(real);
        Offscreen(b);
        Verify(b.Settings.Language=="en" && b.Settings.Rules.Count==0,"first launch without actions");
        Verify(((Grid)b.Content).Background!=null,"opaque client area");
        Verify(typeof(Board).Assembly.Location.EndsWith(".exe",StringComparison.OrdinalIgnoreCase),"tested shipped EXE assembly");
        double width=b.Options[0].ActualWidth;
        Frame(b,capture,"en");
        b.ChangeLayout(new[]{Right,Left});b.UpdateLayout();
        Click(b.Corners[7]);Click(b.Options[2]);
        Verify(b.Settings.Get(Left.Key(3)).Kind==ActionKind.Tasks,"actual corner option");
        Click(b.Corners[0]);Click(b.Options[1]);
        b.Delay.Value=750;
        Frame(b,capture,"action");
        Verify(Math.Abs(b.Options[0].ActualWidth-width)<2,"stable action pane across layouts");
        var viewport=Field<ScrollViewer>(b,"viewport");
        Verify(viewport.ScrollableWidth==0 && viewport.ScrollableHeight==0,"two displays within viewport");
        Verify(b.Corners.TrueForAll(item=>item.ActualWidth>=40 && item.ActualHeight>=40 &&
            item.Focusable && KeyboardNavigation.GetIsTabStop(item) && AutomationProperties.GetName(item).Length>0),
            "corner size and keyboard access");
        Verify(b.Options.TrueForAll(item=>item.Focusable && KeyboardNavigation.GetIsTabStop(item)) && b.Delay.Focusable,"actions and timing keyboard access");
        Click(b.Chinese);
        Verify(b.Settings.Language=="zh-CN" && b.Selected==Right.Key(0) && b.Delay.Value==750,"switch preserves work");
        Verify(AutomationProperties.GetName(b.Corners[0]).Contains("显示桌面"),"localized accessibility name");
        Click(b.Pause);Verify(b.Settings.Paused,"pause");
        Click(b.Pause);
        Click(b.English);
        Verify(b.Settings.Language=="en" && b.Settings.Rules.Count==2,"reverse switch");
        Click(b.Chinese);b.Close();
        var c=new Board(path); c.ChangeLayout(new[]{Right,Left});Offscreen(c);
        Verify(c.Settings.Language=="zh-CN" && c.Settings.Delay==750,"UI reopen");
        Click(c.Corners[7]);Click(c.Theme);
        Frame(c,capture,"zh");
        Click(c.Options[0]);
        Verify(c.Settings.Get(Left.Key(3)).Kind==ActionKind.None,"unassign");
        c.ChangeLayout(new[]{Right});
        Verify(c.Selected==Right.Key(3),"selection recovery");
        c.ChangeLayout(new Display[0]);
        Verify(!c.Options[1].IsEnabled,"disconnected editor blocked");
        c.Close();
        var bad=new Board(Path.Combine(path,"no-write"));bad.ChangeLayout(real);Offscreen(bad);Click(bad.Chinese);
        Verify(bad.Settings.Language=="zh-CN" && bad.HasWarning,"volatile UI with warning");
        bad.Width=814;bad.Height=540;
        Frame(bad,capture,"narrow");
        bad.Close();
        string damaged=Path.Combine(dir,"broken.xml");
        File.WriteAllText(damaged,"<damaged");
        var repair=new Board(damaged);repair.ChangeLayout(real);Offscreen(repair);
        Click(repair.Chinese);
        Verify(repair.HasWarning && File.ReadAllText(damaged)=="<damaged","broken original retained");
        Click(Field<Button>(repair,"retry"));
        Verify(!repair.HasWarning && File.ReadAllText(Directory.GetFiles(dir,"broken.xml.*.bak")[0])=="<damaged","explicit backup and recovery");
        repair.Close();
        var trayBoard=new Board(Path.Combine(dir,"tray.xml"));
        using(var session=new Session(trayBoard,()=>real,rule=>{throw new Exception("unexpected action");})) {
            Offscreen(trayBoard);
            Verify(session.Running,"tray and timer running");
            Click(Field<Button>(trayBoard,"hide"));
            Verify(!trayBoard.IsVisible && session.Running,"hide keeps tray alive");
            var menu=Field<Forms.ContextMenuStrip>(session,"menu");
            menu.Items[1].PerformClick();
            Verify(trayBoard.Settings.Paused,"tray pause");
            menu.Items[3].PerformClick();
            Verify(!session.Running,"tray exit stops timer and removes icon");
        }
        app.Shutdown();
    }
}
