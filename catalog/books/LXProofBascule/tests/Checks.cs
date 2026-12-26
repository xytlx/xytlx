using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Globalization;
using Proof;

class Checks
{
    [DllImport("user32", SetLastError=true, CharSet=CharSet.Unicode)]
    static extern IntPtr CreateDesktop(string name, IntPtr device, IntPtr mode, int flags, uint access, IntPtr security);
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct Startup
    {
        public int size;
        public string reserved, desktop, title;
        public int x,y,width,height,cols,rows,color,flags;
        public short show, bytes;
        public IntPtr data, input, output, error;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Child
    {
        public IntPtr process, thread;
        public int pid, tid;
    }
    [DllImport("kernel32", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern bool CreateProcess(string file, string command, IntPtr pa, IntPtr ta, bool inherit,
        int options, IntPtr environment, string cwd, ref Startup si, out Child pi);
    [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr handle, uint ms);
    [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr handle, out int code);
    [DllImport("kernel32")] static extern bool TerminateProcess(IntPtr handle, int status);
    [DllImport("kernel32")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("user32")] static extern bool CloseDesktop(IntPtr handle);

    static int Isolate(string root)
    {
        var si = new Startup { size=Marshal.SizeOf(typeof(Startup)), desktop="Proof" + Guid.NewGuid().ToString("N") };
        var h = CreateDesktop(si.desktop, IntPtr.Zero, IntPtr.Zero, 0, 0x1ff, IntPtr.Zero);
        if (h == IntPtr.Zero) throw new System.ComponentModel.Win32Exception();
        try {
            string exe = System.Reflection.Assembly.GetExecutingAssembly().Location;
            Child child;
            if (!CreateProcess(exe,"\"" + exe + "\" \"" + root + "\" isolated",IntPtr.Zero,IntPtr.Zero,
                true,0,IntPtr.Zero,root,ref si,out child)) throw new System.ComponentModel.Win32Exception();
            try {
                if (WaitForSingleObject(child.process,150000)!=0) {
                    TerminateProcess(child.process, 2);
                    throw new Exception("Test timeout");
                }
                int result;
                if (!GetExitCodeProcess(child.process,out result)) throw new System.ComponentModel.Win32Exception();
                return result;
            } finally { CloseHandle(child.thread); CloseHandle(child.process); }
        } finally { CloseDesktop(h); }
    }
    static string dir;
    static Desk ui;
    static int checks;

    static void Expect(bool ok, string message)
    {
        if (!ok) throw new Exception("Failed: " + message);
        checks++;
    }
    static void Reject(Action action, string key)
    {
        try { action(); }
        catch (ProofError e) { Expect(e.Message == key, key + " got " + e.Message); return; }
        throw new Exception("Did not reject " + key);
    }

    [STAThread]
    static int Main(string[] args)
    {
        if (args.Length == 1) return Isolate(args[0]);
        dir = args[0];
        Environment.CurrentDirectory = dir;
        Thread.CurrentThread.CurrentUICulture = CultureInfo.GetCultureInfo("zh-CN");
        try {
            foreach (string key in new[]{"APPDATA","LOCALAPPDATA","TEMP","TMP","USERPROFILE"}) {
                string profile=Directory.CreateDirectory(Path.Combine(dir,key)).FullName;
                Environment.SetEnvironmentVariable(key,profile);
            }
            Launch();
            Task.Run((Action)Core).GetAwaiter().GetResult();
            RunDesk();
            Console.WriteLine("Peak working set in test process (MiB): " +
                System.Diagnostics.Process.GetCurrentProcess().PeakWorkingSet64 / (1024*1024));
            Console.WriteLine("PASS " + checks + " checks, isolated Windows x64");
            return 0;
        } catch (Exception e) { Console.Error.WriteLine(e); return 1; }
    }

    static void Launch()
    {
        var start = new System.Diagnostics.ProcessStartInfo(Path.Combine(dir,"LXProofBascule.exe"));
        start.UseShellExecute=false;
        start.WorkingDirectory=dir;
        using (var app=System.Diagnostics.Process.Start(start)) {
            try {
                Expect(app.WaitForInputIdle(30000),"standalone process ready");
                for(int n=0;n<200 && app.MainWindowHandle==IntPtr.Zero;n++) {
                    Thread.Sleep(80);
                    app.Refresh();
                }
                Expect(app.MainWindowHandle!=IntPtr.Zero && app.MainWindowTitle=="LXProofBascule","standalone title");
                Expect(app.CloseMainWindow() && app.WaitForExit(12000) && app.ExitCode==0,"standalone exit");
                Console.WriteLine("Standalone window opened and closed on the private desktop");
            } finally { if (!app.HasExited) app.Kill(); }
        }
    }

    static void Core()
    {
        byte[] a = Sample.Pdf(false), b = Sample.Pdf(true);
        File.WriteAllBytes("A.pdf", a);
        File.WriteAllBytes("B.pdf", b);
        var left = Book.Read("A.pdf");
        var right = Book.Read("B.pdf");
        Expect(left.Pages.Count == 6 && right.Pages.Count == 7, "sample sizes");
        var pairs = Compare.Match(left, right, -1, -1);
        string map = String.Join(",", pairs.Select(p => p.A + "/" + p.B + "/" + p.State));
        Console.WriteLine(map);
        Expect(map == "0/0/same,-1/1/added,1/2/same,2/3/same,3/4/changed,4/5/same,5/6/same", "insert + picture");
        var reverse = Compare.Match(right, left, -1, -1);
        Expect(reverse.Count == 7 && reverse[1].State == "removed", "deletion");
        var pin = Compare.Match(left, right, 2, 1);
        Expect(pin.Any(p => p.A == 2 && p.B == 1), "manual pin");
        Expect(pin.Where(p => p.A >= 0).Select(p => p.A).SequenceEqual(Enumerable.Range(0,6)), "A once");
        Expect(pin.Where(p => p.B >= 0).Select(p => p.B).SequenceEqual(Enumerable.Range(0,7)), "B once");
        Expect(Compare.Match(left, left, -1, -1).All(p => p.State == "same"), "identical");
        var result = Compare.Draw(left, right, pairs[4]);
        Expect(result.Delta > 1500 && result.Delta < 400000, "localized replacement");
        Expect(Compare.Draw(left, right, pairs[0]).Delta == 0, "zero mask");
        Expect(Compare.Draw(left, right, pairs[1]).Image != null && Compare.Draw(right,left,reverse[1]).Image != null, "single side");
        Reject(() => Book.Open(new byte[2]), "bad");
        Reject(() => Book.Open(new byte[32 * 1024 * 1024 + 1]), "large");
        Reject(() => Book.Open(Sample.Pdf(false, 81, 600)), "many");
        Reject(() => Book.Open(Sample.Pdf(false, 2, 9000)), "size");
        Reject(() => Book.Open(System.Text.Encoding.ASCII.GetBytes("%PDF-1.4\n/Enc#72ypt 1 0 R\n%%EOF")), "locked");
        Reject(() => Book.Open(System.Text.Encoding.ASCII.GetBytes("%PDF-1.4\n/JavaScript\n%%EOF")), "active");
        Reject(() => Book.Open(System.Text.Encoding.ASCII.GetBytes("%PDF-1.4\n/URI\n%%EOF")), "active");
        Reject(() => Book.Open(System.Text.Encoding.ASCII.GetBytes("%PDF-1.4\nbroken\n%%EOF")), "bad");
        Expect(File.ReadAllBytes("A.pdf").SequenceEqual(a) && File.ReadAllBytes("B.pdf").SequenceEqual(b), "read only");
        Console.WriteLine("Core passed, changed pixels " + result.Delta);
    }
    static T Get<T>(string name) where T:FrameworkElement { return (T)ui.View.FindName(name); }

    static void Tick()
    {
        var frame = new DispatcherFrame();
        Dispatcher.CurrentDispatcher.BeginInvoke(DispatcherPriority.ApplicationIdle,
            new Action(() => frame.Continue = false));
        Dispatcher.PushFrame(frame);
        ui.View.UpdateLayout();
    }
    static void Click(string name)
    {
        var b = Get<Button>(name);
        Console.WriteLine("Click " + name + " " + ui.MessageKey);
        Expect(b.IsVisible && b.IsEnabled && b.ActualWidth > 1, "button " + name);
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Tick();
        while (ui.Busy) { Thread.Sleep(12); Tick(); }
        Tick();
    }
    static void Inspect(DependencyObject d)
    {
        var button = d as Button;
        if (button != null && button.IsVisible && button.IsEnabled && !String.IsNullOrEmpty(button.Name)) {
            var r = button.TransformToAncestor(ui.View).TransformBounds(new Rect(button.RenderSize));
            Expect(r.Left>=-1 && r.Top>=-1 && r.Right<=ui.View.ActualWidth+1 && r.Bottom<=ui.View.ActualHeight+1,"bounds "+button.Name+" "+r);
            Expect(!String.IsNullOrWhiteSpace(System.Windows.Automation.AutomationProperties.GetName(button)) ||
                button.Content is string,"name " + button.Name);
        }
        var text = d as TextBlock;
        if (text!=null && text.IsVisible && text.TextWrapping==TextWrapping.NoWrap &&
            text.TextTrimming==TextTrimming.None && text.Text.Length>0 && text.ActualWidth>0) {
            var line = new FormattedText(text.Text, CultureInfo.InvariantCulture, FlowDirection.LeftToRight,
                new Typeface(text.FontFamily,text.FontStyle,text.FontWeight,text.FontStretch),text.FontSize, Brushes.White, 1.0);
            Expect(line.Width <= text.ActualWidth+3,"text clipped: " + text.Text + " " + line.Width + "/" + text.ActualWidth);
        }
        for(int i=0;i<VisualTreeHelper.GetChildrenCount(d);i++) Inspect(VisualTreeHelper.GetChild(d,i));
    }

    static void Shot(string name, int width, int height, int scale)
    {
        ui.View.Width=width; ui.View.Height=height;
        Tick(); Tick();
        var v=ui.View;
        Expect(v.ActualWidth==width && v.ActualHeight==height,"viewport "+name);
        Inspect(v);
        var rail = Get<ListBox>("Rail");
        if (rail.IsVisible) {
            Expect(rail.ActualWidth>=205 && Get<Button>("Align").ActualWidth>=180,"pair rail usable width");
            foreach (ListBoxItem row in rail.Items) {
                var panel=(DockPanel)row.Content;
                foreach (FrameworkElement tile in panel.Children) {
                    var bounds=tile.TransformToAncestor(rail).TransformBounds(new Rect(tile.RenderSize));
                    Expect(bounds.Left>=0 && bounds.Right<=rail.ActualWidth && tile.ActualWidth>=10,"visible rail tile");
                }
            }
        }
        var render = new RenderTargetBitmap(width*scale,height*scale,96*scale,96*scale,PixelFormats.Pbgra32);
        render.Render(v);
        var writer = new PngBitmapEncoder();
        writer.Frames.Add(BitmapFrame.Create(render));
        using (var file=File.Create(name+".png")) writer.Save(file);
    }

    static void RunDesk()
    {
        var app = new Application { ShutdownMode=ShutdownMode.OnExplicitShutdown };
        SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext());
        string prefs = Path.Combine(dir, "prefs", "language");
        string selected = Path.Combine(dir, "A.pdf");
        string export = Path.Combine(dir, "view.png");
        ui = new Desk(prefs);
        ui.Pick = () => selected;
        ui.Destination = () => export;
        var window = ui.CreateWindow();
        window.SizeToContent = SizeToContent.WidthAndHeight;
        window.ShowActivated=false;
        window.ShowInTaskbar=false;
        window.Show();
        Expect(ui.Locale=="en" && !File.Exists(prefs),"fresh en");
        Shot("en",1200,780,1);
        Shot("small-en",720,500,2);
        Click("Help");
        Shot("help",720,500,2);
        Click("Dismiss");
        Get<Button>("OpenA").RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        ui.View.UpdateLayout();
        Expect(ui.Busy && Get<Button>("Stop").IsVisible,"progress dialog");
        Expect(Get<Button>("Chinese").IsEnabled,"language during load");
        Get<Button>("Chinese").RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Expect(ui.Locale=="zh-CN" && ui.Busy,"change while rendering");
        Get<Button>("Stop").RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        while (ui.Busy) { Thread.Sleep(12); Tick(); }
        Expect(ui.A==null && ui.Locale=="zh-CN","cancel without partial book");
        Click("English");
        Click("OpenA");
        Expect(ui.A!=null && ui.B==null, "first file");
        Click("Chinese");
        Expect(ui.Locale=="zh-CN" && ui.A!=null && new Desk(prefs).Locale=="zh-CN","explicit choice");
        Shot("one",720,500,2);
        selected=Path.Combine(dir,"B.pdf");
        Click("OpenB");
        var list = Get<ListBox>("Rail");
        Expect(list.Items.Count==7,"pairs visible");
        Click("Filter");
        Expect(list.Items.Count==2, "skip same");
        Click("Next");
        Expect(ui.Current.A==3 && ui.Current.B==4, "navigate");
        Shot("small-zh",720,500,2);
        Click("Revision");
        Expect(ui.Layer=="Revision","revision layer");
        Click("Original"); Click("Plus");
        Expect(ui.Layer=="Original" && ui.Zoom>1,"view controls");
        Click("English");
        Expect(ui.Locale=="en" && ui.Current.A==3 && list.Items.Count==2 && ui.Zoom>1 && ui.Layer=="Original","preserve view");
        Click("Fit"); Click("Overlay");
        Expect(Get<Image>("Paper").Source!=null,"mask layer");
        Click("Export");
        Expect(File.Exists(export) && new BitmapImage(new Uri(export)).PixelHeight==1280, "PNG");
        byte[] written=File.ReadAllBytes(export);
        Click("Export");
        Expect(File.ReadAllBytes(export).SequenceEqual(written),"no clobber");
        Expect(ui.MessageKey=="write","overwrite declined");
        export=Path.Combine(dir,"retry.png");
        Click("Export");
        Expect(File.ReadAllBytes(export).SequenceEqual(written) && ui.MessageKey=="saved","retry saved");
        selected=Path.Combine(dir,"missing.pdf");
        Click("SelectB");
        Expect(ui.MessageKey=="read" && ui.Current.B==4,"failed replacement retains result");
        Shot("error",720,500,2);
        Click("Align");
        Get<TextBox>("NumberA").Text="200";
        Click("Apply");
        Expect(Get<Button>("Apply").IsVisible, "invalid manual");
        Get<TextBox>("NumberA").Text="3"; Get<TextBox>("NumberB").Text="2";
        Click("Apply");
        Expect(ui.Current.A==2 && ui.Current.B==1,"manual UI");
        Click("Align");
        Shot("manual",720,500,2);
        Click("Auto");
        Expect(list.Items.Count==7,"reset alignment");
        Click("Clear");
        Expect(ui.A==null && ui.B==null, "clear");
        Shot("reset",1200,780,1);
        Click("Demo");
        Expect(list.Items.Count==7, "demo");
        list.SelectedIndex=4;
        Tick(); while (ui.Busy) { Thread.Sleep(12); Tick(); }
        Shot("action",1240,904,1);
        Shot("small-action",720,500,2);
        Click("Chinese");
        Click("Filter");
        Shot("zh",1240,904,1);
        Expect(ui.Current.B==4 && list.Items.Count==2,"zh filter");
        Click("Prev");
        Expect(ui.Current.A<0 && ui.Current.B==1,"insertion");
        Click("Clear");
        selected=Path.Combine(dir,"A.pdf");
        Click("OpenB"); Click("OpenA");
        Click("Filter");
        Expect(list.Items.Count==0, "all same");
        Shot("identical",720,500,2);
        Click("Filter");
        Expect(list.Items.Count==6, "restore all");
        File.WriteAllText(prefs,"invalid");
        Expect(new Desk(prefs).Locale=="en","invalid preference");
        Expect(File.ReadAllBytes("A.pdf").SequenceEqual(Sample.Pdf(false)) && File.ReadAllBytes("B.pdf").SequenceEqual(Sample.Pdf(true)), "GUI preserves sources");
        window.Close();
        ui=new Desk(Path.Combine(dir,"A.pdf","language"));
        window=ui.CreateWindow(); window.ShowActivated=false; window.Show(); Tick();
        Click("Chinese");
        Expect(ui.Locale=="zh-CN" && ui.MessageKey=="memory", "unavailable storage");
        window.Close();
        app.Shutdown();
    }
}
