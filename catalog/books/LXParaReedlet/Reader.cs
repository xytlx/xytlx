using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;

[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyFileVersion("0.1.1.0")]
[assembly: AssemblyTitle("LXParaReedlet")]
[assembly: AssemblyProduct("LXParaReedlet")]
[assembly: AssemblyCopyright("Copyright 2026 xytlx")]
[assembly: TargetFramework(".NETFramework,Version=v4.8")]

namespace Reedlet
{
    public static class Program
    {
        [DllImport("dwmapi.dll")]
        static extern int DwmSetWindowAttribute(IntPtr window, int attr, ref int value, int length);

        [STAThread]
        public static void Main()
        {
            var app = new Application();
            string location = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string preference = String.IsNullOrEmpty(location) ? "" : Path.Combine(location, "LXParaReedlet", "language.txt");
            using (var reader = new Reader(preference, false, false))
            {
                var window = new Window {
                    Title = "LXParaReedlet", Content = reader.Root, Background = reader.Root.Background,
                    Width = Math.Min(1100, SystemParameters.WorkArea.Width),
                    Height = Math.Min(760, SystemParameters.WorkArea.Height),
                    MinWidth = 670, MinHeight = 430,
                    WindowStartupLocation = WindowStartupLocation.CenterScreen
                };
                window.SourceInitialized += delegate {
                    int dark = 1;
                    DwmSetWindowAttribute(new WindowInteropHelper(window).Handle, 20, ref dark, sizeof(int));
                };
                window.Loaded += delegate { reader.FocusEditor(); };
                app.Run(window);
            }
        }
    }

    public sealed class Row
    {
        public string Number { get; set; }
        public string Value { get; set; }
        public override string ToString() { return Number + "  " + Value; }
    }

    public sealed class Reader : IDisposable
    {
        public Grid Root { get; private set; }
        public string Language { get; private set; }
        public string State { get; private set; }
        public Reading Document { get; private set; }
        public int Size { get; private set; }
        public int Rate { get; private set; }

        readonly TextBox input;
        readonly ListBox rows;
        readonly ComboBox choices;
        readonly string preference;
        readonly Speech speech;
        readonly DispatcherTimer timer;
        bool reading, inGuide, preparing, voiceChosen, compact, unavailable;
        string notice = "";
        int Index { get { return rows.SelectedIndex; } }
        bool CanSpeak { get { return choices.SelectedItem is Voice; } }
        bool Busy { get { return State == "playing" || State == "paused"; } }

        T Get<T>(string name) where T : FrameworkElement { return (T)Root.FindName(name); }
        Button Btn(string name) { return Get<Button>(name); }
        void Text(string name, string value) { Get<TextBlock>(name).Text = value; }
        string L(string en, string zh) { return Language == "zh-CN" ? zh : en; }
        static Visibility Visible(bool value) { return value ? Visibility.Visible : Visibility.Collapsed; }
        void Show(string name, bool value) { Get<FrameworkElement>(name).Visibility = Visible(value); }
        void On(string name, Action action) { Btn(name).Click += delegate { action(); }; }
        void Tip(string name, string label)
        {
            var part = Get<FrameworkElement>(name);
            part.ToolTip = label;
            AutomationProperties.SetName(part, label);
        }
        void Caption(string name, string label)
        {
            Text(name + "Label", label);
            Tip(name, label);
        }

