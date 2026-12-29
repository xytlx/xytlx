using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Globalization;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Documents;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Automation;
using System.Web.Script.Serialization;
using Microsoft.Win32;

[assembly:AssemblyTitle("LXProofBascule")]
[assembly:AssemblyVersion("0.1.1.0")]
[assembly:AssemblyFileVersion("0.1.1.0")]
[assembly:AssemblyCopyright("Copyright 2026 xytlx")]

namespace Proof
{
    public class Desk
    {
        public Grid View { get; private set; }
        public string Locale { get; private set; }
        public Book A { get; private set; }
        public Book B { get; private set; }
        public string Layer { get; private set; }
        public double Zoom { get; private set; }
        public bool Busy { get; private set; }
        public string MessageKey { get; private set; }
        public Func<string> Pick, Destination;
        public Pair Current { get { return rail.SelectedIndex<0 ? null : visible[rail.SelectedIndex]; } }

        readonly string preferences;
        readonly Dictionary<string, Dictionary<string,string>> messages;
        readonly ListBox rail;
        readonly ScrollViewer viewport;
        readonly Image paper;
        string fileA, fileB;
        bool filtering, updating, compact, cancelled, reading;
        int anchorA=-1, anchorB=-1;
        Window window;
        List<Pair> pairs = new List<Pair>(), visible = new List<Pair>();
        ProofImage proof;
        IInputElement focus;
        string modal;
        int progressPage, progressTotal;
        char progressSide;

        static Stream Resource(string name) { return typeof(Desk).Assembly.GetManifestResourceStream(name); }
        T Find<T>(string name) { return (T)View.FindName(name); }
        Button Btn(string name) { return Find<Button>(name); }
        void Text(string name,string value) { Find<TextBlock>(name).Text=value; }
        void Show(string name,bool show) { Find<UIElement>(name).Visibility=show?Visibility.Visible:Visibility.Collapsed; }
        void On(string name,Action action) { Btn(name).Click += (s,e) => action(); }
        static Brush Color(string hex) { return (Brush)new BrushConverter().ConvertFromString(hex); }
        string T(string key, params object[] args)
        {
            return String.Format(CultureInfo.InvariantCulture, messages[Locale][key],args);
        }
        bool Ready { get { return A!=null && B!=null; } }

        public Desk(string path)
        {
            preferences=path;
            Locale="en";
            try { if (new FileInfo(path).Length<=16 && File.ReadAllText(path)=="zh-CN") Locale="zh-CN"; } catch {}
            using (var stream=Resource("Desk.xaml")) View=(Grid)XamlReader.Load(stream);
            using (var reader=new StreamReader(Resource("messages.json")))
                messages=new JavaScriptSerializer().Deserialize<Dictionary<string,Dictionary<string,string>>>(reader.ReadToEnd());
            using (var icon=System.Drawing.Icon.ExtractAssociatedIcon(typeof(Desk).Assembly.Location)) {
                Find<Image>("Mark").Source=System.Windows.Interop.Imaging.CreateBitmapSourceFromHIcon(icon.Handle,Int32Rect.Empty,BitmapSizeOptions.FromEmptyOptions());
            }
            rail=Find<ListBox>("Rail"); viewport=Find<ScrollViewer>("Viewport"); paper=Find<Image>("Paper");
            Zoom=1; Layer="Overlay";
            Pick=Choose; Destination=SaveAs;
            On("English",()=>Language("en",true)); On("Chinese",()=>Language("zh-CN",true));
            On("Help",()=>Panel("Info")); On("Dismiss",()=>Panel(null)); On("Back",()=>Panel(null));
            On("OpenA",()=>Open("A")); On("SelectA",()=>Open("A"));
            On("OpenB",()=>Open("B")); On("SelectB",()=>Open("B"));
            On("Demo",()=>Open("AB")); On("Clear",Clear);
            On("Stop",()=>cancelled=true);
            On("Prev",()=>Move(-1)); On("Next",()=>Move(1));
            On("Plus",()=>Scale(1.35)); On("Minus",()=>Scale(1/1.35)); On("Fit",()=>Scale(0));
            foreach (string name in new[]{"Overlay","Original","Revision"}) On(name,()=>SetLayer(name));
            On("Export",Export);
            On("Align",Manual); On("Apply",Apply);
            On("Auto",()=>Align(-1,-1));
            On("Filter",()=>{
                filtering=!filtering;
                Bind(Current);
                if (proof==null && Current!=null) Display();
            });
            rail.SelectionChanged+=(s,e)=> { if (!updating) Display(); };
            View.SizeChanged+=(s,e)=>Layout();
            viewport.SizeChanged+=(s,e)=>Resize();
            View.PreviewKeyDown+=Keys;
            Language(Locale,false);
        }

