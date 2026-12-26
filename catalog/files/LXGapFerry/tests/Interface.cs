using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Ferry;

partial class Checks
{
    static Desk desk;
    static int width, height;
    static T Find<T>(string key) where T : FrameworkElement { return (T)desk.View.FindName(key); }
    static void Click(string key)
    {
        var b = Find<Button>(key);
        if (!b.IsEnabled || b.Visibility != Visibility.Visible || String.IsNullOrEmpty(AutomationProperties.GetName(b)))
            throw new Exception("Inactive or unnamed " + key);
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        var end = DateTime.UtcNow.AddSeconds(20);
        do {
            var frame = new DispatcherFrame();
            Dispatcher.CurrentDispatcher.BeginInvoke(DispatcherPriority.Background, new Action(() => frame.Continue=false));
            Dispatcher.PushFrame(frame);
            if (DateTime.UtcNow > end) throw new TimeoutException(key);
            if (desk.Busy) Thread.Sleep(3);
        } while (desk.Busy);
        Layout();
    }

    static double Luma(Color c)
    {
        return new []{ c.R,c.G,c.B }.Select((v,i) => {
            double n=v/255.0;
            return (n<=.04045 ? n/12.92 : Math.Pow((n+.055)/1.055,2.4)) * new[]{.2126,.7152,.0722}[i];
        }).Sum();
    }
    static double Contrast(SolidColorBrush ink,Color panel)
    {
        double a=Luma(ink.Color), b=Luma(panel);
        return (Math.Max(a,b)+.05)/(Math.Min(a,b)+.05);
    }
    static void Layout()
    {
        desk.View.Measure(new Size(width,height));
        desk.View.Arrange(new Rect(0,0,width,height));
        desk.View.UpdateLayout();
        if (desk.View.ActualWidth > width || desk.View.ActualHeight > height) throw new Exception("Overflow");
        foreach (var key in new [] { "Source", "Target", "Primary", "Export", "En", "Zh", "Back" }) {
            var b = Find<Button>(key);
            if (b.Visibility != Visibility.Visible) continue;
            Point p = b.TranslatePoint(new Point(0,0),desk.View);
            if (p.X < 0 || p.Y < 0 || p.X+b.ActualWidth > width+1 || p.Y+b.ActualHeight > height+1)
                throw new Exception("Clipped " + key);
        }
    }
    static void Shot(string save,string name)
    {
        Layout();
        if (save == null) return;
        var bitmap = new RenderTargetBitmap(width,height,96,96,PixelFormats.Pbgra32);
        bitmap.Render(desk.View);
        var png = new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(bitmap));
        using (var file = File.Open(Path.Combine(save,name+".png"),FileMode.CreateNew)) png.Save(file);
    }

    static void Interface(string save)
    {
        string pref = null;
        Thread.CurrentThread.CurrentUICulture = new System.Globalization.CultureInfo("zh-CN");
        var app = new Application();
        // Offscreen tests have no Application.Run message loop.
        SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext(Dispatcher.CurrentDispatcher));
        foreach (int w in new [] {1000,720,684}) {
            width = w;
            height = w==1000 ? 712 : w==720 ? 500 : 405;
            string prefix = w==1000 ? "" : w + "-";
            string a = Folder(prefix + "Field notes"), b = Folder(prefix + "Travel archive");
            Folder(prefix + @"Field notes\Coast");
            string report = root + "\\" + prefix + "report.json";
            File.WriteAllText(a + @"\Coast\Tide chart.txt","Check the tide before boarding.");
            File.WriteAllBytes(a + @"\Coast\Soundings.bin",new byte[24576]);
            File.WriteAllText(a + @"\Diary.txt","April");
            File.WriteAllText(b + @"\Diary.txt","March");
            File.WriteAllText(a + @"\Packing list.txt","Sunscreen");
            File.WriteAllText(b + @"\Packing list.txt","Sunscreen");
            File.WriteAllBytes(a + @"\Route.csv",new byte[1280]);
            File.WriteAllText(b + @"\旧记录.txt","记录");
            pref = null;
            bool bad = true;
            desk = new Desk(() => pref, lang => pref=lang, isSource => isSource || bad ? a : b, () => report);
            Layout();
            Check(!desk.Zh && !Find<Button>("Primary").IsEnabled && pref == null, prefix+"English first under Chinese UI");
            Shot(save,prefix+"en");
            Check(Contrast((SolidColorBrush)Find<Button>("Primary").Foreground, Color.FromRgb(233,239,240))>=4.5,
                prefix+"disabled preview contrast");
            Click("Source"); Click("Target"); Click("Primary");
            Check(desk.Plan == null && desk.Message == "nested",prefix+"same-root recovery");
            bad = false;
            Click("Target"); Click("Primary");
            Check(desk.Plan != null && desk.Plan.Missing == 3 && !File.Exists(b + @"\Route.csv"),prefix+"preview result");
            Shot(save,prefix+"action");
            if (w == 1000) {
                var rows = Find<ListBox>("Files");
                var last = rows.ItemContainerGenerator.ContainerFromIndex(rows.Items.Count-1) as FrameworkElement;
                Check(last != null && last.TranslatePoint(new Point(0,last.ActualHeight),rows).Y <= rows.ActualHeight, "all sample rows visible");
            }
            Check(Contrast((SolidColorBrush)Find<Button>("Primary").Foreground, Color.FromRgb(0,105,88))>=4.5,
                prefix+"active preview contrast");
            Click("Diff");
            var list = Find<ListBox>("Files");
            list.SelectedIndex = 0;
            Click("Zh");
            Check(desk.Zh && pref == "zh-CN" && list.Items.Count == 1 && list.SelectedIndex == 0 &&
                desk.Plan.Rows.Any(r => r.Path == "旧记录.txt"), prefix+"state and filter retained");
            Click("All"); Click("Primary");
            Check(desk.Confirming && !File.Exists(b + @"\Route.csv"),prefix+"explicit review");
            Check(Find<TextBlock>("ReviewFrom").Text.Contains(a) && Find<TextBlock>("ReviewTo").Text.Contains(b),
                prefix+"full paths on confirmation");
            Click("Back");
            Check(!desk.Confirming && !File.Exists(b + @"\Route.csv"),prefix+"cancel review");
            Click("Primary"); Click("Primary");
            Check(desk.Plan.Copied == 3 && File.ReadAllText(b + @"\Diary.txt") == "March",prefix+"confirmed copy");
            Shot(save,prefix+"zh");
            Click("Export");
            Check(File.ReadAllText(report).Contains("已复制"),prefix+"GUI export");
            Click("Export");
            Check(desk.Message == "exportError",prefix+"save error");
            var next = new Desk(() => pref, lang => pref=lang, null,null);
            Check(next.Zh,prefix+"reopen");
            Click("En");
            Check(!desk.Zh && pref == "en" && desk.Plan.Copied == 3,prefix+"switch back");
        }
        string edgeSource = Folder("limitA"), edgeTarget = Folder("limitCX");
        string badLog = Path.Combine(root,Leaf(260,".json",root));
        desk = new Desk(() => "en", null, source => source ? edgeSource : edgeTarget, () => badLog);
        Layout();
        Click("Source"); Click("Target"); Click("Primary");
        Check(desk.Plan == null && Find<TextBlock>("Status").Text.Contains("259") &&
            Find<TextBlock>("Status").Text.Contains("Shorten"),"English path limit and recovery");
        Click("Zh");
        Check(Find<TextBlock>("Status").Text.Contains("259") && Find<TextBlock>("Status").Text.Contains("缩短"),
            "Chinese path limit and recovery");
        edgeTarget = Folder("limitB");
        Click("Target"); Click("Primary");
        Check(desk.Plan != null && desk.Plan.Missing == 0,"shorter root recovers");
        Click("Export");
        Check(Find<TextBlock>("Status").Text.Contains("259") && Find<TextBlock>("Status").Text.Contains("缩短"),
            "Chinese export length guidance");
        Click("En");
        Check(Find<TextBlock>("Status").Text.Contains("259") && Find<TextBlock>("Status").Text.Contains("Shorten"),
            "English export length guidance");
        desk = new Desk(() => "de", null,null,null);
        Check(!desk.Zh,"invalid language");
        desk = new Desk(() => { throw new IOException(); }, x => { throw new IOException(); },null,null);
        Layout();
        Click("Zh"); Check(desk.Zh,"language without storage");
        app.Shutdown();
    }
}