        public Reader(string preferenceFile, bool memoryOnly, bool hideVoices)
        {
            preference = preferenceFile;
            Language = Preferences.Read(preference);
            State = "ready";
            Size = 24;
            var assembly = typeof(Reader).Assembly;
            using (var xaml = assembly.GetManifestResourceStream("Reader.xaml"))
                Root = (Grid)XamlReader.Load(xaml);
            using (var icon = assembly.GetManifestResourceStream("app.ico"))
                Get<Image>("Logo").Source = new IconBitmapDecoder(icon,
                    BitmapCreateOptions.PreservePixelFormat, BitmapCacheOption.OnLoad).Frames.Last();
            input = Get<TextBox>("Input");
            rows = Get<ListBox>("Rows");
            choices = Get<ComboBox>("Voices");
            speech = new Speech(memoryOnly);
            choices.ItemsSource = hideVoices ? new List<Voice>() : Speech.Installed();
            if (choices.Items.Count > 0) choices.SelectedIndex = 0;
            timer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(90) };
            timer.Tick += delegate { Tick(); };
            On("English", delegate { Switch("en"); });
            On("Chinese", delegate { Switch("zh-CN"); });
            On("Help", delegate { Guide(!inGuide); });
            On("Back", delegate { Guide(false); });
            On("Sample", delegate { if (input.Text.Length==0) { input.Text = Example(); FocusEditor(); } });
            On("Open", Open);
            On("Edit", Edit);
            On("Save", Save);
            On("Next", delegate { Move(1); });
            On("Previous", delegate { Move(-1); });
            On("Play", Play);
            On("Stop", Stop);
            On("Replay", Start);
            On("Faster", delegate { ChangeRate(1); });
            On("Slower", delegate { ChangeRate(-1); });
            On("Larger", delegate { ChangeSize(2); });
            On("Smaller", delegate { ChangeSize(-2); });
            input.TextChanged += delegate { notice = ""; RefreshEditor(); };
            input.IsKeyboardFocusedChanged += delegate {
                Get<Border>("Paper").BorderBrush = input.IsKeyboardFocused ?
                    (Brush)Root.Resources["Gold"] : new SolidColorBrush(Color.FromRgb(86,100,130));
            };
            Get<CheckBox>("Skip").Unchecked += delegate { notice = ""; RefreshEditor(); };
            rows.SelectionChanged += delegate {
                if (preparing || Index < 0) return;
                notice = "";
                if (State == "playing") Start(); else Stop();
                Follow();
            };
            choices.SelectionChanged += delegate {
                if (preparing) return;
                voiceChosen = true;
                if (State == "playing") Start(); else Stop();
            };
            Root.PreviewKeyDown += HandleKey;
            Root.SizeChanged += delegate { Layout(); };
            Get<Grid>("Rail").SizeChanged += delegate { UpdateProgress(); };
            Get<Border>("Paper").SizeChanged += delegate { RefreshEditor(); };
            ChangeSize(0);
            Translate();
        }

        public void FocusEditor() { input.Focus(); }
        void Switch(string language)
        {
            Language = language;
            unavailable = !Preferences.Save(preference, language);
            Translate();
        }