        public Window CreateWindow()
        {
            window=new Window {
                Content=View, Width=Math.Min(1216,SystemParameters.WorkArea.Width), Height=Math.Min(824,SystemParameters.WorkArea.Height),
                MinWidth=665,MinHeight=450,Title="LXProofBascule",Icon=Find<Image>("Mark").Source,
                WindowStartupLocation=WindowStartupLocation.CenterScreen,Background=Color("#101020")
            };
            return window;
        }

        void Keys(object sender,KeyEventArgs e)
        {
            if (modal!=null) {
                if (e.Key==Key.Escape) { if (reading) cancelled=true; else Panel(null); e.Handled=true; }
                if (e.Key==Key.Enter && modal=="Pin" && e.OriginalSource is TextBox) { Apply(); e.Handled=true; }
                return;
            }
            if (e.Key==Key.F1) { Panel("Info"); e.Handled=true; return; }
            if (Busy && rail.IsKeyboardFocusWithin && e.Key!=Key.Tab) { e.Handled=true; return; }
            if (!Ready || Current==null || Busy) return;
            switch(e.Key) {
                case Key.Add: case Key.OemPlus: Scale(1.35); break;
                case Key.Subtract: case Key.OemMinus: Scale(1/1.35); break;
                case Key.PageDown: Move(1); break;
                case Key.PageUp: Move(-1); break;
                default: return;
            }
            e.Handled=true;
        }

        string Choose()
        {
            var dialog=new OpenFileDialog { Filter="PDF (*.pdf)|*.pdf", Title=T("open"),CheckFileExists=true,Multiselect=false };
            return dialog.ShowDialog(window)==true ? dialog.FileName : null;
        }
        string SaveAs()
        {
            var dialog=new SaveFileDialog { Filter="PNG (*.png)|*.png", DefaultExt=".png",FileName="Proof.png",
                Title=T("save")+"  ·  "+T("newfile"), OverwritePrompt=false };
            return dialog.ShowDialog(window)==true ? dialog.FileName : null;
        }

        void Export()
        {
            if (Busy || paper.Source==null) return;
            try {
                string path=Destination();
                if (String.IsNullOrEmpty(path)) return;
                path=Path.GetFullPath(path);
                if (path.StartsWith(@"\\") || path.IndexOf(':',2)>=0 || !path.EndsWith(".png",StringComparison.OrdinalIgnoreCase) ||
                    new DriveInfo(Path.GetPathRoot(path)).DriveType==DriveType.Network) throw new IOException();
                var writer=new PngBitmapEncoder();
                writer.Frames.Add(BitmapFrame.Create((BitmapSource)paper.Source));
                using (var buffer=new MemoryStream()) {
                    writer.Save(buffer);
                    using (var output=new FileStream(path,FileMode.CreateNew,FileAccess.Write)) buffer.WriteTo(output);
                }
                Status("saved");
            } catch { Status("write"); }
        }

