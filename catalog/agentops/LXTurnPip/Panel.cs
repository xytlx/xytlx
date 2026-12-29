using System;
using System.Globalization;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;
using System.Windows.Automation;
using System.Windows.Markup;
using System.Windows.Input;
using System.Windows.Threading;
using System.Threading.Tasks;

namespace LX {
    public sealed class Panel {
        public readonly Window Window;
        readonly Slider volume;
        readonly TextBox start, end, interval;
        readonly CheckBox mute, quiet;
        readonly Canvas wave, day;
        readonly DispatcherTimer timer = new DispatcherTimer();
        readonly string[] samples = { "Complete", "Repeat", "Unknown" };
        bool zh, loading, playing, languageError;
        int sample;
        string feedback, outcome, savedLanguage;

        T Part<T>(string name) where T : FrameworkElement { return (T)Window.FindName(name); }
        Button Btn(string name) { return Part<Button>(name); }
        TextBlock Label(string name) { return Part<TextBlock>(name); }
        string L(string en, string cn) { return zh ? cn : en; }
        static Brush Ink(string hex) {
            SolidColorBrush color = (SolidColorBrush)new BrushConverter().ConvertFromString(hex);
            color.Freeze(); return color;
        }

        public Panel() {
            using (Stream data = typeof(Panel).Assembly.GetManifestResourceStream("Panel.xaml"))
                Window=(Window)XamlReader.Load(data);
            volume=Part<Slider>("Volume"); start=Part<TextBox>("StartAt");
            end=Part<TextBox>("EndAt"); interval=Part<TextBox>("Interval");
            mute=Part<CheckBox>("Mute"); quiet=Part<CheckBox>("Quiet");
            wave=Part<Canvas>("Wave"); day=Part<Canvas>("Day");
            Part<TextBox>("Snippet").Text="notify = [\"C:/Tools/LXTurnPip.exe\", \"--notify\"]";
            Btn("En").Click += delegate { Language(false); };
            Btn("Zh").Click += delegate { Language(true); };
            Btn("Setup").Click += delegate { Guide(true); };
            Btn("Back").Click += delegate { Guide(false); };
            Btn("Save").Click += delegate { Save(); };
            Btn("Revert").Click += delegate { Load(); };
            Btn("Simulate").Click += delegate { Simulate(); };
            Btn("Preview").Click += delegate { Preview(); };
            foreach (string name in samples) Btn(name).Click += delegate {
                sample=Array.IndexOf(samples,name); outcome=null; Render();
            };
            Window.PreviewKeyDown += OnKey;
            volume.ValueChanged += Changed;
            foreach (TextBox box in new[]{start,end,interval}) {
                box.TextChanged += Changed;
                box.GotKeyboardFocus += delegate { box.SelectAll(); };
            }
            foreach (CheckBox box in new[]{mute,quiet}) { box.Checked+=Changed; box.Unchecked+=Changed; }
            wave.SizeChanged+=delegate { DrawWave(); };
            day.SizeChanged+=delegate { DrawDay(); };
            zh=Store.Chinese(); savedLanguage=zh?"zh-CN":"en";
            Load();
            Window.Activated += delegate {
                string actual=Store.Chinese()?"zh-CN":"en";
                if (!languageError && actual!=savedLanguage) { savedLanguage=actual; zh=actual=="zh-CN"; Render(); }
            };
            timer.Interval=TimeSpan.FromSeconds(10);
            timer.Tick+=delegate { Status(); };
            Window.Loaded+=delegate { timer.Start(); };
            Window.Closed+=delegate { timer.Stop(); };
        }
        void Guide(bool open) {
            Part<Border>("Guide").Visibility=open?Visibility.Visible:Visibility.Collapsed;
            Part<StackPanel>("Dashboard").Visibility=Part<StackPanel>("Actions").Visibility=
                open?Visibility.Collapsed:Visibility.Visible;
            Btn("Setup").IsEnabled=!open;
            Part<ScrollViewer>("Scroll").ScrollToHome();
            if (open) { TextBox s=Part<TextBox>("Snippet"); s.Focus(); s.SelectAll(); }
            else Btn("Setup").Focus();
        }
        void OnKey(object sender, KeyEventArgs e) {
            if (e.Key==Key.Escape && !Btn("Setup").IsEnabled) { Guide(false); e.Handled=true; }
            if (e.Key==Key.S && Keyboard.Modifiers==ModifierKeys.Control && Btn("Setup").IsEnabled) {
                Save(); e.Handled=true;
            }
        }
        void Changed(object sender, RoutedEventArgs args) {
            if (loading) return;
            feedback="edited"; outcome=null;
            Status(); Result(); Feedback(); DrawDay(); DrawWave();
        }
        void Load() {
            Options o;
            try { o=Options.Read(); feedback=Store.Read("settings")==null?"new":"saved"; }
            catch { o=new Options(); feedback="storage"; }
            loading=true;
            volume.Value=o.Level; start.Text=Options.Clock(o.Start); end.Text=Options.Clock(o.End);
            interval.Text=o.Seconds.ToString(CultureInfo.InvariantCulture);
            mute.IsChecked=o.Mute; quiet.IsChecked=o.Quiet;
            loading=false; outcome=null; Render();
        }
        void Save() {
            Options o;
            string error=Inputs(out o);
            if (error!=null) { feedback=error; FocusError(error); }
            else {
                try { Store.Write("settings",o.ToString()); feedback="saved"; }
                catch { feedback="storage"; }
            }
            Feedback();
        }
        void FocusError(string error) {
            TextBox box=error=="interval"?interval:Options.Minutes(start.Text)<0?start:end;
            box.Focus(); box.SelectAll();
        }
        string Inputs(out Options o) {
            o=new Options { Level=(int)volume.Value, Mute=mute.IsChecked==true, Quiet=quiet.IsChecked==true,
                Start=Options.Minutes(start.Text), End=Options.Minutes(end.Text) };
            if (o.Start<0 || o.End<0) return "time";
            if (o.Quiet && o.Start==o.End) return "same";
            if (!Int32.TryParse(interval.Text,NumberStyles.None,CultureInfo.InvariantCulture,out o.Seconds)
                || o.Seconds>300) return "interval";
            return null;
        }
        void Language(bool chinese) {
            zh=chinese;
            try {
                string code=zh?"zh-CN":"en";
                Store.Write("language",code);
                savedLanguage=code; languageError=false;
            } catch { languageError=true; }
            Render();
        }
        void Translate(DependencyObject root) {
            FrameworkElement element=root as FrameworkElement;
            if (element==null) return;
            string tag=element.Tag as string;
            if (tag!=null && tag.Contains("|")) {
                string s=tag.Split('|')[zh?1:0];
                TextBlock tb=element as TextBlock;
                if (tb!=null) tb.Text=s;
                else if (element is ContentControl) ((ContentControl)element).Content=s;
            }
            foreach (object obj in LogicalTreeHelper.GetChildren(root)) {
                if (obj is FrameworkElement) Translate((FrameworkElement)obj);
            }
        }
        void Highlight(Button b, bool selected) {
            b.Background=Ink(selected?"#284765":"#0B1626");
            b.Foreground=Ink(selected?"#F3FAFF":"#BACBE3");
            b.BorderBrush=Ink(selected?"#5679A0":"#0B1626");
            AutomationProperties.SetName(b,b.Content.ToString()+(selected?L(", selected","，已选择"):""));
        }
        void Render() {
            Window.Language=XmlLanguage.GetLanguage(zh?"zh-CN":"en");
            Window.Title="LXTurnPip  ·  "+L("Agent completion alerts","Agent 完成提醒器");
            Translate(Window.Content as DependencyObject);
            Highlight(Btn("En"),!zh); Highlight(Btn("Zh"),zh);
            for(int i=0;i<samples.Length;i++) Highlight(Btn(samples[i]), i==sample);
            AutomationProperties.SetName(start,L("Quiet hours start, HH:mm","安静时段开始，HH:mm"));
            AutomationProperties.SetName(end,L("Quiet hours end, HH:mm","安静时段结束，HH:mm"));
            AutomationProperties.SetName(interval,L("Repeat interval, 0 to 300 seconds","防重复间隔，0 到 300 秒"));
            AutomationProperties.SetName(quiet,L("Enable quiet hours","启用安静时段"));
            AutomationProperties.SetName(volume,L("Volume percent","音量百分比"));
            AutomationProperties.SetName(Part<TextBox>("Snippet"),L("Manual configuration example","手动配置示例"));
            AutomationProperties.SetLiveSetting(Label("Feedback"),AutomationLiveSetting.Polite);
            AutomationProperties.SetLiveSetting(Label("Outcome"),AutomationLiveSetting.Polite);
            Status(); Feedback(); Result(); DrawWave(); DrawDay();
        }
        void Status() {
            Options o;
            string error=Inputs(out o);
            string state=error==null ? o.Block(Options.Now) : "invalid";
            Label("State").Text=state=="ready"?L("Ready to play","可以播放"):
                state=="muted"?L("Muted","已静音"):state=="zero"?L("Volume at zero","音量为零"):
                state=="quiet"?L("Quiet hours active","安静时段生效中"):L("Check settings","请检查设置");
            Label("State").Foreground=Part<Ellipse>("Dot").Fill=Ink(state=="ready"?"#69EFCA":"#CBDBFA");
            Label("Percent").Text=o.Level.ToString(CultureInfo.InvariantCulture)+"%";
            quiet.Content=o.Quiet?L("On","开启"):L("Off","关闭");
            Label("DayText").Text=o.Start<0||o.End<0?L("Use 24-hour time, HH:mm.","请使用 24 小时制 HH:mm。"):
                !o.Quiet?L("Local time · Schedule off","本地时间 · 未启用安静时段"):
                o.Start==o.End?L("Choose different times.","请选择不同的时间。"):
                o.Start>o.End?L("Local time · Overnight","本地时间 · 跨夜至次日"):
                L("Local time · Same day","本地时间 · 当天结束");
            if (playing) Btn("Preview").Content=L("Playing…","播放中…");
        }
        void Feedback() {
            string s;
            switch(feedback) {
                case "new": s=L("Try the cue, then open Manual setup to connect your agent.","可以先试听，再打开“手动接入”连接 Agent。"); break;
                case "edited": s=L("Unsaved changes. Preview and simulation use these values.","有未保存的更改。试听和模拟使用当前设置。"); break;
                case "saved": s=L("Settings saved locally. New events use these values.","设置已保存在本机。后续事件使用这些设置。"); break;
                case "time": s=L("Use HH:mm from 00:00 to 23:59.","请输入 00:00 至 23:59 之间的时间，格式为 HH:mm。"); break;
                case "same": s=L("Choose different start and end times.","开始和结束时间不能相同。"); break;
                case "interval": s=L("Enter a whole number from 0 to 300 seconds.","请输入 0 到 300 之间的整数秒数。"); break;
                case "playing": s=L("Playing the cue…","正在播放提示音…"); break;
                default: s=Program.Message(feedback,zh); break;
            }
            if (languageError) s+=L(" Language is temporary. Check write access."," 语言偏好无法保存，请检查写入权限。");
            Label("Feedback").Text=s;
            Label("Feedback").Foreground=Ink(languageError||Array.IndexOf(new[]{"storage","no-device","interval","same","time"},feedback)>=0?
                "#C9D9FA":"#BBCDE0");
        }
        async void Preview() {
            if (playing) return;
            Options o;
            string error=Inputs(out o);
            if (error!=null) { feedback=error; FocusError(error); Feedback(); return; }
            feedback=o.Block(Options.Now);
            if (feedback!="ready") { Feedback(); return; }
            playing=true; feedback="playing"; Btn("Preview").IsEnabled=false; Status(); Feedback();
            string result=await Task.Run(()=>Sound.Play(o.Level));
            playing=false;
            Btn("Preview").IsEnabled=true;
            Btn("Preview").Content=L("Play cue","试听提示音");
            if (feedback=="playing") feedback=result;
            Feedback();
        }
        void Simulate() {
            Options o;
            string error=Inputs(out o);
            if (error!=null) { feedback=error; FocusError(error); Feedback(); return; }
            string key=Notice.Key("{\"type\":\""+Label("Example").Text+"\",\"thread-id\":\"demo\",\"turn-id\":\"1\"}");
            var seen=new System.Collections.Generic.HashSet<string>();
            Func<string,int,bool> reserve=(id,n)=>seen.Add(id);
            int minute=Options.Now;
            if (sample==1) o.Decide(key,minute,reserve);
            outcome=o.Decide(key,minute,reserve);
            if (outcome=="ready") outcome="would-play";
            Result();
        }
        void Result() {
            Label("Example").Text=sample==2?"agent-turn-started":"agent-turn-complete";
            string title, info;
            if (outcome==null) {
                title=L("Test without sound","静默测试");
                info=sample==1?L("Simulate the same turn twice in quick succession.","模拟同一轮任务连续两次完成。"):
                    L("Choose a sample and simulate it with the current settings.","选择示例，按当前设置模拟事件。");
            } else {
                title=outcome=="ignored"?L("Ignored event","已忽略未知事件"):
                    outcome=="duplicate"?L("Repeat blocked","已拦截重复提醒"):
                    outcome=="would-play"?L("Would play","符合播放条件"):L("Sound blocked","不会播放");
                info=outcome=="ignored"?L("Only agent-turn-complete can trigger the cue.","仅 agent-turn-complete 可以触发提醒。"):
                    outcome=="duplicate"?L("The same turn arrived inside the repeat interval.","同一轮任务在防重复间隔内再次到达。"):
                    outcome=="would-play"?L("The completion passed all filters.","完成事件符合所有播放条件。"):Program.Message(outcome,zh);
                info+=L(" No sound was played."," 本次模拟未播放声音。");
            }
            Label("Outcome").Text=title;
            Label("Outcome").Foreground=Ink(outcome==null?"#F1F5FF":outcome=="would-play"?"#69EFCA":"#C9D9FA");
            Label("Detail").Text=info;
        }