        void Translate()
        {
            Root.Language = XmlLanguage.GetLanguage(Language == "en" ? "en-US" : "zh-CN");
            foreach (string key in new[] { "English", "Chinese" })
            {
                bool selected = (key == "English") == (Language == "en");
                Btn(key).Background = selected ? new SolidColorBrush(Color.FromRgb(55,62,78)) : Brushes.Transparent;
                Btn(key).Foreground = (Brush)Root.Resources[selected ? "Gold" : "Soft"];
                Tip(key, Btn(key).Content + (selected ? L(" (selected)", "（当前）") : ""));
            }
            Caption("Help", L("Help","帮助"));
            Caption("Back", L("Back","返回"));
            Caption("Sample", L("Try a sample","试用示例"));
            Caption("Open", L("Open reader","进入阅读"));
            Caption("Edit", L("Edit text","编辑原文"));
            Caption("Save", L("Save text","保存文本"));
            Text("Title", L("Your text","原文"));
            Text("Prompt", L("Paste a passage here","在此粘贴长文"));
            Text("PromptDetail", L("Press Ctrl+V or type plain text or Markdown. Leave a blank line between paragraphs.",
                "按 Ctrl+V 粘贴，或直接输入文本或 Markdown。段落之间请留一行空行。"));
            Get<CheckBox>("Skip").Content = L("Skip code blocks","跳过代码块");
            Get<CheckBox>("Lines").Content = L("Split at each line","每行独立成段");
            Tip("Input", L("Source text or Markdown. Paste with Ctrl+V.","原文或 Markdown。按 Ctrl+V 粘贴。"));
            Tip("Rows", L("Paragraphs. Use the arrow keys to move.","阅读段落。用方向键切换。"));
            Tip("Skip", L("Skip fenced code and lines indented by four spaces or a tab.","跳过围栏代码和以四个空格或制表符缩进的行。"));
            Tip("Lines", L("Treat each nonblank line as a paragraph.","每个非空行作为一段。"));
            Tip("Previous", L("Previous paragraph (Alt+Left)","上一段 (Alt+←)"));
            Tip("Next", L("Next paragraph (Alt+Right)","下一段 (Alt+→)"));
            Tip("Replay", L("Replay paragraph (Ctrl+R)","重听本段 (Ctrl+R)"));
            Tip("Stop", L("Stop (Esc)","停止 (Esc)"));
            Tip("Larger", L("Larger text (Ctrl +)","放大文字 (Ctrl +)"));
            Tip("Smaller", L("Smaller text (Ctrl −)","缩小文字 (Ctrl −)"));
            Tip("Faster", L("Faster speech","加快语速"));
            Tip("Slower", L("Slower speech","减慢语速"));
            Tip("Voices", L("Installed Windows voice. Select one for the passage language.","本机 Windows 语音，请选择与原文语言匹配的声音。"));
            Tip("Save", L("Save the reading text without skipped blocks (Ctrl+S)","保存阅读文本，不含已跳过的代码块 (Ctrl+S)"));
            Text("Speed",L("Speed","语速"));
            Text("GuideTitle", L("Read at your own pace","按自己的节奏阅读"));
            Text("Instructions", L(
                "Paste text with Ctrl+V or try the sample. Open the reader with Ctrl+Enter. Playback starts only when you choose Play. Edit text takes you back to the original.\n\nBlank lines separate paragraphs. Use Split at each line for short notes. Code fences use three or more backticks or tildes. A missing closing fence skips everything after it. Four spaces or a tab also mark code. Long paragraphs split into shorter passages.\n\nSelect a voice that matches the text. Only compatible local Windows desktop voices appear. If none are available, you can still read, zoom and move between paragraphs. Speed uses Windows steps. Changing speed or voice while listening restarts this paragraph.\n\nSelect a paragraph or press Alt+Left / Right. Use Ctrl+Enter to play or pause, Ctrl+R to replay, Esc to stop and Ctrl with plus or minus to resize. Stop keeps your place. Save text (Ctrl+S) writes the reading list as UTF-8 without audio. Closing the app discards the text. Only your language choice is remembered.",
                "按 Ctrl+V 粘贴原文，也可以试用示例。按 Ctrl+Enter 进入阅读，再按一次开始朗读。点“编辑原文”可返回修改。\n\n段落之间留空行。短笔记可开启“每行独立成段”。代码围栏由至少三个反引号或波浪号组成。缺少结束围栏时会跳过后续全部内容。以四个空格或制表符缩进的行也会视为代码。过长的段落会自动分段。\n\n请选择与原文语言相符的声音。这里只列出兼容的 Windows 本地桌面语音。没有可用语音时，仍可放大阅读和切换段落。语速按 Windows 档位调整。朗读中切换语速或声音将从本段开头重读。\n\n点击段落或按 Alt+← / → 切换。Ctrl+Enter 播放或暂停，Ctrl+R 重听，Esc 停止并保留位置，Ctrl 加上加号或减号调整字号。按 Ctrl+S 保存 UTF-8 阅读文本，不含音频。关闭程序后清除原文，只记住界面语言。"));
            RefreshEditor();
            RefreshPlayer();
        }