        void Language(string locale,bool save)
        {
            Locale=locale;
            View.Language=XmlLanguage.GetLanguage(locale=="en" ? "en-US" : locale);
            foreach (var entry in messages[Locale]) View.Resources[entry.Key]=entry.Value;
            Select("English",Locale=="en"); Select("Chinese",Locale=="zh-CN");
            if (save) {
                try {
                    Directory.CreateDirectory(Path.GetDirectoryName(preferences));
                    File.WriteAllText(preferences,locale);
                    if (MessageKey=="memory") MessageKey=null;
                } catch { MessageKey="memory"; }
            }
            double x=viewport.HorizontalOffset,y=viewport.VerticalOffset;
            string message=MessageKey;
            Refresh();
            if (Ready) Bind(Current);
            viewport.ScrollToHorizontalOffset(x); viewport.ScrollToVerticalOffset(y);
            Status(message);
            if (reading) RenderProgress();
        }

        void Select(string button,bool selected)
        {
            Btn(button).Background=selected ? Color("#514584") : Brushes.Transparent;
            Btn(button).Foreground=selected ? Brushes.White : Color("#C0C0DA");
            AutomationProperties.SetItemStatus(Btn(button),selected ? "✓" : "");
        }
        void Layout()
        {
            bool small=View.ActualWidth<940 || View.ActualHeight<620;
            Show("Subhead",View.ActualWidth>=830);
            Show("Art",View.ActualWidth>=880);
            Find<ColumnDefinition>("ArtColumn").Width=View.ActualWidth>=880 ? new GridLength(1.1,GridUnitType.Star): new GridLength(0);
            Find<TextBlock>("Headline").FontSize=small ? 25 : 32;
            Find<TextBlock>("Description").Margin=small ? new Thickness(0,4,0,12) : new Thickness(0,10,0,26);
            Find<TextBlock>("Description").FontSize=small ? 14:16;
            Find<ColumnDefinition>("RailWidth").Width=new GridLength(small ? 208 : 290);
            Show("RailHead",!small);
            if (small!=compact) {
                compact=small;
                if (Ready) Bind(Current);
            }
            if (Ready) Controls();
            Resize();
        }

        void Refresh()
        {
            Show("Home",!Ready); Show("Work",Ready);
            Show("Guide",(A==null)!=(B==null));
            foreach (var k in new[]{"A","B"}) {
                var book=k=="A"?A:B;
                string file=k=="A"?fileA:fileB;
                string label=book==null?T("pick"):T("picked",file,book.Pages.Count);
                Text("File"+k,label); Text("Name"+k,label);
                Btn("Open"+k).ToolTip=label; Btn("Select"+k).ToolTip=label;
                string hint=T(k.ToLowerInvariant())+"  "+label;
                AutomationProperties.SetName(Btn("Open"+k),hint);
                AutomationProperties.SetName(Btn("Select"+k),hint);
            }
            Status(null);
        }

        void Status(string key)
        {
            MessageKey=key;
            string line=T("foot"), other=T("limit");
            if (Ready) {
                line=T("stats",pairs.Count(p=>p.State=="changed"),pairs.Count(p=>p.State=="added"),
                    pairs.Count(p=>p.State=="removed"),pairs.Count(p=>p.State=="same"));
                other=proof!=null && Current!=null && Current.State=="changed" ? T("pixels",proof.Delta) : T("foot");
            }
            Text("Status",key==null ? line : T(key));
            Text("Secondary",key==null ? other : "");
            Find<TextBlock>("Status").Foreground=Color(key==null?"#D0CEE7":key=="saved"?"#86EBCF":"#DBC1F9");
        }

