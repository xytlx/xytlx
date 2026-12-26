using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using Microsoft.Win32;
using Path = System.IO.Path;
using Shape = System.Windows.Shapes.Path;

[assembly: AssemblyTitle("LXTypeLoupe")]
[assembly: AssemblyProduct("LXTypeLoupe")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyInformationalVersion("0.1.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]
[assembly: AssemblyCopyright("Copyright 2026 xytlx")]

namespace Loupe
{
    sealed class Region
    {
        public Int32Rect Box;
        public List<Line> Lines;
        public int Active;
        public bool Manual;
    }

    public sealed class Studio : Window
    {
        readonly Dictionary<string,string[]> words=new Dictionary<string,string[]>();
        readonly List<Region> regions=new List<Region>();
        readonly List<TextBox> edits=new List<TextBox>();
        readonly List<Button> numbers=new List<Button>();
        readonly Grid root;
        readonly Action<string> copy;
        readonly string preference;
        readonly Func<bool> confirm;
        readonly Canvas stage;
        readonly ScrollViewer view;
        BitmapSource image;
        int current;
        string exe,stamp;
        bool fit=true,dragging,closing;
        Point anchor;
        Int32Rect beforeDrag;
        CancellationTokenSource pending;
        public bool Chinese {get; private set;}
        public string Message {get; private set;}
        public double Scale {get; private set;}
        public Int32Rect Area {get; private set;}
        public bool Busy { get { return pending!=null; } }
        Region Item { get { return regions.Count==0?null:regions[current]; } }
        bool Compact { get { return root.ActualWidth>0 && root.ActualWidth<910; } }
        bool Short { get { return root.ActualHeight>0 && root.ActualHeight<540; } }
        string Mode { get { return new[]{"chi_sim+eng","eng","chi_sim"}[Get<ComboBox>("Mode").SelectedIndex]; } }

        [STAThread]
        public static void Main()
        {
            var app=new Application();
            app.Run(new Studio(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"LXTypeLoupe.lang"),
                               text=>Clipboard.SetText(text)));
        }

        static Stream Resource(string name) { return typeof(Studio).Assembly.GetManifestResourceStream(name); }
        public T Get<T>(string name) where T:class { return (T)root.FindName(name); }
        public TextBox Editor(int index) { return edits[index]; }
        static Brush Ink(string code) { return (Brush)new BrushConverter().ConvertFromString(code); }
        string T(string id,params object[] args) { return string.Format(words[id][Chinese?2:1],args); }
        static void NameOf(DependencyObject item,string title) { AutomationProperties.SetName(item,title); }
        void ShowPart(string id,bool yes) { Get<UIElement>(id).Visibility=yes?Visibility.Visible:Visibility.Collapsed; }
        void Label(string id,string value) { Get<TextBlock>(id).Text=value; }
        void Click(string id,Action fn) { Get<Button>(id).Click+=delegate {fn();}; }

        public Studio(string preferencePath,Action<string> copyAction,Func<bool> confirmLeave=null)
        {
            Title="LXTypeLoupe";
            WindowStartupLocation=WindowStartupLocation.CenterScreen;
            MinWidth=660;MinHeight=390;
            Width=Math.Min(1130,SystemParameters.WorkArea.Width);
            Height=Math.Min(720,SystemParameters.WorkArea.Height);
            confirm=confirmLeave;preference=preferencePath;copy=copyAction;
            try { Chinese=new FileInfo(preference).Length<=12 && File.ReadAllText(preference)=="zh-CN"; } catch {}
            using(var reader=new StreamReader(Resource("locales"),Encoding.UTF8)) {
                string line;
                while((line=reader.ReadLine())!=null) {
                    if(line.Length==0) continue;
                    var pair=line.Replace("\\n","\n").Split('|');
                    words.Add(pair[0],pair);
                }
            }
            using(var file=Resource("studio")) root=(Grid)XamlReader.Load(file);
            Content=root;
            using(var data=Resource("mark")) {
                var icon=new IconBitmapDecoder(data,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad);
                Icon=icon.Frames.Last();
                Get<Image>("Logo").Source=Icon;
            }
            stage=Get<Canvas>("Stage");view=Get<ScrollViewer>("View");
            var mode=Get<ComboBox>("Mode");
            for(int i=0;i<3;i++) mode.Items.Add(new ComboBoxItem());
            mode.SelectedIndex=0;
            Message="start";
            Click("OpenFile",PickImage);Click("Choose",PickImage);
            Click("AddManual",NewManual);Click("Setup",PickEngine);Click("GuideSetup",PickEngine);
            Click("English",()=>LanguageChoice(false));Click("Chinese",()=>LanguageChoice(true));
            Click("Help",()=>MessageBox.Show(this,T("tips"),T("Help"),MessageBoxButton.OK,MessageBoxImage.Information));
            Click("More",()=>Zoom(1.25));Click("Less",()=>Zoom(0.8));
            Click("Fit",()=>{fit=true;LayoutImage();});
            Click("Whole",()=>SelectArea(Full()));
            Click("Prev",()=>Switch(current-1));Click("Next",()=>Switch(current+1));
            Click("Read",()=>{if(Busy) pending.Cancel();else Recognize();});
            Click("NextMark",NextMark);
            for(int n=0;n<3;n++) {
                int k=n;
                Click("Alt"+k,()=>ReplaceMark(k));
            }
            Click("Copy",CopyText);Click("SaveTxt",PickSave);
            var all=Get<CheckBox>("AllText");
            all.Checked+=delegate {Controls();};all.Unchecked+=delegate {Controls();};
            stage.MouseLeftButtonDown+=BeginDrag;
            stage.MouseMove+=ContinueDrag;
            stage.MouseLeftButtonUp+=EndDrag;
            stage.LostMouseCapture+=delegate {if(dragging){dragging=false;Area=beforeDrag;Paint();}};
            stage.KeyDown+=MoveFrame;
            view.SizeChanged+=delegate {if(image!=null && fit) LayoutImage();};
            view.PreviewMouseWheel+=(s,e)=>{
                if(Keyboard.Modifiers==ModifierKeys.Control){Zoom(e.Delta>0?1.25:0.8);e.Handled=true;}
            };
            root.SizeChanged+=delegate {Localize();};
            PreviewKeyDown+=Shortcut;
            Closing+=(s,e)=>{
                if(closing) return;
                if(!CanLeave()) {e.Cancel=true;return;}
                if(Busy) {closing=true;pending.Cancel();e.Cancel=true;}
            };
            Localize();
        }

        void LanguageChoice(bool zh)
        {
            Chinese=zh;
            Localize();
            try {File.WriteAllText(preference,zh?"zh-CN":"en");}
            catch {Say("persist");}
        }

        static readonly Dictionary<string,string> icons=new Dictionary<string,string>{
            {"AddManual","M9,5 H3 V17 H15 V11 M7,13 L8,9 L15,2 L18,5 L11,12 Z"},
            {"OpenFile","M2,6 L2,3 L8,3 L10,6 L18,6 L18,16 L2,16 Z M2,8 H18"},
            {"Setup","M3,7 V3 H7 M13,3 H17 V7 M17,13 V17 H13 M7,17 H3 V13 M1,10 H19"},
            {"Help","M10,2 A8,8 0 1 0 10.01,2 M7.7,7.3 C7.7,4.5 13,4.7 12.5,7.5 Q12.3,8.5 11,9.2 Q10,9.7 10,11 M10,14 V14.4"},
            {"More","M4,10 H16 M10,4 V16"},{"Less","M4,10 H16"},
            {"Prev","M12,4 L6,10 L12,16"},{"Next","M8,4 L14,10 L8,16"},
            {"Copy","M7,7 H17 V18 H7 Z M4,13 H2 V2 H12 V4"},
            {"SaveTxt","M3,13 V17 H17 V13 M10,2 V12 M6,8 L10,12 L14,8"},
            {"Read","M2,7 V3 H6 M14,3 H18 V7 M18,13 V17 H14 M6,17 H2 V13 M6,7 H14 M10,7 V13"},
            {"NextMark","M3,10 H16 M11,5 L16,10 L11,15"}
        };

        void ButtonTitle(string id,string key,bool iconOnly=false)
        {
            Button b=Get<Button>(id);
            string name=T(key);
            NameOf(b,name);b.ToolTip=name;
            if(!icons.ContainsKey(id) || key=="cancel") {b.Content=name;return;}
            var g=new Canvas{ Width=20, Height=20, VerticalAlignment=VerticalAlignment.Center };
            g.Children.Add(new Shape {Data=Geometry.Parse(icons[id]),Stroke=b.Foreground,StrokeThickness=1.7,
                StrokeStartLineCap=PenLineCap.Round,StrokeEndLineCap=PenLineCap.Round,StrokeLineJoin=PenLineJoin.Round});
            if(iconOnly) {b.Content=g;return;}
            var p=new StackPanel{Orientation=Orientation.Horizontal};
            p.Children.Add(g);
            p.Children.Add(new TextBlock{Text=name,Margin=new Thickness(6,0,0,0),VerticalAlignment=VerticalAlignment.Center});
            b.Content=p;
        }

        void Localize()
        {
            root.Language=XmlLanguage.GetLanguage(Chinese?"zh-CN":"en-US");
            Get<RowDefinition>("TopRow").Height=new GridLength(Short?53:66);
            Get<FrameworkElement>("Illustration").Height=Short?68:114;
            Get<FrameworkElement>("Strip").Height=Short?40:74;
            Get<FrameworkElement>("Guide").Margin=new Thickness(Short?15:26,Short?10:25,18,14);
            Get<Border>("Footer").Padding=new Thickness(Compact?8:14,Short?7:13,Compact?8:14,Short?7:13);
            Get<Border>("Tools").Padding=new Thickness(Compact?8:14,Short?6:12,Compact?8:14,Short?6:12);
            ShowPart("Privacy",!Compact);
            foreach(string name in new[]{"English","Chinese"}) {
                var b=Get<Button>(name);
                bool active=(name=="Chinese")==Chinese;
                b.Background=Ink(active?"#CAEFE2":"Transparent");
                b.Foreground=Ink(active?"#065744":"#354F55");
                NameOf(b,b.Content.ToString());
            }
            foreach(string name in new[]{"Source","StartTitle","Formats","GuideTitle","GuideText","EngineTitle","Review","Privacy"})
                Label(name,T(name));
            Label("EngineText",T(exe==null?"EngineText":"readyText"));
            ShowPart("GuideSetup",exe==null);
            foreach(string id in new[]{"OpenFile","Choose","Fit","Whole","Copy","GuideSetup","NextMark"})
                ButtonTitle(id,id);
            foreach(string id in new[]{"More","Less","Prev","Next","Help"}) ButtonTitle(id,id,true);
            ButtonTitle("Setup",exe==null?"Setup":"configured");
            ShowPart("Brand",root.ActualWidth==0 || root.ActualWidth>=680);
            ButtonTitle("AddManual","AddManual",Compact);
            ButtonTitle("SaveTxt","SaveTxt",Compact);
            NameOf(stage,T("Stage"));
            var cb=Get<ComboBox>("Mode");
            NameOf(cb,T("Mode"));cb.ToolTip=T("Mode");
            int m=0;
            foreach(string id in new[]{"mixed","eng","chi_sim"}) {
                var option=(ComboBoxItem)cb.Items[m++];
                option.Content=T(id);option.Padding=new Thickness(8,6,8,6);
            }
            var all=Get<CheckBox>("AllText");
            all.Content=T("AllText");NameOf(all,T("AllText"));
            for(int i=0;i<edits.Count;i++) {
                string name=Item.Manual?T("manualTip"):T("row",i+1);
                bool warn=Item.Lines[i].Confidence<75;
                NameOf(edits[i],name); NameOf(numbers[i],name);
                numbers[i].ToolTip=warn?T("uncertain"):name;
                if(Item.Manual) ((TextBlock)edits[i].Tag).Text=T("prompt");
            }
            Say(Message);Controls();Paint();Marks();
        }

        void Say(string message)
        {
            Message=message;
            var label=Get<TextBlock>("Status");
            label.Text=T(message);
            label.Foreground=Ink(new[]{"failed","badFile","invalid","noEngine","size","copyFailed","saveFailed","empty",
                "noData","noEnglish","noChinese","changed","cap","persist"}.Contains(message)?"#903A18":"#284956");
        }

        void Controls()
        {
            bool loaded=image!=null;
            foreach(string id in new[]{"OpenFile","Choose","Setup","GuideSetup"}) Get<Button>(id).IsEnabled=!Busy;
            foreach(string id in new[]{"Less","More","Fit","Whole"}) Get<Button>(id).IsEnabled=loaded && !Busy;
            stage.IsEnabled=!Busy;
            ShowPart("Tips",!loaded);
            ShowPart("OutputScroll",loaded);
            ShowPart("History",regions.Count>1);
            ShowPart("AddManual",loaded);
            Get<Button>("AddManual").IsEnabled=!Busy;
            ShowPart("AllText",regions.Count>1);
            ShowPart("Empty",!loaded);
            ShowPart("Marks",loaded);
            if(regions.Count>1) Label("Position",T("region",current+1,regions.Count));
            Get<Button>("Prev").IsEnabled=!Busy && current>0;
            Get<Button>("Next").IsEnabled=!Busy && current+1<regions.Count;
            ButtonTitle("Read",Busy?"cancel":"Read");
            Get<Button>("Read").IsEnabled=loaded;
            Get<ComboBox>("Mode").IsEnabled=!Busy;
            bool content=loaded && regions.Where((q,i)=>i==current || Get<CheckBox>("AllText").IsChecked==true)
                    .Any(q=>q.Lines.Any(l=>l.Text.Length>0));
            Get<Button>("Copy").IsEnabled=Get<Button>("SaveTxt").IsEnabled=content;
            if(!loaded) Label("Zoom","—");
        }

        bool CanLeave()
        {
            if(confirm!=null) return confirm();
            return !regions.Any(q=>q.Lines.Any(l=>l.Text.Length>0)) ||
                MessageBox.Show(this,T("discard"),Title,MessageBoxButton.OKCancel,MessageBoxImage.Warning,
                    MessageBoxResult.Cancel)==MessageBoxResult.OK;
        }

        void NewManual()
        {
            if(Busy || image==null) return;
            if(Item.Manual && Item.Lines[0].Text=="") {edits[0].Focus();return;}
            if(regions.Count>=32) {Say("cap");return;}
            regions.Add(new Region {Manual=true,Box=Area,
                Lines=new List<Line>{new Line {Text="",Bounds=Area,Confidence=100}}});
            Switch(regions.Count-1);
            edits[0].Focus();
        }

        void PickImage()
        {
            var picker=new OpenFileDialog{Title=T("Choose"),Filter=T("images")+"|*.png;*.jpg;*.jpeg;*.bmp",
                DereferenceLinks=false,RestoreDirectory=true};
            if(picker.ShowDialog(this)==true && CanLeave()) Open(picker.FileName);
        }

        public void Open(string path)
        {
            if(Busy) return;
            BitmapSource next;
            try {
                if(!Engine.FileIsLocal(path)) throw new IOException();
                next=Engine.Load(path);
            } catch {Say("badFile");return;}
            image=next;
            Get<Image>("Picture").Source=image;
            regions.Clear();
            regions.Add(new Region { Manual=true,Box=Full(),
                Lines=new List<Line>{new Line {Text="",Bounds=Full(),Confidence=100}} });
            fit=true;current=0;
            Get<CheckBox>("AllText").IsChecked=false;
            Switch(0); Say("loaded");
        }

        void PickEngine()
        {
            var picker=new OpenFileDialog {Title=T("ocrFile"),Filter="Tesseract 5|tesseract.exe",
                RestoreDirectory=true,DereferenceLinks=false};
            if(picker.ShowDialog(this)!=true) return;
            if(!Engine.Local(picker.FileName)) {Say("invalid");return;}
            if(MessageBox.Show(this,T("trust")+"\n\n"+picker.FileName,T("ocrFile"),MessageBoxButton.YesNo,
                MessageBoxImage.Warning,MessageBoxResult.No)==MessageBoxResult.Yes) SetEngine(picker.FileName);
        }

        static string Fingerprint(string path)
        {
            using(var stream=File.OpenRead(path))
            using(var sha=System.Security.Cryptography.SHA256.Create())
                return Convert.ToBase64String(sha.ComputeHash(stream));
        }

        public bool SetEngine(string path)
        {
            if(Busy || !Engine.Local(path)) {Say("invalid");return false;}
            try {stamp=Fingerprint(path);} catch {Say("invalid");return false;}
            exe=path; Say("ready");Localize();
            return true;
        }

        public async void Recognize()
        {
            if(Busy || image==null) return;
            if(Area.Width<8 || Area.Height<8 || (long)Area.Width*Area.Height>Engine.MaxCrop) {Say("size");return;}
            if(regions.Count>=32) {Say("cap");return;}
            string lang=Mode, error=Engine.Validate(exe,lang);
            if(error!="") {Say(error);return;}
            var box=Area;
            pending=new CancellationTokenSource();
            CancellationToken token=pending.Token;
            Say("busy");Controls();
            try {
                var lines=await Task.Run(()=>{
                    if(Fingerprint(exe)!=stamp) return null;
                    return Engine.Read(exe,image,box,lang,token);
                });
                token.ThrowIfCancellationRequested();
                if(lines==null) {exe=null;Localize();Say("changed");return;}
                if(lines.Count==0) {Say("empty");return;}
                if(regions.Count==1 && Item.Manual && Item.Lines[0].Text.Length==0) regions.Clear();
                regions.Add(new Region {Lines=lines,Box=box});
                Switch(regions.Count-1);Say("done");
            } catch(OperationCanceledException) {Say("cancelled");}
            catch { Say(token.IsCancellationRequested?"cancelled":"failed"); }
            finally {
                pending.Dispose();pending=null;Controls();
                if(closing) Close();
            }
        }

        public string Output()
        {
            if(Item==null) return "";
            var include=Get<CheckBox>("AllText").IsChecked==true?regions:new List<Region>{Item};
            return string.Join("\r\n\r\n",include.Select(q=>string.Join("\r\n",q.Lines.Select(l=>l.Text))));
        }
        void CopyText()
        {
            try {copy(Output());Say("copied");} catch {Say("copyFailed");}
        }
        void PickSave()
        {
            var save=new SaveFileDialog { Filter=T("text")+"|*.txt",DefaultExt="txt", FileName="Proof.txt",
                                        RestoreDirectory=true,DereferenceLinks=false };
            if(save.ShowDialog(this)==true) Save(save.FileName);
        }
        public void Save(string path)
        {
            try {
                if(!path.EndsWith(".txt",StringComparison.OrdinalIgnoreCase) ||
                    !Path.IsPathRooted(path) || path.StartsWith("\\") || path.IndexOf(':',2)>=0 ||
                    (File.Exists(path) && !Engine.FileIsLocal(path))) throw new IOException();
                var drive=new DriveInfo(Path.GetPathRoot(path));
                if(drive.DriveType!=DriveType.Fixed && drive.DriveType!=DriveType.Removable) throw new IOException();
                File.WriteAllText(path,Output(),new UTF8Encoding(false));
                Say("saved");
            } catch {Say("saveFailed");}
        }

        Int32Rect Full() { return new Int32Rect(0,0,image.PixelWidth,image.PixelHeight); }

        void LayoutImage()
        {
            if(image==null) return;
            if(fit) Scale=Math.Max(0.001,Math.Min(3,Math.Min((view.ActualWidth-36)/image.PixelWidth,
                                                          (view.ActualHeight-36)/image.PixelHeight)));
            var picture=Get<Image>("Picture");
            stage.Width=picture.Width=image.PixelWidth*Scale;
            stage.Height=picture.Height=image.PixelHeight*Scale;
            Label("Zoom",Math.Round(Scale*100)+"%");
            Paint();
        }

        void Zoom(double multiplier)
        {
            if(image==null || Busy) return;
            double x=(view.HorizontalOffset+view.ViewportWidth/2)/Scale;
            double y=(view.VerticalOffset+view.ViewportHeight/2)/Scale;
            if(stage.Width<view.ViewportWidth) x=image.PixelWidth/2.0;
            if(stage.Height<view.ViewportHeight) y=image.PixelHeight/2.0;
            fit=false;Scale=Math.Min(8,Math.Max(0.01,Scale*multiplier));
            LayoutImage();view.UpdateLayout();
            view.ScrollToHorizontalOffset(x*Scale-view.ViewportWidth/2);
            view.ScrollToVerticalOffset(y*Scale-view.ViewportHeight/2);
        }

        Rect Scaled(Int32Rect r) { return new Rect(r.X*Scale,r.Y*Scale,r.Width*Scale,r.Height*Scale); }
        void Place(string name,Rect r)
        {
            var el=Get<Rectangle>(name);
            Canvas.SetLeft(el,r.X);Canvas.SetTop(el,r.Y);
            el.Width=r.Width;el.Height=r.Height;
        }
        void Paint()
        {
            if(image==null || Item==null) return;
            Rect r=Scaled(Area);
            var mask=new GeometryGroup();
            mask.Children.Add(new RectangleGeometry(Scaled(Full())));
            mask.Children.Add(new RectangleGeometry(r));
            Get<Shape>("Shade").Data=mask;
            Place("Frame",r);
            var corners=new GeometryGroup();
            double len=Math.Min(15,Math.Min(r.Width,r.Height)/3);
            foreach(int i in new[]{-1,1}) foreach(int j in new[]{-1,1}) {
                var pt=new Point(i<0?r.Left:r.Right,j<0?r.Top:r.Bottom);
                corners.Children.Add(new LineGeometry(pt,new Point(pt.X-i*len,pt.Y)));
                corners.Children.Add(new LineGeometry(pt,new Point(pt.X,pt.Y-j*len)));
            }
            Get<Shape>("Corners").Data=corners;
            bool match=Area==Item.Box && !Item.Manual && !dragging;
            ShowPart("Highlight",match);
            if(dragging) return;
            bool lens=match || Area!=Full();
            ShowPart("Lens",lens);
            if(!lens) return;
            var source=match?Item.Lines[Item.Active].Bounds:Area;
            if(match) {
                Rect focus=Scaled(source);
                focus.Inflate(4,3); Place("Highlight",focus);
                int x=Math.Max(0,source.X-10),y=Math.Max(0,source.Y-6);
                source=new Int32Rect(x,y,Math.Min(image.PixelWidth,source.X+source.Width+10)-x,
                    Math.Min(image.PixelHeight,source.Y+source.Height+6)-y);
            }
            Label("LensLabel",match?T("row",Item.Active+1):T("Source"));
            Label("Pixels",Area.Width+" × "+Area.Height+" px");
            Get<Image>("Detail").Source=new CroppedBitmap(image,source);
        }

        public void SelectArea(Int32Rect area)
        {
            if(Busy || image==null) return;
            if(area.Width<8 || area.Height<8) {Say("size");return;}
            Area=area;
            if(Item.Manual && Item.Lines[0].Text=="") {Item.Box=area; Item.Lines[0].Bounds=area;}
            Paint();Say("selected");
        }

        void BeginDrag(object sender,MouseButtonEventArgs e)
        {
            if(Busy) return;
            stage.Focus();
            anchor=e.GetPosition(stage);beforeDrag=Area;
            dragging=stage.CaptureMouse();e.Handled=true;
        }
        void ContinueDrag(object sender,MouseEventArgs e)
        {
            if(!dragging) return;
            Area=Engine.Box(anchor,e.GetPosition(stage),Scale,image.PixelWidth,image.PixelHeight); Paint();
        }
        void EndDrag(object sender,MouseButtonEventArgs e)
        {
            if(!dragging) return;
            Point p=e.GetPosition(stage);
            var box=Engine.Box(anchor,p,Scale,image.PixelWidth,image.PixelHeight);
            dragging=false;stage.ReleaseMouseCapture();
            Area=beforeDrag;
            if((anchor-p).Length<4 && !Item.Manual) {
                for(int i=0;i<Item.Lines.Count;i++)
                    if(Scaled(Item.Lines[i].Bounds).Contains(p)){edits[i].Focus();break;}
            } else SelectArea(box);
            Paint();e.Handled=true;
        }
        void MoveFrame(object sender,KeyEventArgs e)
        {
            int dx=e.Key==Key.Left?-1:e.Key==Key.Right?1:0;
            int dy=e.Key==Key.Up?-1:e.Key==Key.Down?1:0;
            if(dx==0 && dy==0) return;
            int step=Keyboard.Modifiers.HasFlag(ModifierKeys.Control)?1:10;
            var b=Area;
            if(Keyboard.Modifiers.HasFlag(ModifierKeys.Shift)) {
                b.Width=Math.Min(image.PixelWidth-b.X,Math.Max(8,b.Width+dx*step));
                b.Height=Math.Min(image.PixelHeight-b.Y,Math.Max(8,b.Height+dy*step));
            } else {
                b.X=Math.Max(0,Math.Min(image.PixelWidth-b.Width,b.X+dx*step));
                b.Y=Math.Max(0,Math.Min(image.PixelHeight-b.Height,b.Y+dy*step));
            }
            SelectArea(b);e.Handled=true;
        }

        void Shortcut(object sender,KeyEventArgs e)
        {
            if(e.Key==Key.F6 && image!=null) {NextMark();e.Handled=true;return;}
            if(Keyboard.Modifiers!=ModifierKeys.Control) return;
            if(e.Key==Key.O && !Busy) PickImage();
            else if(e.Key==Key.S && Get<Button>("SaveTxt").IsEnabled) PickSave();
            else if(e.Key==Key.Enter && !Busy) Recognize();
            else if(e.Key==Key.Add || e.Key==Key.OemPlus) Zoom(1.25);
            else if(e.Key==Key.Subtract || e.Key==Key.OemMinus) Zoom(0.8);
            else return;
            e.Handled=true;
        }

        void Switch(int index)
        {
            current=index;Area=Item.Box;
            var panel=Get<StackPanel>("Rows");
            panel.Children.Clear();edits.Clear();numbers.Clear();
            for(int i=0;i<Item.Lines.Count;i++) AddRow(i);
            LayoutImage();Activate(Item.Active);Localize();
            if(!Item.Manual) Say("done");
            else Say("loaded");
        }

        void AddRow(int i)
        {
            Line line=Item.Lines[i];
            var box=new TextBox {
                Text=line.Text,BorderThickness=new Thickness(0),Background=Brushes.Transparent,
                Foreground=Ink("#102D39"),CaretBrush=Ink("#01865C"),SelectionBrush=Ink("#F1A621"),
                SelectionOpacity=0.6,IsInactiveSelectionHighlightEnabled=true,
                FontFamily=new FontFamily("Consolas, Microsoft YaHei UI"),FontSize=18,
                Padding=new Thickness(6,6,5,6), VerticalContentAlignment=VerticalAlignment.Center,
                TextWrapping=TextWrapping.Wrap,AcceptsReturn=Item.Manual,MaxLength=Item.Manual?32000:4096,
                MinHeight=40,AllowDrop=false
            };
            var number=new Button {
                Width=42,Content=(i+1).ToString("D2")+(line.Confidence<75?" !":""),
                FontSize=13, FontFamily=new FontFamily("Consolas"),Padding=new Thickness(2),
                VerticalAlignment=VerticalAlignment.Top,Margin=new Thickness(0,4,4,0)
            };
            var grid=new Grid();
            grid.Children.Add(box);
            if(Item.Manual) {
                var prompt=new TextBlock {Foreground=Ink("#506970"),Margin=new Thickness(9,10,5,5),
                    TextWrapping=TextWrapping.Wrap,IsHitTestVisible=false,
                    Visibility=box.Text==""?Visibility.Visible:Visibility.Collapsed};
                box.Tag=prompt;grid.Children.Add(prompt);
            }
            var content=new DockPanel();content.Children.Add(number);content.Children.Add(grid);
            var row=new Border {Child=content,Padding=new Thickness(8,6,9,6),BorderThickness=new Thickness(3,0,0,1)};
            Get<StackPanel>("Rows").Children.Add(row); numbers.Add(number);edits.Add(box);
            number.Click+=delegate {box.Focus();Activate(i);};
            box.GotKeyboardFocus+=delegate {Activate(i);};
            box.SelectionChanged+=delegate {if(i==Item.Active) Marks();};
            box.TextChanged+=delegate {
                line.Text=box.Text;
                if(box.Tag!=null) ((TextBlock)box.Tag).Visibility=line.Text==""?Visibility.Visible:Visibility.Collapsed;
                Marks();Controls();if(!Busy) Say("typed");
            };
        }

        void Activate(int i)
        {
            Item.Active=i;
            if(!Item.Manual || Item.Lines[0].Text.Length>0) Area=Item.Box;
            var panel=Get<StackPanel>("Rows");
            for(int n=0;n<edits.Count;n++) {
                var row=(Border)panel.Children[n];
                row.Background=Ink(n==i?"#DCF5E9":"Transparent");
                row.BorderBrush=Ink(n==i?"#148661":"#E4ECEA");
                numbers[n].Foreground=Ink(Item.Lines[n].Confidence<75?"#8A4200":n==i?"#075843":"#526974");
            }
            edits[i].BringIntoView();Paint();Marks();
            if(!fit && !Item.Manual) stage.BringIntoView(Scaled(Item.Lines[i].Bounds));
        }

        string Family()
        {
            if(Item==null || edits.Count==0) return "";
            var box=edits[Item.Active];
            if(box.SelectionLength>1 || box.SelectionStart>=box.Text.Length) return "";
            return Engine.Choices(box.Text[box.SelectionStart]);
        }
        void Marks()
        {
            if(Item==null || edits.Count==0) return;
            string chars=Family();
            bool any=edits.Any(el=>el.Text.Any(c=>Engine.Choices(c).Length>0));
            Label("Hint",T(chars!=""?"Hint":any?"possible":"none"));
            ShowPart("NextMark",any);
            for(int k=0;k<3;k++) {
                var b=Get<Button>("Alt"+k);
                ShowPart("Alt"+k,k<chars.Length);
                if(k>=chars.Length) continue;
                char alt=chars[k];
                var box=edits[Item.Active];
                bool same=box.Text[box.SelectionStart]==alt;
                b.Background=Ink(same?"#11664F":"#FFFFFF");
                b.Foreground=Ink(same?"#FFFFFF":"#134C40");
                b.Content=alt.ToString(); b.ToolTip=T("replace",alt);
                NameOf(b,T("replace",alt));
            }
        }
        void NextMark()
        {
            if(Item==null) return;
            var active=edits[Item.Active];
            int start=active.SelectionStart+active.SelectionLength;
            for(int n=0;n<=edits.Count;n++) {
                var el=edits[(Item.Active+n)%edits.Count];
                for(int pos=n==0?start:0;pos<el.Text.Length;pos++) {
                    if(Engine.Choices(el.Text[pos])=="") continue;
                    el.Focus();el.Select(pos,1);el.BringIntoView();Marks();return;
                }
            }
        }
        void ReplaceMark(int k)
        {
            string family=Family();
            if(k>=family.Length) return;
            var box=edits[Item.Active];int p=box.SelectionStart;
            box.Focus();box.Select(p,1);
            box.SelectedText=family[k].ToString();
            box.Select(p,1);
        }
    }
}