        string Example()
        {
            return L(
                "# Where the river turns\n\nThe last ferry has left a pale line on the water. From the bank I can still hear a bicycle bell on the far side.\n\nThree reeds lean into the current. When the wind drops, each one comes upright in its own time.\n\n~~~\nfield_note = 7\n~~~\n\nI fold the map along the river and take the smaller path home.\n\nBy dusk the stones on the path are warm, even in the shade.",
                "# 河湾暮色\n\n末班渡船已经靠岸。河面上还留着一道浅浅的白痕，对岸传来一声清脆的车铃。\n\n三根芦苇顺着水流弯下腰。风停下来，它们一根接一根地慢慢直起身子。\n\n~~~\nfield_note = 7\n~~~\n\n我顺着河道的弧线折起地图，沿一条窄路往家走。\n\n天快黑了，树荫下的石板还留着白天的暖意。");
        }

        void Layout()
        {
            compact = Root.ActualWidth < 830 || Root.ActualHeight < 555;
            int edge = compact ? 18 : 36, gap = compact ? 8 : 14;
            Get<DockPanel>("Header").Margin = new Thickness(edge, gap, edge, gap);
            Get<Grid>("Editor").Margin = new Thickness(edge, gap, edge, gap+5);
            Get<DockPanel>("ReaderBar").Margin = new Thickness(edge-6, gap-3, edge-6, gap-3);
            Get<DockPanel>("Actions").Margin = new Thickness(0, gap+3, 0, 0);
            Get<StackPanel>("Deck").Margin = new Thickness(edge, gap, edge, gap+3);
            Get<StackPanel>("Placeholder").Margin = new Thickness(compact ? 22 : 34,compact ? 16 : 36,24,0);
            Get<TextBlock>("Prompt").FontSize = compact ? 27 : 36;
            Get<TextBlock>("PromptDetail").FontSize = compact ? 15 : 17;
            choices.Width = compact ? 148 : 185;
            rows.Margin = new Thickness(edge-7,0,edge-15,8);
            Show("Speed", !compact);
            RefreshEditor();
            Follow();
        }

        void RefreshEditor()
        {
            bool empty = input.Text.Length == 0;
            Show("Placeholder", empty);
            double height = Get<Border>("Paper").ActualHeight;
            var art = Get<FrameworkElement>("Illustration");
            var inside = Get<Grid>("Inside");
            inside.Clip = new RectangleGeometry(new Rect(0,0,inside.ActualWidth,inside.ActualHeight),13,13);
            art.MaxHeight = Math.Min(inside.ActualWidth*0.228, Math.Max(0,height - (compact ? 100 : 165)));
            Show("Illustration", empty && art.MaxHeight >= 74);
            Show("Sample", empty);
            Btn("Open").IsEnabled = !String.IsNullOrWhiteSpace(input.Text);
            string count = input.Text.Length.ToString("N0", CultureInfo.InvariantCulture);
            Text("Length", empty ? "" : L(count + " characters",count+" 个字符"));
            string hint = notice == "empty" ? L("No paragraphs left. Turn off Skip code blocks or add some prose.",
                "没有可读段落。请关闭“跳过代码块”或补充正文。") :
                !CanSpeak ? L("No compatible local voice. Open the reader to zoom and follow along manually.",
                    "没有兼容的本机语音。仍可进入阅读，放大文字并手动切换段落。") : "";
            if (unavailable) hint = (hint + "  " + L("Language changed for this session only.","语言选择仅本次有效。")).Trim();
            Show("Hint",hint.Length > 0);
            Text("Hint",hint);
        }

        void Guide(bool open)
        {
            inGuide = open;
            if (open && State == "playing") Play();
            Show("Editor",!open && !reading);
            Show("ReaderPage",!open && reading);
            Show("Guide",open);
            if (open) Btn("Back").Focus();
            else if (reading) { rows.Focus(); Follow(); }
            else FocusEditor();
        }