        void Panel(string mode)
        {
            if (modal==null && mode!=null) focus=Keyboard.FocusedElement;
            modal=mode;
            foreach (string part in new[]{"Info","Pin","Loading"}) Show(part,mode==part);
            Show("Shade",mode!=null);
            bool loading=mode=="Loading";
            Grid.SetRow(Find<Border>("Shade"),loading?1:0);
            Grid.SetRowSpan(Find<Border>("Shade"),loading?2:3);
            KeyboardNavigation.SetTabNavigation(Find<Border>("Shade"),loading?KeyboardNavigationMode.Continue:KeyboardNavigationMode.Cycle);
            for (int i=0;i<View.Children.Count-1;i++) View.Children[i].IsEnabled=mode==null || (i==0 && loading);
            Btn("Help").IsEnabled=!loading;
            if (mode!=null) Find<Control>(mode=="Info"?"Dismiss":mode=="Pin"?"NumberA":"Stop").Focus();
            else if (focus!=null) Keyboard.Focus(focus);
        }

        void RenderProgress()
        {
            Text("Progress",progressTotal==0?T("loading"):T("reading",progressSide,progressPage,progressTotal));
        }

        async void Open(string side)
        {
            if (Busy) return;
            string path=null;
            if (side!="AB") {
                try { path=Pick(); } catch { Status("read"); return; }
                if (String.IsNullOrEmpty(path)) return;
            }
            cancelled=false;
            Busy=reading=true;
            Status(null); progressTotal=0; RenderProgress();
            var meter=Find<ProgressBar>("Meter"); meter.Value=0;
            Panel("Loading");
            Book a=A,b=B;
            string nextA=fileA,nextB=fileB;
            bool success=false;
            try {
                await Task.Run(()=>{
                    foreach (char key in side) {
                        Action<int,int> progress=(i,n)=>{
                            View.Dispatcher.Invoke(()=>{
                                if (cancelled) throw new OperationCanceledException();
                                progressSide=key; progressPage=i; progressTotal=n;
                                RenderProgress(); meter.Value=100.0*i/n;
                            });
                        };
                        Book result=path==null?Book.Open(Sample.Pdf(key=='B'),progress):Book.Read(path,progress);
                        string label=path==null?"Atlas "+key+".pdf":Path.GetFileName(path);
                        if (key=='A') { a=result; nextA=label; } else { b=result; nextB=label; }
                    }
                });
                if (!cancelled) {
                    A=a; B=b; fileA=nextA; fileB=nextB;
                    success=true;
                }
            } catch (ProofError e) { if (!cancelled) Status(e.Message); }
              catch (Exception) { if (!cancelled) Status("engine"); }
            finally { Busy=reading=false; Panel(null); }
            if (success) {
                Refresh();
                if (Ready) { Align(-1,-1); rail.Focus(); }
                else Btn(A==null?"OpenA":"OpenB").Focus();
            }
        }

        void Clear()
        {
            if (Busy) return;
            updating=true;
            rail.Items.Clear();
            updating=false;
            A=B=null; proof=null; paper.Source=null;
            pairs.Clear(); visible.Clear();
            fileA=fileB=null; filtering=false; Layer="Overlay"; Zoom=1;
            Refresh();
            Btn("OpenA").Focus();
        }

        void Manual()
        {
            if (Busy) return;
            Text("RangeA","A    1 – "+A.Pages.Count);
            Text("RangeB","B    1 – "+B.Pages.Count);
            Find<TextBox>("NumberA").Text=Number(Current==null?-1:Current.A,true);
            Find<TextBox>("NumberB").Text=Number(Current==null?-1:Current.B,true);
            Show("Invalid",false);
            Panel("Pin");
            Find<TextBox>("NumberA").SelectAll();
        }

        void Apply()
        {
            int a,b;
            if (!Int32.TryParse(Find<TextBox>("NumberA").Text,out a) || !Int32.TryParse(Find<TextBox>("NumberB").Text,out b) ||
                a<1 || b<1 || a>A.Pages.Count || b>B.Pages.Count) { Show("Invalid",true); return; }
            Align(a-1,b-1);
        }

