using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Automation;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;
using Box=System.Drawing.Rectangle;
using Shape=System.Windows.Shapes.Rectangle;
using Path=System.IO.Path;

namespace LX {
    public sealed partial class Editor {
        public readonly Window Window;
        public readonly Words Text;
        public int Current {get;private set;}
        public int First {get;private set;}
        public int Last {get;private set;}
        public double Speed {get;private set;}
        public int MaskCount {get {return masks.Count;}}
        readonly List<Box> masks=new List<Box>();
        readonly List<Button> rates=new List<Button>(),speeds=new List<Button>();
        int fps=10;
        Clip clip;
        bool dirty;
        string message="";
        object argument;
        CancellationTokenSource saving;
        readonly Canvas strip,overlay;
        readonly Image picture;
        readonly DispatcherTimer player=new DispatcherTimer(DispatcherPriority.Render);
        readonly Stopwatch elapsed=new Stopwatch();
        int[] delays;
        int deadline;
        bool Playing {get{return player.IsEnabled;}}
        T Ui<T>(string name) where T:FrameworkElement {return (T)Window.FindName(name);}
        Button Button(string name) {return Ui<Button>(name);}
        void Bind(string name,Action action) {Button(name).Click+=(s,e)=>action();}
        void Label(string name,string value){Ui<TextBlock>(name).Text=value;}
        void Show(string name,bool visible) {Ui<FrameworkElement>(name).Visibility=visible?Visibility.Visible:Visibility.Collapsed;}
        static SolidColorBrush Paint(string hex) {return (SolidColorBrush)new BrushConverter().ConvertFromString(hex);}
        static void Tip(FrameworkElement node,string label) {node.ToolTip=label;AutomationProperties.SetName(node,label);}

        public Editor(string preferences) {
            Text=new Words(preferences);
            Window=(Window)XamlReader.Parse(Words.Resource("Studio.xaml"));
            Window.Width=Math.Min(Window.Width,SystemParameters.WorkArea.Width-24);
            Window.Height=Math.Min(Window.Height,SystemParameters.WorkArea.Height-24);
            var icon=System.Drawing.Icon.ExtractAssociatedIcon(typeof(Editor).Assembly.Location);
            using(icon)Window.Icon=Ui<Image>("Logo").Source=Imaging.CreateBitmapSourceFromHIcon(icon.Handle,Int32Rect.Empty,BitmapSizeOptions.FromEmptyOptions());
            strip=Ui<Canvas>("Strip");overlay=Ui<Canvas>("Overlay");picture=Ui<Image>("Picture");
            Speed=1;
            foreach(var rate in new[]{5,10,15,20})
                AddChoice("Rates",rates,rate+" fps",()=>{fps=rate;Highlight();});
            foreach(var speed in new[]{.5,1,1.5,2})
                AddChoice("Speeds",speeds,speed.ToString("0.#",System.Globalization.CultureInfo.InvariantCulture)+"×",
                    ()=>{Speed=speed;Highlight();UpdateRange();});
            Bind("Language",()=>{
                bool saved=Text.Toggle();Translate();
                if(!saved)Notify("storage");
            });
            Bind("Help",()=>{Stop();MessageBox.Show(Window,Text["helpText"],Text["help"],MessageBoxButton.OK,MessageBoxImage.Information);});
            Bind("Dismiss",()=>Notify(""));
            Bind("Select",Select);Bind("NewClip",Select);
            Bind("Prev",()=>Seek(Current-1));Bind("Next",()=>Seek(Current+1));
            Bind("In",()=>Trim(true));Bind("Out",()=>Trim(false));
            Bind("Reset",()=>{First=0;Last=clip.Frames.Count-1;UpdateRange();Notify("");});
            Bind("Play",TogglePlay);
            Bind("Export",()=>{if(saving!=null)saving.Cancel();else Save();});
            SetupMask();
            player.Interval=TimeSpan.FromMilliseconds(12);
            player.Tick+=(s,e)=>{
                if(elapsed.ElapsedMilliseconds<deadline)return;
                do {
                    Current=Current==Last?First:Current+1;
                    deadline+=10*delays[Current-First];
                }while(elapsed.ElapsedMilliseconds>=deadline);
                Refresh();
            };
            strip.SizeChanged+=(s,e)=>Film();
            strip.MouseLeftButtonDown+=(s,e)=>{strip.Focus();strip.CaptureMouse();Scrub(e.GetPosition(strip).X);};
            strip.MouseMove+=(s,e)=>{if(strip.IsMouseCaptured)Scrub(e.GetPosition(strip).X);};
            strip.MouseLeftButtonUp+=(s,e)=>strip.ReleaseMouseCapture();
            Window.PreviewKeyDown+=Key;
            Window.Closing+=(s,e)=>{
                if(saving!=null){saving.Cancel();e.Cancel=true;return;}
                if(!Confirm()){e.Cancel=true;return;}
                Release();
            };
            Window.Loaded+=(s,e)=>Button("Select").Focus();
            Highlight();Translate();
        }

