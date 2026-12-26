using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Automation;
using System.Windows.Threading;
using Estuary;

partial class Checks
{
    static Shell window;
    static string answer;
    static T Get<T>(string name) where T : FrameworkElement
    {
        var result=(T)((FrameworkElement)window.Content).FindName(name);
        if (result==null) throw new Exception("Missing control "+name);
        return result;
    }
    static void Pump()
    {
        var watch=Stopwatch.StartNew();
        do {
            window.Dispatcher.Invoke(new Action(delegate{}),DispatcherPriority.ApplicationIdle);
            if (watch.ElapsedMilliseconds>20000) throw new TimeoutException();
            Thread.Sleep(10);
        } while (window.Busy);
        window.UpdateLayout();
    }
    static void Click(string name)
    {
        var b=Get<Button>(name);
        Check(b.IsVisible && b.IsEnabled && !String.IsNullOrEmpty(AutomationProperties.GetName(b)),name+" unavailable");
        window.Dispatcher.Invoke(new Action(delegate {
            Check(SynchronizationContext.Current is DispatcherSynchronizationContext,"WPF dispatcher context");
            b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        }),DispatcherPriority.Input);
        Pump();
    }
    static void Size(int w,int h)
    {
        window.Width=w; window.Height=h;
        Pump();
    }
    static void Shot(string name, int scale=1)
    {
        Pump();
        var area=(FrameworkElement)window.Content;
        var bitmap=new RenderTargetBitmap((int)area.ActualWidth*scale,(int)area.ActualHeight*scale,96*scale,96*scale,PixelFormats.Pbgra32);
        bitmap.Render(area);
        var encoder=new PngBitmapEncoder();
        encoder.Frames.Add(BitmapFrame.Create(bitmap));
        using(var output=File.Create(Path.Combine(capture,name+".png"))) encoder.Save(output);
        foreach (string item in new[]{"Pick","English","Chinese","Open","Rescan","Save","FilterAll","FilterConflict","FilterReady","FilterMissing","FilterReview"}) {
            var b=Get<Button>(item);
            if (!b.IsVisible) continue;
            var p=b.TranslatePoint(new Point(0,0),area);
            Check(p.X>=-1 && p.Y>=-1 && p.X+b.ActualWidth<=area.ActualWidth+1 && p.Y+b.ActualHeight<=area.ActualHeight+1 && b.ActualHeight>=28,name+" clipped "+item);
        }
    }
    static void Start(string pref)
    {
        window=new Shell(pref, save=>answer) { ShowActivated=false,ShowInTaskbar=false,Width=1140,Height=770 };
        window.Show();
        Pump();
    }
    static void Gui()
    {
        var app=new Application { ShutdownMode=ShutdownMode.OnExplicitShutdown };
        Thread.CurrentThread.CurrentUICulture=new System.Globalization.CultureInfo("zh-CN");
        input=Directory.CreateDirectory(Path.Combine(root,"Field journal")).FullName;
        Put("Atlas.md","# Field journal\n\n[[Tides|Tide tables]]\n[[Lookout]]\n[[Old pier]]\n[[Walks/Headland#Low tide|Morning route]]\n[[海岸#潮汐]]\n[[Dunes#Plants]]\n[[Beacon]]\n[[North/Lookout]]\n[[West inlet]]\n![[Sketch]]");
        Put("North/Lookout.md","[[Tides]]\n[[South/Lookout|Across the bay]]");
        Put("South/Lookout.md","[[Lookout]]");
        Put("Walks/Headland.md","## Low tide\n[[Atlas]]");
        Put("Walks/Dunes.md","[[Beacon]]");
        Put("Water/Tides.md","[[Sea grass]]");
        Put("Water/海岸.md","## 潮汐");
        Put("Beacon.md","[[Atlas]]");
        string pref=Path.Combine(root,"choice.txt");
        Start(pref);
        Check(!window.Zh && !File.Exists(pref),"fresh launch");
        Shot("en");
        answer=null; Click("Pick");
        Check(window.Current==null,"cancel");
        answer=Path.Combine(root,"NotFound"); Click("Pick");
        Check(window.Error!=null,"error");
        Shot("error");
        answer=input; Click("Pick");
        Check(window.Error==null && window.Current.Rows.Count==17,"recovery");
        Shot("action");
        var list=Get<ListBox>("Results");
        var tree=Get<TreeView>("Notes");
        var first=(TreeViewItem)tree.Items[0];
        var item=(TreeViewItem)first.Items[0];
        item.IsSelected=true; Pump();
        Check(list.Items.Count==10,"source filter");
        Click("FilterConflict");
        Check(list.Items.Count==1,"combine filters");
        var book=window.Current;
        Click("Chinese");
        Check(window.Zh && window.Current==book && list.Items.Count==1 && item.IsSelected,"preserve state");
        first.IsSelected=true; Pump();
        Check(list.Items.Count==2,"clear source");
        Shot("zh");
        Click("English");
        Check(!window.Zh && list.Items.Count==2,"English");
        Click("FilterAll");
        list.SelectedIndex=12;
        list.ScrollIntoView(list.SelectedItem);
        Pump();
        Click("Chinese"); Check(list.SelectedIndex==12,"keep current row on language switch");
        Click("English"); Check(list.SelectedIndex==12,"restore same English row");
        Click("FilterAll");
        Size(720,500);
        Shot("compact",2);
        Check(Get<ScrollViewer>("DetailsScroll").ScrollableHeight==0,"compact details clipped");
        answer=input; Click("Save");
        Check(window.Error!=null && window.Error.Key=="nested","nested error in UI");
        answer=Path.Combine(root,"Copies"); Click("Save");
        Check(File.Exists(Path.Combine(window.Output,"report.txt")) && Directory.GetFiles(Path.Combine(window.Output,"notes"),"*.md",SearchOption.AllDirectories).Length==8,"export from window");
        Shot("saved",2);
        Put("Old pier.md","New note");
        Click("Save");
        Check(window.Error!=null && window.Error.Key=="changed","stale scan detected");
        Click("Rescan");
        Check(window.Current.Notes.Count==9 && window.Error==null,"rescan after editing");
        File.Delete(Path.Combine(input,"Old pier.md"));
        Click("Chinese"); window.Close();
        Start(pref);
        Check(window.Zh,"reopen");
        Size(720,500); Shot("small-start",2);
        answer=input; Click("Pick");
        Click("FilterMissing"); Check(Get<ListBox>("Results").Items.Count==3,"missing filter");
        Click("FilterReview"); Check(Get<ListBox>("Results").Items.Count==2,"review filter");
        Click("FilterReady"); Check(Get<ListBox>("Results").Items.Count==10,"ready filter");
        Shot("small-zh",2);
        answer=Path.Combine(root,"Copies"); Click("Save");
        Check(File.ReadAllText(Path.Combine(window.Output,"report.txt")).Contains("缺失"),"Chinese save");
        Click("English"); window.Close();
        Start(pref); Check(!window.Zh,"remember English"); window.Close();
        File.WriteAllText(pref,"unknown"); Start(pref); Check(!window.Zh,"invalid choice"); window.Close();
        Start(root); Click("Chinese"); Check(window.Zh && !window.Persisted,"no storage"); window.Close();
        Start(pref); Size(636,420);
        Shot("minimum",2);
        answer=Directory.CreateDirectory(Path.Combine(root,"No links")).FullName;
        File.WriteAllText(Path.Combine(answer,"Blank.md"),"plain");
        Click("Pick");
        Check(Get<ListBox>("Results").Items.Count==0 && Get<TextBlock>("NoRows").Text.Length>0,"empty result");
        answer=input; Click("Open");
        Check(window.Current.Rows.Count==17,"change folder");
        Shot("minimum-results",2);
        window.Close();
        app.Shutdown();
    }
}