        void Open()
        {
            Document = Reading.Parse(input.Text,Get<CheckBox>("Skip").IsChecked==true,Get<CheckBox>("Lines").IsChecked==true);
            if (Document.Rows.Count==0) { notice="empty"; RefreshEditor(); return; }
            preparing = true;
            if (!voiceChosen)
            {
                bool chinese = Document.Rows.Take(4).Any(s=>s.Any(c=>c>='\u4e00' && c<='\u9fff'));
                var candidate = choices.Items.Cast<Voice>().FirstOrDefault(v=>v.Locale.StartsWith(chinese ? "zh" : "en"));
                if (candidate!=null) choices.SelectedItem = candidate;
            }
            rows.ItemsSource = Document.Rows.Select((s,i)=>new Row {
                Number=(i+1).ToString("D2",CultureInfo.InvariantCulture), Value=s
            }).ToList();
            rows.SelectedIndex = 0;
            preparing = false;
            reading = true;
            notice = "";
            Guide(false);
            RefreshPlayer();
        }

        void Edit()
        {
            Stop();
            reading = false;
            Guide(false);
            RefreshEditor();
        }

        void Save()
        {
            try {
                var dialog = new SaveFileDialog {
                    Title = L("Save reading text","保存阅读文本"),
                    Filter = L("Text document (*.txt)|*.txt","文本文档 (*.txt)|*.txt"),
                    FileName = "Reading.txt", DefaultExt = ".txt", AddExtension = true,
                    OverwritePrompt = true
                };
                if (dialog.ShowDialog(Window.GetWindow(Root)) != true) return;
                Document.Export(dialog.FileName);
                notice = "saved";
            } catch (Exception) { notice = "saveError"; }
            RefreshPlayer();
        }

        void RefreshPlayer()
        {
            bool audio = CanSpeak;
            int total = Document == null ? 0 : Document.Rows.Count;
            string progress = (Index+1) + " / " + total;
            Text("Progress", L("Paragraph " + progress, "段落 " + progress));
            string message;
            if (!audio) message = L("No local voice. Use the arrows to read manually.","无可用本机语音，请用箭头逐段阅读。");
            else if (State=="error") message = L("Speech failed. Try another voice or read manually.","朗读失败。请更换声音或手动阅读。");
            else if (State=="finished") message = L("Finished","已读完");
            else if (State=="playing") message = L("Reading aloud","正在朗读");
            else if (State=="paused") message = L("Paused","已暂停");
            else message = L("Ready","就绪");
            if (Document != null && Document.Skipped>0)
                message += L("  ·  " + Document.Skipped + (Document.Skipped==1?" code block skipped":" code blocks skipped"),
                    "  ·  已跳过 " + Document.Skipped + " 个代码块");
            if (unavailable) message += L("  ·  Language not saved","  ·  语言选择仅本次有效");
            if (notice=="saved") message = L("Reading text saved","已保存阅读文本");
            if (notice=="saveError") message = L("Could not save. Try another folder.","保存失败，请换一个文件夹。");
            Text("Status",message);
            Caption("Play", State=="playing" ? L("Pause","暂停") : State=="paused" ? L("Resume","继续") :
                State=="finished" ? L("Restart","从头朗读") : L("Play","朗读"));
            Get<System.Windows.Shapes.Path>("PlayIcon").Data = Geometry.Parse(State=="playing" ?
                "M6 4H9V20H6Z M15 4H18V20H15Z" : "M6 3L20 12L6 21Z");
            Btn("Play").IsEnabled = Btn("Replay").IsEnabled = audio;
            Btn("Stop").IsEnabled = Busy;
            Btn("Previous").IsEnabled = Index > 0;
            Btn("Next").IsEnabled = Index + 1 < total;
            Btn("Slower").IsEnabled = Rate > -6;
            Btn("Faster").IsEnabled = Rate < 6;
            Text("RateValue",Rate.ToString("+0;-0;0", CultureInfo.InvariantCulture));
            Show("RatePanel",audio);
            Show("Voices",audio);
            UpdateProgress();
        }

        void UpdateProgress()
        {
            if (Index >= 0 && Document!=null && Document.Rows.Count>0)
                Get<Border>("Elapsed").Width = Get<Grid>("Rail").ActualWidth * (Index+1) / Document.Rows.Count;
        }

