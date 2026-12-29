using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Globalization;
using Reedlet;

class Check
{
    static string home = AppDomain.CurrentDomain.BaseDirectory;
    static int count;
    static void Expect(bool ok, string why)
    {
        if (!ok) throw new Exception(why);
        count++;
    }

    static void Core()
    {
        string raw = "# Morning\r\nA narrow\npath.\n\n````cs\nsecret\n```\nmore\n````\n" +
            "  ~~~\nother\n  ~~~~ \n\n    hidden\n\tline\n\n- Green\n- 蓝\n\nLast.";
        var doc = Reading.Parse(raw, true);
        Expect(doc.Rows.SequenceEqual(new[] {"Morning","A narrow path.","Green","蓝","Last."}), "markdown passages");
        Expect(doc.Skipped == 3, "skip block count");
        var all = Reading.Parse(raw, false);
        Expect(all.Skipped == 0 && all.Text.Contains("secret") && all.Text.Contains("hidden"), "include code");
        Expect(Reading.Parse("~~~\n> ~~~\nstill code\n~~~\nVisible",true).Text=="Visible", "quoted markers inside a fence");
        Expect(Reading.Parse("> ~~~\n> hidden\n> ~~~\nVisible",true).Text=="Visible", "quoted fence");
        Expect(Reading.Parse("**Red** [kite](https://example.invalid)",true).Text=="Red kite","read link label only");
        Expect(Reading.Parse("~~~\nprivate",true).Rows.Count == 0, "unterminated code");
        Expect(Reading.Parse(" \t\r\n",true).Rows.Count == 0, "blank");
        Expect(Reading.Parse("East\r\rWest",true).Rows.Count == 2,"CR separators");
        Expect(Reading.Parse("3 < 4 & 5 > 1\n\nC# costs $5.",true).Rows[0] == "3 < 4 & 5 > 1", "literal text");
        string wall = String.Concat(Enumerable.Repeat("看🌙",60000));
        var parts = Reading.Parse(wall,true).Rows;
        Expect(parts.Max(s=>s.Length) <= 600 && String.Concat(parts) == wall &&
            parts.All(s=>!Char.IsLowSurrogate(s[0])), "long passages without broken surrogate pairs");
        string file = Path.Combine(home, "reading.txt");
        doc.Export(file);
        Expect(File.ReadAllText(file, new UTF8Encoding(false,true)) ==
            "Morning\r\n\r\nA narrow path.\r\n\r\nGreen\r\n\r\n蓝\r\n\r\nLast.", "text export");
        Expect(Preferences.Read(file) == "en", "invalid preference");
        Expect(Preferences.Save(file,"zh-CN") && Preferences.Read(file) == "zh-CN", "remember choice");
        Expect(!Preferences.Save(home,"zh-CN") && Preferences.Read(home)=="en", "unavailable storage");
        Console.WriteLine("PASS parsing, recovery, long text, UTF-8 export and language storage");
    }

    static void Voice()
    {
        var voices = Speech.Installed();
        Expect(voices.All(v=>v.Key.StartsWith("TTS_MS_") && v.Name.Contains("Microsoft")), "local token filter");
        if (voices.Count == 0)
        {
            Console.WriteLine("SKIP memory synthesis: no compatible Windows desktop voice");
            return;
        }
        foreach (var item in voices)
        {
            using (var speech = new Speech(true))
            {
                string sample = item.Locale.StartsWith("zh") ? "月光照亮石桥。" : "Wind lifts the reed.";
                speech.Start(item, String.Concat(Enumerable.Repeat(sample + " ",12)), 0);
                speech.Pause();
                Thread.Sleep(100);
                Expect(!speech.Done && speech.Paused, "paused before completion");
                speech.Resume();
                var clock = Stopwatch.StartNew();
                while (!speech.Done && clock.ElapsedMilliseconds < 15000) Thread.Sleep(10);
                Expect(!speech.Paused && speech.Done && speech.Bytes > 5000, "memory PCM after resume");
                Console.WriteLine("PASS " + item.Locale + " pause / resume, " + speech.Bytes + " bytes in memory");
                speech.Start(item, sample, 2);
                speech.Stop();
                Expect(!speech.Paused && speech.Done,"immediate stop");
            }
        }
    }

    static T Part<T>(Reader reader, string name) where T : FrameworkElement
    {
        T part = reader.Root.FindName(name) as T;
        Expect(part != null, name + " missing");
        return part;
    }

    static void Click(Reader reader, string name)
    {
        var b = Part<Button>(reader, name);
        Expect(b.IsEnabled && b.Visibility == Visibility.Visible, name + " unavailable");
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
    }

    static void Layout(Reader ui, int width, int height)
    {
        var grid = ui.Root;
        grid.Measure(new Size(width, height));
        grid.Arrange(new Rect(0, 0, width, height));
        grid.UpdateLayout();
        Expect(grid.DesiredSize.Width <= width && grid.DesiredSize.Height <= height, "layout bounds " + grid.DesiredSize + " vs " + width + " x " + height);
    }