        void Align(int a,int b)
        {
            if (modal=="Pin") Panel(null);
            anchorA=a; anchorB=b;
            pairs=Compare.Match(A,B,a,b);
            filtering=false;
            Layer="Overlay"; Zoom=1; proof=null;
            Pair selected=pairs.FirstOrDefault(p=>a>=0 && p.A==a) ??
                pairs.FirstOrDefault(p=>p.State!="same") ?? pairs[0];
            Bind(selected);
            Display();
        }

        static string Number(int n,bool input=false) { return n<0 ? (input?"":"–") : (n+1).ToString(CultureInfo.InvariantCulture); }
        string Title(Pair p) { return "A "+Number(p.A)+"   /   B "+Number(p.B); }
        static string Tint(Pair p)
        {
            return p.State=="changed"?"#ABC4F7":p.State=="added"?"#7DE2EE":p.State=="removed"?"#CBA5F7":"#B3B4D1";
        }

        FrameworkElement Tile(Imprint image, int index, string label)
        {
            var box=new StackPanel { HorizontalAlignment=HorizontalAlignment.Center };
            var frame=new Border { Width=compact?43:54, Height=compact?38:51, CornerRadius=new CornerRadius(2) };
            if (image==null) {
                frame.BorderBrush=Color("#686886"); frame.BorderThickness=new Thickness(1);
                frame.Child=new TextBlock { Text="−",HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center };
            } else frame.Child=new Image { Source=image.Thumb, Stretch=Stretch.Uniform };
            box.Children.Add(frame);
            box.Children.Add(new TextBlock { Text=label+" "+Number(index),FontSize=12,Foreground=Color("#DADBF2"),
                Margin=new Thickness(0,3,0,0),HorizontalAlignment=HorizontalAlignment.Center });
            return box;
        }
        ListBoxItem Row(Pair p)
        {
            var line=new DockPanel();
            line.Children.Add(Tile(p.A<0 ? null : A.Pages[p.A],p.A,"A"));
            line.Children.Add(new TextBlock { Text="—",FontSize=11,Width=compact ? 12:25,
                Foreground=Color("#938EBB"),TextAlignment=TextAlignment.Center,VerticalAlignment=VerticalAlignment.Center });
            line.Children.Add(Tile(p.B<0 ? null : B.Pages[p.B],p.B,"B"));
            bool pinned=anchorA>=0 && p.A==anchorA && p.B==anchorB;
            var group=new StackPanel { Margin=new Thickness(compact?5:16,0,0,0), VerticalAlignment=VerticalAlignment.Center };
            group.Children.Add(new TextBlock { Text=T(p.State),Foreground=Color(Tint(p)),FontSize=compact?12:14,FontWeight=FontWeights.SemiBold });
            if (pinned) group.Children.Add(new TextBlock {Text="◆",Foreground=Color("#BDAAFF"),ToolTip=T("anchor")});
            line.Children.Add(group);
            var row=new ListBoxItem { Content=line,Cursor=Cursors.Hand };
            AutomationProperties.SetName(row,Title(p)+" "+T(p.State)+(pinned?" "+T("anchor"):""));
            return row;
        }

        void Bind(Pair keep)
        {
            updating=true;
            visible=pairs.Where(p=>!filtering || p.State!="same").ToList();
            rail.Items.Clear();
            foreach (Pair p in visible) rail.Items.Add(Row(p));
            int index=visible.IndexOf(keep);
            rail.SelectedIndex=visible.Count==0?-1:Math.Max(0,index);
            if (rail.SelectedItem!=null) rail.ScrollIntoView(rail.SelectedItem);
            updating=false;
            if (index<0) { proof=null; paper.Source=null; }
            Controls();
            Status(MessageKey);
        }