        static void Line(Canvas c, double x, double y, double x2, double y2, Brush color, double width) {
            c.Children.Add(new Line{X1=x,Y1=y,X2=x2,Y2=y2,Stroke=color,StrokeThickness=width});
        }
        void DrawWave() {
            double w=wave.ActualWidth;
            if (w<2) return;
            wave.Children.Clear();
            Brush grid=Ink("#1C3446"), minor=Ink("#162B3D");
            for(int i=0;i<=32;i++) Line(wave,i*w/32,3,i*w/32,95,i%4==0?grid:minor,1);
            for(int i=1;i<=5;i++) Line(wave,0,49+(i-3)*20,w,49+(i-3)*20,grid,1);
            Brush mint=Ink(mute.IsChecked==true?"#8194A9":"#64EBC2");
            Line(wave,0,49,w,49,mint,1);
            byte[] pcm=Sound.Wave((int)volume.Value);
            int bars=Math.Max(2,(int)(w/4)), samples=(pcm.Length-44)/2;
            for(int i=0;i<bars;i++) {
                int peak=0;
                for(int n=i*samples/bars;n<(i+1)*samples/bars;n++)
                    peak=Math.Max(peak,Math.Abs((int)BitConverter.ToInt16(pcm,44+n*2)));
                double amplitude=44*Math.Sqrt(peak/25000.0);
                double x=(i+.5)*w/bars;
                Line(wave,x,49-amplitude,x,49+amplitude,mint,2.15);
            }
        }
        void DrawDay() {
            double w=day.ActualWidth;
            if (w<2) return;
            day.Children.Clear();
            int a=Options.Minutes(start.Text), b=Options.Minutes(end.Text);
            Brush night=Ink(quiet.IsChecked==true?"#A6C1FF":"#647EAB");
            Brush baseColor=Ink("#344960");
            Line(day,0,7,w,7,baseColor,7);
            if (a>=0 && b>=0 && a!=b) {
                if (a>b) {
                    Line(day,0,7,w*b/1440,7,night,7);
                    Line(day,w*a/1440,7,w,7,night,7);
                } else Line(day,w*a/1440,7,w*b/1440,7,night,7);
            }
            for(int i=0;i<=24;i++) {
                double x=w*i/24.0;
                Line(day,x,3,x,11,Ink("#0D1B2C"),1);
                if (i%6==0) {
                    TextBlock t=new TextBlock {Text=i.ToString("00",CultureInfo.InvariantCulture),Width=22,
                        FontSize=13,FontFamily=new FontFamily("Consolas"),Foreground=Ink("#B5C8DD"),
                        TextAlignment=i==0?TextAlignment.Left:i==24?TextAlignment.Right:TextAlignment.Center};
                    Canvas.SetLeft(t,i==0?0:i==24?w-22:x-11); Canvas.SetTop(t,16); day.Children.Add(t);
                }
            }
        }
    }
}