    static void Picture(Reader ui, string path, int width, int height, int scale)
    {
        Layout(ui,width,height);
        var bitmap = new RenderTargetBitmap(width * scale,height * scale,96 * scale,96 * scale,PixelFormats.Pbgra32);
        bitmap.Render(ui.Root);
        if (path == null) return;
        var file = new PngBitmapEncoder();
        file.Frames.Add(BitmapFrame.Create(bitmap));
        using (var output = File.Create(path)) file.Save(output);
    }

    static T Child<T>(DependencyObject parent) where T : DependencyObject
    {
        for (int i=0; i<VisualTreeHelper.GetChildrenCount(parent); i++)
        {
            var node = VisualTreeHelper.GetChild(parent,i);
            var match = node as T ?? Child<T>(node);
            if (match!=null) return match;
        }
        return null;
    }

    static void Bounds(Reader ui, params string[] names)
    {
        foreach (var name in names)
        {
            var e = Part<FrameworkElement>(ui,name);
            if (e.Visibility==Visibility.Collapsed) continue;
            Point origin = e.TranslatePoint(new Point(0,0),ui.Root);
            Expect(origin.X>=0 && origin.Y>=0 && e.ActualWidth>=30 && e.ActualHeight>=28 &&
                origin.X+e.ActualWidth<=ui.Root.ActualWidth+1 && origin.Y+e.ActualHeight<=ui.Root.ActualHeight+1,
                "control bounds: " + name);
        }
    }