        void Controls()
        {
            Pair p=Current;
            Btn("Filter").Content=T(filtering?"all":"filter");
            Select("Filter",filtering);
            if (!filtering) Btn("Filter").Background=Color("#2C2C4A");
            Btn("Align").Content=T("align")+(anchorA>=0?"  ◆":"");
            Show("Stage",p!=null); Show("Identical",p==null);
            Btn("Export").IsEnabled=p!=null && proof!=null && !Busy;
            Text("Count",T("summary",rail.SelectedIndex+1,visible.Count));
            if (p==null) return;
            Text("PairTitle",Title(p));
            Text("State",T(p.State)); Show("State",!compact);
            Find<TextBlock>("State").Foreground=Color(Tint(p));
            Btn("Prev").IsEnabled=rail.SelectedIndex>0 && !Busy;
            Btn("Next").IsEnabled=rail.SelectedIndex<visible.Count-1 && !Busy;
            Btn("Original").IsEnabled=p.A>=0;
            Btn("Revision").IsEnabled=p.B>=0;
            foreach (string name in new[]{"Overlay","Original","Revision"}) Select(name,Layer==name);
            Show("Legend",p.State=="changed" && Layer=="Overlay");
            Find<StackPanel>("Legend").SetValue(TextElement.FontSizeProperty,compact?12.0:14.0);
        }

        void Move(int delta)
        {
            int index=rail.SelectedIndex+delta;
            if (!Busy && index>=0 && index<visible.Count) {
                rail.SelectedIndex=index;
                rail.ScrollIntoView(rail.SelectedItem);
            }
        }

        async void Display()
        {
            Pair current=Current;
            if (current==null || Busy) return;
            Busy=true;
            proof=null; paper.Source=null;
            rail.IsHitTestVisible=false; Btn("Align").IsEnabled=Btn("Filter").IsEnabled=false;
            Btn("SelectA").IsEnabled=Btn("SelectB").IsEnabled=Btn("Clear").IsEnabled=false;
            Controls(); Status("loading");
            try {
                proof=await Task.Run(()=>Compare.Draw(A,B,current));
                Zoom=1;
                Status(null);
            } catch (ProofError ex) { Status(ex.Message); }
              catch { Status("render"); }
            finally {
                Busy=false;
                rail.IsHitTestVisible=true; Btn("Align").IsEnabled=Btn("Filter").IsEnabled=true;
                Btn("SelectA").IsEnabled=Btn("SelectB").IsEnabled=Btn("Clear").IsEnabled=true;
                SetLayer(Layer);
            }
        }

        void SetLayer(string name)
        {
            if (Current==null) return;
            if (name=="Original" && Current.A<0 || name=="Revision" && Current.B<0) name="Overlay";
            Layer=name;
            if (proof!=null) paper.Source=name=="Original"?proof.Original:name=="Revision"?proof.Revision:proof.Image;
            Controls();
            Resize();
        }

        void Scale(double factor)
        {
            Zoom=factor==0 ? 1 : Math.Min(6,Math.Max(1,Zoom*factor));
            Resize();
        }

        void Resize()
        {
            var source=paper.Source as BitmapSource;
            if (source==null || viewport.ActualHeight<25 || viewport.ActualWidth<25) return;
            double fit=Math.Min((viewport.ActualWidth-24)/source.PixelWidth,(viewport.ActualHeight-24)/source.PixelHeight);
            paper.Width=Math.Floor(source.PixelWidth*fit*Zoom); paper.Height=Math.Floor(source.PixelHeight*fit*Zoom);
            Btn("Fit").Content=Zoom==1?T("fit"):Math.Round(Zoom*100)+"%";
            Btn("Minus").IsEnabled=Zoom>1; Btn("Plus").IsEnabled=Zoom<6;
        }

        [STAThread]
        public static void Main()
        {
            var app=new Application();
            string local=Environment.GetEnvironmentVariable("LOCALAPPDATA");
            if (String.IsNullOrEmpty(local)) local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            string path=Path.Combine(local,"LXProofBascule","language");
            var desk=new Desk(path);
            app.Run(desk.CreateWindow());
        }
    }
}