        void Follow()
        {
            if (Index < 0 || !reading) return;
            rows.ScrollIntoView(rows.SelectedItem);
            rows.UpdateLayout();
            var item = rows.ItemContainerGenerator.ContainerFromIndex(Index) as ListBoxItem;
            if (item!=null && item.ActualHeight > rows.ActualHeight)
                item.BringIntoView(new Rect(0,0,1,1));
        }

        void Move(int delta)
        {
            int next = Index + delta;
            if (next>=0 && next<rows.Items.Count) rows.SelectedIndex = next;
        }

        void ChangeSize(int delta)
        {
            Size = Math.Max(16,Math.Min(40,Size+delta));
            rows.FontSize = Size;
            rows.Tag = Math.Round(Size*1.55);
            Text("Zoom",Size.ToString());
            Btn("Larger").IsEnabled = Size<40;
            Btn("Smaller").IsEnabled = Size>16;
            Follow();
        }

        void ChangeRate(int delta)
        {
            Rate = Math.Max(-6,Math.Min(6,Rate+delta));
            if (State=="playing") Start(); else Stop();
        }

        void Failure()
        {
            timer.Stop();
            speech.Stop();
            State = "error";
            RefreshPlayer();
        }

        void Start()
        {
            if (!CanSpeak || Index<0) return;
            notice = "";
            try {
                speech.Start((Voice)choices.SelectedItem, Document.Rows[Index], Rate);
                State = "playing";
                timer.Start();
                RefreshPlayer();
                Follow();
            } catch (Exception) { Failure(); }
        }

        void Play()
        {
            if (!CanSpeak) return;
            notice = "";
            try {
                if (State=="paused")
                {
                    speech.Resume();
                    State="playing";
                    timer.Start();
                }
                else if (State=="playing")
                {
                    speech.Pause();
                    timer.Stop();
                    State="paused";
                }
                else
                {
                    if (State=="finished") rows.SelectedIndex=0;
                    Start();
                    return;
                }
                RefreshPlayer();
            } catch (Exception) { Failure(); }
        }

        void Stop()
        {
            timer.Stop();
            speech.Stop();
            State="ready";
            notice="";
            RefreshPlayer();
        }

        public void Tick()
        {
            if (State!="playing") return;
            try {
                if (!speech.Done) return;
                if (Index+1<rows.Items.Count) Move(1);
                else
                {
                    timer.Stop();
                    speech.Stop();
                    State="finished";
                    RefreshPlayer();
                }
            } catch (Exception) { Failure(); }
        }

        void HandleKey(object sender, KeyEventArgs e)
        {
            var key = e.Key==Key.System ? e.SystemKey : e.Key;
            var mod = Keyboard.Modifiers;
            if (choices.IsDropDownOpen) return;
            if (key == Key.Escape && inGuide) Guide(false);
            else if (inGuide) return;
            else if (key==Key.F1) Guide(true);
            else if (key==Key.Enter && mod==ModifierKeys.Control)
            {
                if (reading) Play();
                else if (Btn("Open").IsEnabled) Open();
            }
            else if (!reading) return;
            else if (mod==ModifierKeys.Alt && key==Key.Left) Move(-1);
            else if (mod==ModifierKeys.Alt && key==Key.Right) Move(1);
            else if (key==Key.Escape) Stop();
            else if (mod==ModifierKeys.Control && key==Key.R) Start();
            else if (mod==ModifierKeys.Control && key==Key.S) Save();
            else if ((mod & ModifierKeys.Control)!=0 && (key==Key.OemPlus || key==Key.Add)) ChangeSize(2);
            else if ((mod & ModifierKeys.Control)!=0 && (key==Key.OemMinus || key==Key.Subtract)) ChangeSize(-2);
            else return;
            e.Handled=true;
        }

        public void Dispose() { timer.Stop(); speech.Dispose(); }
    }
}