        void AddChoice(string name,List<Button> buttons,string title,Action action) {
            var b=new Button {Content=title,Margin=new Thickness(0,0,4,0),
                Padding=new Thickness(name=="Rates"?13:2,4,name=="Rates"?13:2,4)};
            b.Click+=(s,e)=>action();
            buttons.Add(b);Ui<Panel>(name).Children.Add(b);
        }
        void Highlight() {
            int rateIndex=Array.IndexOf(new[]{5,10,15,20},fps);
            int speedIndex=Array.IndexOf(new[]{.5,1,1.5,2},Speed);
            foreach(var list in new[]{rates,speeds})foreach(var b in list) {
                bool active=list.IndexOf(b)==(list==rates?rateIndex:speedIndex);
                b.Background=Paint(active?"#21445A":"#21334D");
                b.Foreground=Paint(active?"#77F5DB":"#D6E3F8");
                b.BorderBrush=active?Paint("#50CBB6"):Brushes.Transparent;
                AutomationProperties.SetName(b,Text[list==rates?"fps":"speed"]+" "+b.Content);
            }
        }
        void Localize(DependencyObject parent) {
            foreach(var item in LogicalTreeHelper.GetChildren(parent)) {
                var el=item as FrameworkElement;
                if(el==null)continue;
                if(el.Tag is string) {
                    var value=Text[(string)el.Tag];
                    if(el is TextBlock)((TextBlock)el).Text=value;
                    if(el is Button)((Button)el).Content=value;
                } else Localize(el);
            }
        }
        void Translate() {
            Window.Language=XmlLanguage.GetLanguage(Text.Chinese?"zh-CN":"en");
            Localize(Window);
            Button("Language").Content=Text.Chinese?"简体中文  /  English":"English  /  简体中文";
            Tip(Button("Prev"),Text["prev"]+"  ←");Tip(Button("Next"),Text["next"]+"  →");
            Tip(Button("In"),Text["start"]+"  I");Tip(Button("Out"),Text["end"]+"  O");
            Tip(picture,Text["view"]);AutomationProperties.SetName(strip,Text["strip"]);
            if(saving!=null)Button("Export").Content=Text["cancel"];
            Button("Mask").Content=Text[masking?"masking":"mask"];
            PlayMark();Highlight();Info();Notify(message,argument);
        }
        void Notify(string key,object arg=null) {
            message=key;argument=arg;
            Show("Notice",key.Length>0);
            Label("Message",key.Length==0?"":string.Format(Text[key],arg));
        }
        bool Confirm() {
            Stop();
            return !dirty || MessageBox.Show(Window,Text["forget"],"LXFrameDipper",MessageBoxButton.YesNo,
                MessageBoxImage.Question,MessageBoxResult.No)==MessageBoxResult.Yes;
        }
        void Release() {
            Stop();SetMaskMode(false);masks.Clear();
            picture.Source=null;strip.Children.Clear();thumbs.Clear();
            if(clip!=null)clip.Clear();
            clip=null;dirty=false;
        }
        void Select() {
            if(!Confirm())return;
            Window.Hide();
            Picker.Begin(Text,r=>{
                if(r.IsEmpty){Restore("");return;}
                var recording=new Clip(r.Width,r.Height,fps);
                var bar=new Recorder(r,recording,Text,()=>Capture.ScreenPixels(r),reason=>{
                    if(recording.Frames.Count>0)Open(recording);
                    Restore(reason=="discard"?"":reason);
                });
                if(!bar.Begin())Restore("space");
            });
        }
        void Restore(string reason) {
            Window.Show();Window.Activate();Notify(reason);
        }
        public void Open(Clip recording) {
            Release();clip=recording;dirty=true;
            Current=First=0;Last=clip.Frames.Count-1;Speed=1;
            Show("Welcome",false);Show("Work",true);
            Show("NewClip",true);Show("Export",true);
            Label("Dimensions",clip.Width+" × "+clip.Height+" px");
            Highlight();UpdateRange();Film();Notify("");
        }
        void UpdateRange() {
            Stop();dirty=true;CancelDraft();
            delays=clip.Delays(First,Last,Speed);
            Highlight();Refresh();
        }
        void Trim(bool start) {
            if(start?Current>Last:Current<First){Notify("rangeError");return;}
            if(start)First=Current;else Last=Current;
            UpdateRange();Notify("");
        }
        void Seek(int index) {
            Stop();CancelDraft();
            Current=Math.Min(clip.Frames.Count-1,Math.Max(index,0));Refresh();
        }
        void Scrub(double x){Seek((int)(clip.Frames.Count*x/Math.Max(1,strip.ActualWidth)));}
        static string Time(int centis) {
            return TimeSpan.FromMilliseconds(centis*10).ToString(@"mm\:ss\.ff");
        }
        void Info() {
            if(clip==null)return;
            Label("Summary",string.Format(Text["frames"],Last-First+1)+"   ·   "+Time(delays.Sum()));
            Label("Position",string.Format(Text["frame"],Current+1,clip.Frames.Count));
            Label("Delay",clip.Frames[Current].Ms+" ms");
            Label("MaskCount",masks.Count.ToString());
            Label("RangeInfo",(First+1).ToString("D3")+"   —   "+(Last+1).ToString("D3"));
            Label("Time",Time(clip.Frames.Take(Current).Sum(f=>f.Ms)/10)+"  /  "+Time(clip.Frames.Sum(f=>f.Ms)/10));
            Button("Undo").IsEnabled=masks.Count>0;
        }
        void PlayMark() {
            Ui<System.Windows.Shapes.Path>("PlayIcon").Data=System.Windows.Media.Geometry.Parse(Playing?
                "M0 0H5V16H0Z M9 0H14V16H9Z":"M0 0L14 9L0 18Z");
            Tip(Button("Play"),Text[Playing?"pause":"play"]+"  Space");
        }
        void Stop(){if(Playing){player.Stop();PlayMark();}}
        void TogglePlay() {
            if(Playing){Stop();return;}
            CancelDraft();
            if(Current<First || Current>=Last)Current=First;
            Refresh();deadline=delays[Current-First]*10;elapsed.Restart();player.Start();PlayMark();
        }
        void Refresh() {
            var raw=clip.Frames[Current];
            var pixels=masks.Count==0?raw.Pixels:raw.Covered(clip.Width,masks.ToArray());
            picture.Source=BitmapSource.Create(clip.Width,clip.Height,96,96,PixelFormats.Bgr32,null,pixels,4*clip.Width);
            Info();MarkTimeline();
            Button("Prev").IsEnabled=Current>0;Button("Next").IsEnabled=Current<clip.Frames.Count-1;
        }
        void Save() { if(masking){Notify("draw");return;}
            Stop();CancelDraft();
            var dialog=new SaveFileDialog {Filter="GIF (*.gif)|*.gif",DefaultExt=".gif",AddExtension=true,
                OverwritePrompt=true,FileName="Clip-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".gif",Title=Text["save"]};
            if(dialog.ShowDialog(Window)==true)Write(dialog.FileName);
        }
        public async void Write(string file) {
            if(saving!=null || masking)return;
            if(!string.Equals(Path.GetExtension(file),".gif",StringComparison.OrdinalIgnoreCase)){Notify("extension");return;}
            Stop();CancelDraft();
            saving=new CancellationTokenSource();
            Ui<Grid>("Work").IsEnabled=Button("NewClip").IsEnabled=false;
            Button("Export").Content=Text["cancel"];
            Notify("working",0);
            var cancel=saving;var covered=masks.ToArray();
            try {
                await Task.Run(()=>Gif.Save(file,clip,First,Last,Speed,covered,cancel.Token,
                    n=>Window.Dispatcher.BeginInvoke(new Action(()=>{
                        if(saving==cancel)Notify("working",100*n/(Last-First+1));
                    }))));
                dirty=false;Notify("done",Path.GetFileName(file));
            } catch(OperationCanceledException){Notify("cancelled");}
            catch(Exception){Notify("failed");}
            finally {
                saving.Dispose();saving=null;
                Ui<Grid>("Work").IsEnabled=Button("NewClip").IsEnabled=true;
                Button("Export").Content=Text["export"];
            }
        }
        void Key(object sender,KeyEventArgs e) {
            if(e.Key==System.Windows.Input.Key.F1){Button("Help").RaiseEvent(new RoutedEventArgs(System.Windows.Controls.Button.ClickEvent));e.Handled=true;return;}
            if(saving!=null){if(e.Key==System.Windows.Input.Key.Escape)saving.Cancel();return;}
            if(clip==null)return;
            var key=e.Key;
            if(masking && MaskKey(key)){e.Handled=true;return;}
            bool ctrl=(Keyboard.Modifiers&ModifierKeys.Control)!=0;
            switch(key) {
                case System.Windows.Input.Key.Space:TogglePlay();break;
                case System.Windows.Input.Key.Escape:Stop();break;
                case System.Windows.Input.Key.Left:Seek(Current-1);break;
                case System.Windows.Input.Key.Right:Seek(Current+1);break;
                case System.Windows.Input.Key.Home:Seek(First);break;
                case System.Windows.Input.Key.End:Seek(Last);break;
                case System.Windows.Input.Key.I:Trim(true);break;
                case System.Windows.Input.Key.O:Trim(false);break;
                case System.Windows.Input.Key.S:if(ctrl)Save();else return;break;
                case System.Windows.Input.Key.Z:if(ctrl)UndoMask();else return;break;
                default:return;
            }
            e.Handled=true;
        }
    }
}
