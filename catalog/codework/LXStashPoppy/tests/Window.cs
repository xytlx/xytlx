
using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Reflection;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Input;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Text;

class WindowTest {
    static string temp, root, prefs, output, exe;
    static Window w;
    static Assembly app;
    static string Full(string s) {return Path.Combine(root,s);}
    static void Put(string p,string data) {
        Directory.CreateDirectory(Path.GetDirectoryName(Full(p)));
        File.WriteAllText(Full(p),data);
    }
    static void Git(string cmd) {
        var psi=new ProcessStartInfo(exe,"-c core.hooksPath=NUL -c core.fsmonitor=false "+cmd) {
            WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true};
        using(var p=Process.Start(psi)) {p.WaitForExit(); if(p.ExitCode!=0) throw new Exception(cmd);}
    }
    const string sample="src/Outline.cs";
    static void Seed() {
        Directory.CreateDirectory(root); Git("init -q -b main");
        Git("config user.name Example"); Git("config user.email example@example.invalid");
        Git("config core.autocrlf false");
        foreach(var f in new[]{sample,"src/Editor.cs","src/Markdown.cs","tests/Outline tests.cs","docs/使用说明.md",
            "themes/ink.json","README.md","assets/mark.bin","src/Preview.cs","docs/shortcuts.md","docs/layout.md"}) Put(f,"base\n");
        Git("add ."); Git("commit -qm initial");
        foreach(var name in new[]{"Column spacing","Keyboard navigation","Live preview"}) {
            string f=name.StartsWith("Column")?"docs/layout.md":name.StartsWith("Key")?"docs/shortcuts.md":"src/Preview.cs";
            Put(f,"Notes for "+name+"\n"); Git("stash push -qm \""+name+"\"");
        }
        Put(sample,"class Outline {}\n"); Put("src/Editor.cs","class Editor {}\n"); Put("docs/使用说明.md","## 使用\n");
        Git("add .");
        Put(sample,"class Outline { string title; }\r\n"); Put("themes/ink.json","{}\n"); Put("README.md","# Papertrail\n");
        Put("tests/Outline tests.cs","// Indentation\n"); Put("src/Markdown.cs","class Markdown {}\n");
        Put("draft.txt","new file"); File.WriteAllBytes(Full("assets/mark.bin"),new byte[]{1,0,255});
    }
    static T Find<T>(string key) where T:FrameworkElement {
        var t=w.FindName(key) as T;
        if(t==null) throw new Exception("Missing "+key);
        return t;
    }
    static T[] Children<T>(DependencyObject o) where T:DependencyObject {
        return Enumerable.Range(0,VisualTreeHelper.GetChildrenCount(o)).Select(i=>VisualTreeHelper.GetChild(o,i))
            .SelectMany(c=>new[]{c}.Concat(Children<DependencyObject>(c))).OfType<T>().ToArray();
    }
    static void Check(bool ok,string label) {
        if(!ok) throw new Exception(label+" / "+Find<TextBlock>("Notice").Text);
        Console.WriteLine("PASS "+label);
    }
    static void Pump() {
        var frame=new DispatcherFrame();
        w.Dispatcher.BeginInvoke(DispatcherPriority.ApplicationIdle,new Action(()=>frame.Continue=false));
        Dispatcher.PushFrame(frame); Thread.Sleep(20);
    }
    static void Wait() {
        var sw=Stopwatch.StartNew();
        do { Pump(); if(sw.Elapsed.TotalSeconds>240) throw new Exception("UI timeout"); }
        while(Find<ProgressBar>("Progress").IsVisible);
        Pump();
    }
    static void Click(string key,bool wait=true) {
        var b=Find<Button>(key);
        if(!b.IsEnabled||!b.IsVisible) throw new Exception("Disabled "+key+" / "+Find<TextBlock>("Notice").Text);
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent)); if(wait) Wait();
    }
    static void Capture(string name) {
        w.UpdateLayout(); Pump();
        var surface=Find<Grid>("Surface");
        var img=new RenderTargetBitmap((int)surface.ActualWidth,(int)surface.ActualHeight,96,96,PixelFormats.Pbgra32);
        img.Render(surface);
        var encoder=new PngBitmapEncoder(); encoder.Frames.Add(BitmapFrame.Create(img));
        using(var fs=File.Create(Path.Combine(output,name+".png"))) encoder.Save(fs);
    }
    static void Launch(string path) {
        w=(Window)Activator.CreateInstance(app.GetType("LX.Desk"),new object[]{path});
        w.WindowStartupLocation=WindowStartupLocation.Manual;
        w.Left=-9000;w.Top=-9000;w.ShowActivated=false;w.ShowInTaskbar=false;
        w.Show();Wait();
    }
    static void Open(string dir) {
        w.GetType().GetMethod("Open").Invoke(w,new object[]{dir});Wait();
    }
    static void Run() {
        Seed(); Launch(prefs);
        Check(w.Language.IetfLanguageTag=="en","English first launch");
        Capture("empty"); Open(temp);
        Check(Find<TextBlock>("Notice").Text.Length>0,"invalid repository"); Capture("error");
        Console.WriteLine("Opening fixture"); Open(root); Console.WriteLine("Opened");
        var list=Find<ListBox>("Stack");
        Check(list.ActualWidth>260 && list.Items.Count==3 && Find<StackPanel>("Files").Children.Count==9,"native data after retry");
        var checks=Children<CheckBox>(Find<StackPanel>("Files"));
        foreach(var c in checks) if(new[]{sample,"tests/Outline tests.cs","docs/使用说明.md"}.Contains((string)c.Tag)) c.IsChecked=true;
        var name=Find<TextBox>("NameBox");name.Text="Outline navigation";
        Capture("en"); double wide=w.Width;w.Width=880;Wait();Capture("compact");
        Check(list.ActualWidth>270 && Find<Button>("PreviewSave").ActualWidth>100,"compact desktop actions");
        w.Width=wide;Wait();Click("Zh");
        Check(w.Language.IetfLanguageTag=="zh-cn" && name.Text=="Outline navigation" &&
            Children<CheckBox>(Find<StackPanel>("Files")).Count(c=>c.IsChecked==true)==3,"switch keeps input and selection");
        Click("En");Click("PreviewSave",false);Capture("busy");Wait();
        Check(Find<Button>("Confirm").IsEnabled && Find<Button>("Confirm").IsVisible,"stash preview");
        Capture("save-plan");
        var details=Children<Expander>(Find<StackPanel>("PlanItems"));
        Check(details.Length==3,"inspect contents for each selected path");
        details[1].IsExpanded=true;Wait();
        var versions=Children<TextBox>(VisualTreeHelper.GetParent(details[1])).Select(t=>t.Text).ToArray();
        Check(versions.Length==2 && versions[0].Contains("class Outline {}") &&
            versions[1].Contains("string title"),"separate index and working contents");
        Click("Confirm");
        Check(File.ReadAllText(Full(sample))=="base\n" && list.Items.Count==4,"confirmed stash");
        Capture("saved"); list.SelectedIndex=0; Click("PreviewRestore");
        Children<Expander>(Find<StackPanel>("PlanItems"))[1].IsExpanded=true;
        Wait();Capture("action");
        Click("Zh"); Check(Find<Button>("Confirm").IsEnabled && Children<Expander>(Find<StackPanel>("PlanItems"))[1].IsExpanded,
            "switch keeps plan and expanded path");
        Click("Confirm");Check(File.ReadAllText(Full(sample)).Contains("title") && list.Items.Count==4,"restore keeps entry");
        Capture("zh");list.SelectedIndex=0;Click("PreviewRestore");
        Check(!Find<Button>("Confirm").IsEnabled,"conflict prevents confirm");Capture("conflict");
        Check(!Find<TextBlock>("Warning").Text.Contains("取回以下"),"blocked plan does not promise a restore");
        var esc=new KeyEventArgs(Keyboard.PrimaryDevice,PresentationSource.FromVisual(w),Environment.TickCount,Key.Escape);
        esc.RoutedEvent=Keyboard.PreviewKeyDownEvent; w.RaiseEvent(esc); Wait();
        Check(esc.Handled && Find<ListBox>("Stack").IsVisible,"Escape returns to the list");
        w.Close();Launch(prefs);
        Check(w.Language.IetfLanguageTag=="zh-cn","remember Chinese");w.Close();
        File.WriteAllText(prefs,"broken"); Launch(prefs);
        Check(w.Language.IetfLanguageTag=="en","invalid choice defaults to English");w.Close();
        Launch(root); Click("Zh");
        Check(w.Language.IetfLanguageTag=="zh-cn","unwritable session still switches");w.Close();
    }
    [STAThread] static int Main(string[] args) {
        app=Assembly.LoadFrom(args[0]); output=args[1];Directory.CreateDirectory(output);
        temp=Path.Combine(Path.GetTempPath(),"lxui-"+Guid.NewGuid().ToString("N"));
        root=Path.Combine(temp,"papertrail");prefs=Path.Combine(temp,"preference");
        exe=Environment.GetEnvironmentVariable("LX_TEST_GIT");
        var application=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
        SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext(application.Dispatcher));
        application.DispatcherUnhandledException+=(o,e)=>{
            Console.Error.WriteLine("UI: "+e.Exception.GetType()+" "+e.Exception.Message+" "+e.Exception.StackTrace);
        };
        AppDomain.CurrentDomain.UnhandledException+=(o,e)=>{
            var error=(Exception)e.ExceptionObject;
            Console.Error.WriteLine("Fatal: "+error.GetType()+" "+error.Message+" "+error.StackTrace);
        };
        try { Run();return 0; }
        catch(Exception e){var error=e.GetBaseException();Console.Error.WriteLine(error.GetType()+" "+error.Message+" "+error.StackTrace);return 1;}
        finally {
            application.Shutdown();
            if(Directory.Exists(temp)) {
                foreach(var f in Directory.EnumerateFiles(temp,"*",SearchOption.AllDirectories)) File.SetAttributes(f,FileAttributes.Normal);
                Directory.Delete(temp,true);
            }
        }
    }
}