    static void Gui(string folder)
    {
        Func<string,string> shot = name=>folder==null ? null : Path.Combine(folder,name+".png");
        string pref = Path.Combine(home, "language");
        using (var ui = new Reader(pref,true,false))
        {
            Expect(ui.Root != null && ui.Language == "en" && !File.Exists(pref), "English first run");
            var input = Part<TextBox>(ui,"Input");
            Expect(input.Text.Length == 0, "blank editor");
            Picture(ui,shot("en"),1080,704,1);
            Expect(!Part<Button>(ui,"Open").IsEnabled, "empty submit guarded");
            Click(ui,"Help");
            Expect(Part<Grid>(ui,"Guide").Visibility == Visibility.Visible, "guide");
            Click(ui,"Back");
            Click(ui,"Sample");
            string example = input.Text;
            Expect(example.Length > 100, "real sample");
            Click(ui,"Open");
            var list = Part<ListBox>(ui,"Rows");
            Expect(list.Items.Count >= 4 && list.SelectedIndex == 0 && ui.Document.Skipped == 1,"reader start");
            Click(ui,"Next");
            Click(ui,"Larger");
            Click(ui,"Faster");
            Expect(ui.Size == 26 && ui.Rate == 1 && list.SelectedIndex == 1,"read controls");
            if (Speech.Installed().Count > 0)
            {
                Click(ui,"Play");
                Click(ui,"Play");
                Expect(ui.State == "paused","pause button");
            }
            Picture(ui,shot("action"),1080,704,1);
            Picture(ui,shot("zoom-en"),720,500,2);
            Bounds(ui,"Edit","Save","Smaller","Larger","Play","Previous","Next","Stop","Replay","Voices");
            if (Speech.Installed().Count>0) Bounds(ui,"Faster","Slower");
            var saved = Path.Combine(home,"converted.txt");
            ui.Document.Export(saved);
            Expect(File.ReadAllText(saved)==ui.Document.Text && !ui.Document.Text.Contains("field_note"),"GUI reading export");
            Expect(!String.IsNullOrWhiteSpace(System.Windows.Automation.AutomationProperties.GetName(Part<Button>(ui,"Play"))),"button name");
            Click(ui,"Chinese");
            Expect(ui.Language == "zh-CN" && input.Text == example && list.SelectedIndex == 1 &&
                ui.Size == 26 && ui.Rate == 1, "switch preserves source and progress");
            Picture(ui,shot("zoom-switch"),720,500,2);
            if (Speech.Installed().Count>0) Expect(ui.State == "paused", "pause survives language switch");
            if (ui.State == "paused")
            {
                Click(ui,"Play");
                Expect(ui.State=="playing","resume button");
                Click(ui,"Replay");
                Expect(ui.State=="playing" && list.SelectedIndex == 1, "replay current");
                Click(ui,"Stop");
                Expect(ui.State=="ready","stop button");
            }
            Click(ui,"Edit");
            Expect(input.Text == example, "edit original");
            input.Text = "";
            Click(ui,"Sample");
            Click(ui,"Open");
            Click(ui,"Next");
            Click(ui,"Next");
            Picture(ui,shot("zh"),1080,704,1);
            Picture(ui,shot("zoom-zh"),720,500,2);
            Bounds(ui,"Edit","Save","Smaller","Larger","Play","Previous","Next","Stop","Replay","Voices");
            Click(ui,"Edit");
            input.Text = "~~~\nhidden\n~~~";
            Click(ui,"Open");
            Expect(Part<Grid>(ui,"Editor").Visibility==Visibility.Visible &&
                Part<TextBlock>(ui,"Hint").Text.Length>0, "all code recovery");
            Part<CheckBox>(ui,"Skip").IsChecked = false;
            Click(ui,"Open");
            Expect(ui.Document.Text == "hidden","show code");
            Click(ui,"Edit");
            input.Text = "Rain fell.\nWind rose.";
            Part<CheckBox>(ui,"Lines").IsChecked = true;
            Click(ui,"Open");
            Expect(ui.Document.Rows.Count==2,"single line mode");
            if (Speech.Installed().Count > 0)
            {
                Click(ui,"Play");
                var clock = Stopwatch.StartNew();
                while (ui.State=="playing" && clock.ElapsedMilliseconds < 8000) { Thread.Sleep(20); ui.Tick(); }
                Expect(ui.State=="finished" && list.SelectedIndex==1, "advance and finish");
                Click(ui,"Play");
                Expect(ui.State=="playing" && list.SelectedIndex==0, "restart");
                Click(ui,"English");
                Expect(ui.State=="playing" && input.Text.StartsWith("Rain"),"language while playing");
                var choice=Part<ComboBox>(ui,"Voices");
                if (choice.Items.Count>1) choice.SelectedIndex=(choice.SelectedIndex+1)%choice.Items.Count;
                Expect(ui.State=="playing" && list.SelectedIndex==0, "switch voice");
                Click(ui,"Play");
                Click(ui,"Stop");
                Expect(ui.State=="ready" && list.SelectedIndex==0,"stop while paused");
                Click(ui,"Chinese");
            }
        }
        using (var ui = new Reader(pref,true,true))
        {
            Expect(ui.Language=="zh-CN", "restart in Simplified Chinese");
            Click(ui,"English");
            Expect(Preferences.Read(pref)=="en","explicit English");
            Picture(ui,shot("compact"),690,446,2);
            Bounds(ui,"Input","Sample","Skip","Lines","Open","Chinese","English","Help");
            var art = Part<Viewbox>(ui,"Illustration");
            Expect(art.ActualWidth>=Part<Border>(ui,"Paper").ActualWidth-4,"full width editor art");
            Click(ui,"Sample");
            Click(ui,"Open");
            for (int i=0;i<8;i++) Click(ui,"Larger");
            Click(ui,"Next");
            Expect(ui.Size==40 && !Part<Button>(ui,"Play").IsEnabled &&
                Part<ListBox>(ui,"Rows").SelectedIndex==1, "manual mode");
            Picture(ui,shot("manual"),690,446,2);
            Bounds(ui,"Edit","Save","Larger","Previous","Next");
            var scroller=Child<ScrollViewer>(Part<ListBox>(ui,"Rows"));
            Expect(scroller != null && scroller.ScrollableHeight>0, "large type scroll");
            scroller.ScrollToEnd();
            Layout(ui,690,446);
            Expect(scroller.VerticalOffset>0,"can reach last line");
            Click(ui,"Next"); Click(ui,"Previous");
            Click(ui,"Chinese");
            Picture(ui,shot("small-zh"),690,446,2);
            Click(ui,"Previous");
            Click(ui,"Smaller");
            Layout(ui,690,446);
            Click(ui,"Edit");
        }
        File.WriteAllText(pref, "invalid");
        using (var ui = new Reader(pref,true,true))
        {
            Expect(ui.Language=="en","invalid stored language falls back to English");
            string longText = String.Concat(Enumerable.Repeat("静静的溪水。 A little stream.\n\n",2000));
            Part<TextBox>(ui,"Input").Text = longText;
            Click(ui,"Open");
            Layout(ui,720,500);
            var list=Part<ListBox>(ui,"Rows");
            list.SelectedIndex=1999;
            Layout(ui,720,500);
            Expect(list.Items.Count==2000 && list.ItemContainerGenerator.ContainerFromIndex(1999)!=null,"long document jump");
        }
        using (var ui = new Reader(home,true,true))
        {
            Click(ui,"Chinese");
            Expect(ui.Language=="zh-CN", "in-session language without storage");
            Click(ui,"Sample");
            Click(ui,"Open");
            Picture(ui,null,720,500,2);
            Expect(Part<TextBlock>(ui,"Status").Text.Contains("语音"), "manual fallback remains visible even if preferences fail");
        }
        Console.WriteLine("PASS offscreen WPF, bilingual controls, persistence, manual fallback and 2x compact layout");
    }

    [STAThread]
    static int Main(string[] args)
    {
        try {
            Thread.CurrentThread.CurrentUICulture = new CultureInfo("zh-CN");
            Core();
            Voice();
            Gui(args.Length==0 ? null : args[0]);
            Console.WriteLine("PASS " + count + " checks");
            return 0;
        } catch (Exception error) {
            Console.Error.WriteLine(error);
            return 1;
        }
    }
}
