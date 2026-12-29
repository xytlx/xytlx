using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using System.Windows.Media.Imaging;
using System.Threading;
using Kalmia;

partial class Check {
    static void Wait(Func<bool> done) {
        var start=DateTime.UtcNow;
        do {
            Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(()=>{}));
            Thread.Sleep(12);
            if ((DateTime.UtcNow-start).TotalSeconds>45) throw new Exception("Desktop timed out");
        } while(!done());
    }
    static T Find<T>(string name) where T:FrameworkElement {
        return (T)desk.View.FindName(name);
    }
    static Desktop desk;
    static void Click(string name) {
        var b=Find<Button>(name);
        if(!b.IsEnabled)throw new Exception("Disabled "+name);
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
    }
    static void Snap(string name) {
        var w=desk.View;
        Wait(()=>desk.Ready);
        w.UpdateLayout();
        var root=(FrameworkElement)w.Content;
        var b=new RenderTargetBitmap((int)root.ActualWidth,(int)root.ActualHeight,96,96,System.Windows.Media.PixelFormats.Pbgra32);
        b.Render(root);
        var png=new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(b));
        using(var s=File.Create(Path.Combine(dir,name+".png")))png.Save(s);
    }
    static void Show(string pref) {
        desk=new Desktop(pref);
        var w=desk.View; w.ShowActivated=false;w.ShowInTaskbar=false;
        w.WindowStartupLocation=WindowStartupLocation.Manual;
        w.Left=-8000;w.Top=-8000;
        w.Width=1376;w.Height=896;w.Show();w.UpdateLayout();
        Assert(w.IsLoaded && w.IsVisible,"native WPF window");
    }
    static void TestDesktop(){
        new Application {ShutdownMode=ShutdownMode.OnExplicitShutdown};
        SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext());
        string pref=Path.Combine(dir,"ui.pref");
        Show(pref);
        Assert(!desk.Zh,"first launch English");
        Snap("empty");
        desk.Start(folder,null);
        Assert(Find<Border>("Busy").IsVisible && Find<Button>("Cancel").IsEnabled,"progress and cancel available");
        Click("Language");Click("Language");
        Snap("en");
        Assert(desk.Selected==0 && desk.CacheCount>0 && desk.CacheCount<75,"lazy first viewport");
        var buttons=Find<System.Windows.Controls.Primitives.UniformGrid>("Months").Children.Cast<Button>().ToArray();
        Assert(buttons[0].ToolTip.ToString().StartsWith("Jan") && buttons[11].ToolTip.ToString().StartsWith("Dec"),"English month labels Jan through Dec");
        Assert(((Grid)desk.View.Content).Background!=null,"opaque workspace in window capture");
        Assert(buttons[1].ToolTip.ToString().Contains("8 photos"),"February density");
        buttons[2].RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Assert(desk.Selected==8,"March jump");
        var sheet=Find<ScrollViewer>("Sheet");
        sheet.RaiseEvent(new System.Windows.Input.KeyEventArgs(System.Windows.Input.Keyboard.PrimaryDevice,PresentationSource.FromVisual(sheet),0,System.Windows.Input.Key.Right){RoutedEvent=System.Windows.Input.Keyboard.PreviewKeyDownEvent});
        Assert(desk.Selected==9,"right arrow routed through contact sheet");
        desk.Select(12);
        Click("Split");Click("Undo");
        Assert(Find<TextBlock>("State").Text=="Originals unchanged","undo to baseline clears dirty state");
        Find<TextBox>("Minutes").Text="0";Click("Regroup");
        Assert(Find<TextBlock>("Status").Text.Contains("525600") && desk.Book.Gap==60,"invalid interval keeps groups");
        Find<TextBox>("Minutes").Text="60";
        Find<TextBox>("TitleBox").Text="Lighthouse walk";
        Click("Rename");
        desk.Select(13);
        Click("Split");
        Assert(desk.Book.Groups.Contains(13),"split via desktop");
        desk.Select(8);
        Find<ScrollViewer>("Sheet").ScrollToVerticalOffset(380);
        Wait(()=>desk.Ready);
        desk.Select(9); Snap("action"); desk.Select(13);
        Click("Merge"); Click("Undo");
        Assert(desk.Book.Groups.Contains(13),"desktop merge and undo");
        Find<TextBox>("TitleBox").Text="海边";
        Click("Language");
        Assert(desk.Zh && desk.Selected==13 && Find<TextBox>("TitleBox").Text=="海边","live language change preserves draft");
        Click("Rename");
        desk.Select(980); Wait(()=>desk.Ready);
        Assert(desk.CacheCount<=96 && desk.Selected==980,"far scroll and bounded cache");
        Assert(Find<Canvas>("Page").Children.OfType<DockPanel>().Any(h=>h.Children.OfType<TextBlock>().Any(t=>t.Text.Contains("2025"))),"year visible at distant event");
        Find<ComboBox>("Year").SelectedItem=2024;
        Assert(desk.Selected==0,"year jump to first photo");
        desk.Select(34);
        Find<TextBox>("TitleBox").Text="山湾晨光";Click("Rename");
        Snap("zh");
        Click("Language");
        Assert(!desk.Zh && desk.Book.Name(13)=="海边","language round trip");
        Click("Language");
        Click("Undated");
        Assert(desk.Selected==1024,"undated jump");
        Snap("undated");
        desk.Start(folder,null); Click("Cancel"); Wait(()=>desk.Ready);
        Assert(desk.Book.Name(13)=="海边","cancel retains current events");
        desk.View.Width=1010;desk.View.Height=688;Snap("narrow");
        string project=Path.Combine(dir,"ui.kalmia");
        desk.Book.Save(project);
        desk.Start(folder,project);Wait(()=>desk.Ready);
        Assert(desk.Book.Name(13)=="海边" && desk.Book.Groups.Contains(13),"project reopened in native window");
        desk.View.Close();
        Show(pref);Assert(desk.Zh,"preference across windows");
        desk.Start(Path.Combine(dir,"missing"),null);Snap("error");
        var more=Directory.CreateDirectory(Path.Combine(dir,"other")).FullName;
        desk.Start(more,null);Wait(()=>desk.Ready);
        Assert(Find<TextBlock>("Status").Text.Contains("JPEG"),"empty folder recovery");
        File.Copy(Path.Combine(folder,"unknown.jpg"),Path.Combine(more,new string('x',120)+".jpg"));
        desk.Start(more,null);Wait(()=>desk.Ready);
        Assert(!Find<ComboBox>("Year").IsEnabled && desk.Book.Groups.Count==0 && desk.Selected==0,"undated-only long filename");
        Snap("only");
        var top=Find<Canvas>("Page").TranslatePoint(new Point(0,0),Find<ScrollViewer>("Sheet"));
        Assert(top.Y<10,"single event aligned at top");
        desk.View.Close();
        Show(folder);Click("Language");Assert(desk.Zh,"in-memory fallback when store fails");desk.View.Close();
    }
}
