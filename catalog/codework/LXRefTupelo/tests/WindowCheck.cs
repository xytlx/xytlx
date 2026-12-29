using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Automation;
using System.Windows.Automation.Peers;
using System.Windows.Automation.Provider;
using System.Windows.Media;
using System.Windows.Input;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Tupelo;

class WindowCheck
{
    static Desk w;
    static string output;
    static T Get<T>(string name) where T: FrameworkElement
    {
        return (T)((FrameworkElement)w.Content).FindName(name);
    }
    static void Test(bool condition, string name)
    {
        if (!condition) throw new Exception(name);
        Console.WriteLine("PASS " + name);
    }
    static void Pump(int ms)
    {
        var f = new DispatcherFrame();
        var timer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(ms) };
        timer.Tick += (s,e) => { f.Continue = false; timer.Stop(); };
        timer.Start();
        Dispatcher.PushFrame(f);
    }
    static void Wait(Func<bool> ok)
    {
        for (int i=0; i<500 && !ok(); ++i) Pump(50);
        if (!ok()) throw new Exception("Window did not settle");
        Pump(180);
    }
    static void Click(string name)
    {
        Button b = Get<Button>(name);
        Test(b.IsVisible && b.IsEnabled, name + " available");
        ((IInvokeProvider)new ButtonAutomationPeer(b).GetPattern(PatternInterface.Invoke)).Invoke();
        Pump(160);
    }
    static void Press(Key key)
    {
        var target = Get<ListBox>("Timeline");
        var ev = new KeyEventArgs(Keyboard.PrimaryDevice, PresentationSource.FromVisual(w), Environment.TickCount, key)
            { RoutedEvent=Keyboard.PreviewKeyDownEvent };
        target.RaiseEvent(ev);
        Pump(100);
        Test(ev.Handled,"key " + key);
    }
    static void Shot(string name)
    {
        w.UpdateLayout();
        var root = (FrameworkElement)w.Content;
        var bmp = new RenderTargetBitmap((int)root.ActualWidth,(int)root.ActualHeight,96,96,PixelFormats.Pbgra32);
        bmp.Render(root);
        var enc = new PngBitmapEncoder();
        enc.Frames.Add(BitmapFrame.Create(bmp));
        using(var f = File.Create(Path.Combine(output,name + ".png"))) enc.Save(f);
    }
    static void Start(string repo)
    {
        w = new Desk(repo) { Width=1260, Height=848, ShowActivated=false, ShowInTaskbar=false };
        w.Show(); Pump(160);
    }
    [STAThread] static int Main(string[] args)
    {
        Environment.SetEnvironmentVariable("LOCALAPPDATA", Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N")));
        var application = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext());
        application.DispatcherUnhandledException += (s,e) => {
            Console.WriteLine(e.Exception.GetType().Name+" "+e.Exception.Message);
            Console.WriteLine(e.Exception.StackTrace);
            Environment.Exit(2);
        };
        output = args[1];
        try
        {
            Start(null);
            Test(!w.Zh && Get<Button>("Choose").IsVisible, "English first launch");
            Shot("first");
            w.Open(args[0]);
            Wait(() => w.Data != null);
            var pick = Get<ComboBox>("RightRef");
            pick.SelectedItem = pick.Items.Cast<Ref>().First(x=>x.Name=="release/1.1");
            Wait(()=>w.Data != null && w.Data.Right == "release/1.1");
            Test(w.Data.All.Count == 15 && w.Data.All.Count(x=>x.Match)==2, "topology and patch marks");
            Shot("en");
            Click("Patch");
            Wait(()=>w.Selected != null && w.Selected.Match && Get<ListBox>("Files").Items.Count == 3);
            Shot("action");
            var source = w.Selected.Id;
            Click("Peer");
            Wait(()=>w.Selected.Id!=source && w.Selected.Side=="R" && w.Selected.Match);
            Test(w.Selected.Title=="Backport the scale fix", "exact patch partner");
            var search = Get<TextBox>("Search");
            search.Text = "Merge";
            Click("Next");
            Wait(()=>w.Selected != null && w.Selected.Merge && Get<ListBox>("Files").Items.Count == 2);
            var id = w.Selected.Id;
            Click("Chinese");
            Test(w.Zh && w.Selected.Id==id && search.Text=="Merge", "language keeps search and selection");
            Shot("zh");
            Click("English");
            Test(!w.Zh && w.Selected.Id==id, "switch back");
            Click("CloseDetails");
            w.Width=964; w.Height=578; Pump(150);
            w.FocusGraph();
            Press(Key.Home);
            Wait(()=>w.Selected!=null && w.Selected.Side=="L");
            Press(Key.Right);
            Wait(()=>w.Selected!=null && w.Selected.Side=="R");
            search.Text="no-such-subject";
            Test(Get<TextBlock>("Hits").Text=="No hits","search failure");
            Shot("compact");
            search.Clear();
            w.Width=1260; w.Height=848; Pump(120);
            Click("Swap");
            Wait(()=>w.Data != null && w.Data.Left=="release/1.1");
            Click("Base");
            Wait(()=>w.Selected != null && w.Selected.Side=="B");
            Click("Reload");
            Wait(()=>w.Data!=null && w.Data.Left=="release/1.1" && w.Data.Right=="main");
            Test(true,"refresh keeps refs");
            Click("Chinese");
            w.Close();
            Start(null);
            Test(w.Zh, "reopen stored language");
            w.Close();
            string lang = Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA"),"LXRefTupelo","language");
            File.WriteAllText(lang,"unsupported");
            Start(null);
            Test(!w.Zh, "unknown preference");
            File.Delete(lang);
            Directory.CreateDirectory(lang);
            Click("Chinese");
            Test(w.Zh, "storage unavailable");
            w.Open(Path.Combine(output,"absent-repo"));
            Wait(()=>Get<TextBlock>("Problem").IsVisible);
            Shot("error");
            w.Open(args[0]);
            Wait(()=>w.Data != null);
            Test(w.Zh, "recovery");
            if (args.Length > 2)
            {
                w.Open(args[2]);
                Wait(()=>w.Data!=null && w.Data.All.Count==1025);
                w.FocusGraph();
                Press(Key.End);
                Wait(()=>w.Selected!=null && w.Selected.Side=="B" && Get<ListBox>("Files").Items.Count==1);
                Test(w.Selected.Title=="Start","1024 rows and root files");
                Shot("long");
            }
            w.Close();
            return 0;
        }
        catch(Exception e) { Console.WriteLine(e.GetType().Name + " " + e.Message); Console.WriteLine(e.StackTrace); if(w!=null && w.IsVisible) Shot("debug"); return 1; }
        finally { application.Shutdown(); }
    }
}