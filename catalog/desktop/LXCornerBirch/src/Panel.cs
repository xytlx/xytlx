using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Shapes;
using System.Windows.Media.Imaging;
using System.Windows.Automation;
using System.Reflection;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using IOPath=System.IO.Path;
using Forms=System.Windows.Forms;

namespace Birch {
    internal sealed partial class Board : Window {
        internal readonly Prefs Settings;
        readonly string file;
        readonly Dictionary<string,Dictionary<string,string>> words;
        Display[] screens=new Display[0];
        int selectedScreen,corner;
        bool damaged,unsaved,changed;
        string notice;
        internal bool HasWarning {get{return damaged || unsaved || screens.Length==0 || notice!=null;}}
        internal string Selected {get{return screens.Length==0?"":screens[selectedScreen].Key(corner);}}
        internal event Action Edited, HideRequested, RefreshRequested;
        internal readonly List<Button> Corners=new List<Button>(), Options=new List<Button>();
        internal readonly Button Chinese=Btn(),English=Btn(),Pause=Btn(),Theme=Btn();
        internal readonly Slider Delay=new Slider(),Cooldown=new Slider();
        readonly Button avoid=Btn(),hide=Btn(),quit=Btn(),retry=Btn();
        readonly TextBlock status=Text(),layout=Text(20,true),current=Text(15,true),details=Text(14),
            position=Text(22,true),target=Text(14,true),folder=Text(13),saved=Text(14),warning=Text(14),
            delayName=Text(15,true),cooldownName=Text(15,true),delayTime=Text(15,true),cooldownTime=Text(15,true),skip=Text(15,true);
        readonly Border noticeBar=new Border(),mapSurface=new Border();
        readonly Canvas map=new Canvas();
        readonly Ellipse dot=new Ellipse{Width=9,Height=9,Margin=new Thickness(0,0,8,0)};
        readonly Grid workspace=new Grid();
        readonly List<TextBlock> numbers=new List<TextBlock>();
        readonly List<Border> monitors=new List<Border>();

        static Stream Resource(string key){return typeof(Board).Assembly.GetManifestResourceStream(key);}
        internal string L(string key,params object[] args){return String.Format(words[Settings.Language][key],args);}
        static SolidColorBrush Paint(string hex){return (SolidColorBrush)new BrushConverter().ConvertFromString(hex);}
        Brush Ink(string key){return (Brush)FindResource(key);}
        static TextBlock Text(double size=14,bool bold=false) {
            return new TextBlock {FontSize=size,FontWeight=bold?FontWeights.SemiBold:FontWeights.Normal,
                VerticalAlignment=VerticalAlignment.Center};
        }
        static Button Btn(){return new Button{VerticalAlignment=VerticalAlignment.Center,MinHeight=38};}
        static void NameOf(DependencyObject item,string text){AutomationProperties.SetName(item,text);}
        static T Place<T>(Grid g,T element,int row=0,int col=0) where T:UIElement {
            Grid.SetRow(element,row);Grid.SetColumn(element,col);g.Children.Add(element);return element;
        }
        static Grid Columns(params double[] widths) {
            var g=new Grid();
            foreach(double w in widths)g.ColumnDefinitions.Add(new ColumnDefinition{Width=w==0?GridLength.Auto:
                w<0?new GridLength(-w,GridUnitType.Star):new GridLength(w)});
            return g;
        }
        static void Rows(Grid g,params double[] heights) {
            foreach(double h in heights)g.RowDefinitions.Add(new RowDefinition{Height=h==0?GridLength.Auto:
                h<0?new GridLength(-h,GridUnitType.Star):new GridLength(h)});
        }
        static Border Box(UIElement child,string bg,Thickness line) {
            var b=new Border{Child=child,BorderThickness=line};
            b.SetResourceReference(Border.BackgroundProperty,bg);
            b.SetResourceReference(Border.BorderBrushProperty,"line");return b;
        }
        static StackPanel Row(params UIElement[] items) {
            var panel=new StackPanel {Orientation=Orientation.Horizontal,VerticalAlignment=VerticalAlignment.Center};
            foreach(var item in items)panel.Children.Add(item);
            return panel;
        }
        static Viewbox Glyph(string key,Brush stroke,double size=20) {
            var drawing=new Canvas{Width=24,Height=24};
            drawing.Children.Add(new System.Windows.Shapes.Path {Data=Geometry.Parse(Paths[key]),Stroke=stroke,
                StrokeThickness=1.9,StrokeStartLineCap=PenLineCap.Round,StrokeEndLineCap=PenLineCap.Round,
                StrokeLineJoin=PenLineJoin.Round});
            return new Viewbox{Child=drawing,Width=size,Height=size};
        }
        static readonly Dictionary<string,string> Paths=new Dictionary<string,string> {
            {"opt0","M20.5,12 A8.5,8.5 0 1 1 3.5,12 A8.5,8.5 0 1 1 20.5,12 M6,6 L18,18"},
            {"opt1","M4,4 H20 Q22,4 22,6 V15 Q22,17 20,17 H4 Q2,17 2,15 V6 Q2,4 4,4 Z M12,17 V21 M8,21 H16"},
            {"opt2","M2,5 H16 V15 H2Z M19,9 H22 V20 H8 V18"},
            {"opt3","M2,6 Q2,4 4,4 H9 L12,7 H20 Q22,7 22,9 V18 Q22,20 20,20 H4 Q2,20 2,18 Z M2,10 H22"},
            {"pause","M8,5 V19 M16,5 V19"},{"resume","M6,4 L19,12 L6,20 Z"},
            {"dark","M19,16 A9,9 0 0 1 8,4 A9,9 0 1 0 19,16Z"},
            {"light","M17,12 A5,5 0 1 1 7,12 A5,5 0 1 1 17,12 M12,1 V3 M12,21 V23 M1,12 H3 M21,12 H23 M4,4 L5.5,5.5 M18.5,18.5 L20,20 M4,20 L5.5,18.5 M18.5,5.5 L20,4"},
            {"hide","M5,8 L12,15 L19,8 M4,20 H20"},
            {"add","M5,12 H19 M12,5 V19"},{"check","M4,12 L9,17 L20,6"},
            {"corner0","M5,19 V5 H19 M5,5 L18,18"},{"corner1","M5,5 H19 V19 M19,5 L6,18"},
            {"corner2","M5,5 V19 H19 M5,19 L18,6"},{"corner3","M19,5 V19 H5 M19,19 L6,6"}
        };
        static void Label(Button b,string label,string glyph,Brush color) {
            var t=Text(14,true);t.Text=label;t.Margin=new Thickness(8,0,0,0);t.Foreground=color;
            b.Content=Row(Glyph(glyph,color,17),t);NameOf(b,label);
        }
        internal Board(string path) {
            file=path;
            Settings=Prefs.Load(file,out damaged);
            using(var r=new StreamReader(Resource("messages.json")))
                words=new JavaScriptSerializer().Deserialize<Dictionary<string,Dictionary<string,string>>>(r.ReadToEnd());
            using(var stream=Resource("Styles.xaml")) Resources=(ResourceDictionary)XamlReader.Load(stream);
            using(var stream=Resource("Birch.ico"))
                Icon=BitmapDecoder.Create(stream,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad).Frames.Last();
            Title="LXCornerBirch";
            FontFamily=new FontFamily("Segoe UI, Microsoft YaHei UI");FontSize=14;
            UseLayoutRounding=true; SnapsToDevicePixels=true;
            SetResourceReference(ForegroundProperty,"ink");SetResourceReference(BackgroundProperty,"base");
            WindowStartupLocation=WindowStartupLocation.CenterScreen;
            var area=SystemParameters.WorkArea;
            Width=Math.Min(1060,area.Width);Height=Math.Min(720,area.Height);
            MinWidth=Math.Min(814,area.Width);MinHeight=Math.Min(540,area.Height);
            Build();
            English.Click+=delegate{SetLanguage("en");};
            Chinese.Click+=delegate{SetLanguage("zh-CN");};
            Pause.Click+=delegate{TogglePause();};
            Theme.Click+=delegate{Settings.Dark=!Settings.Dark;Commit();};
            avoid.Click+=delegate{Settings.Avoid=!Settings.Avoid;Commit();};
            hide.Click+=delegate{if(HideRequested!=null)HideRequested();};
            quit.Click+=delegate{Close();};
            retry.Click+=delegate{Recover();};
            PaintAll();
        }
        void Build() {
            var grid=new Grid();Rows(grid,78,-1,0,0,62);
            grid.SetResourceReference(Grid.BackgroundProperty,"base");
            Content=grid;
            var bar=Columns(46,0,-1,0,0,0,0,0,0);
            bar.Margin=new Thickness(28,0,26,0);
            Place(bar,new Image{Source=Icon,Width=36,Height=36,HorizontalAlignment=HorizontalAlignment.Left});
            var brand=Text(21,true);brand.Text="LXCornerBirch";Place(bar,brand,0,1);
            Place(bar,Row(dot,status),0,3).Margin=new Thickness(12,0,14,0);
            Place(bar,Pause,0,4).MinWidth=104;
            Place(bar,Theme,0,5).Margin=new Thickness(10,0,10,0);
            var languages=Box(Row(English,Chinese),"soft",new Thickness(1));
            languages.Padding=new Thickness(3);languages.CornerRadius=new CornerRadius(10);
            languages.VerticalAlignment=VerticalAlignment.Center;
            Place(bar,languages,0,6);
            English.MinHeight=Chinese.MinHeight=32;
            English.Padding=Chinese.Padding=new Thickness(10,4,10,4);
            Place(grid,Box(bar,"base",new Thickness(0,0,0,1)));

            workspace.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1.56,GridUnitType.Star)});
            workspace.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star),MinWidth=318});
            var left=new Grid{Margin=new Thickness(28,21,28,20)};
            Rows(left,32,-1,32);
            Place(left,layout);
            mapSurface.Child=map;mapSurface.ClipToBounds=true;
            mapSurface.Margin=new Thickness(0,8,0,6);Place(left,mapSurface,1);
            map.SizeChanged+=delegate{ArrangeMap();};
            var caption=Columns(-1,0);
            Place(caption,current);Place(caption,details,0,1);
            Place(left,caption,2);
            Place(workspace,Box(left,"soft",new Thickness(0,0,1,0)));

            var actions=new Grid{Margin=new Thickness(26,20,26,16),VerticalAlignment=VerticalAlignment.Center};
            Rows(actions,25,42,8,57,57,57,57,0);
            Place(actions,target);Place(actions,position,1);
            for(int i=0;i<4;i++) {
                int index=i;
                Button b=Btn();Options.Add(b);
                b.Height=49;b.HorizontalContentAlignment=HorizontalAlignment.Stretch;
                b.Click+=delegate{Choose((ActionKind)index);};
                Place(actions,b,i+3);
            }
            folder.TextTrimming=TextTrimming.CharacterEllipsis;folder.Margin=new Thickness(2,4,2,0);
            Place(actions,folder,7);
            Place(workspace,actions,0,1);
            workspace.MinHeight=365;workspace.MinWidth=776;
            var scroll=new ScrollViewer{Content=workspace,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,
                VerticalScrollBarVisibility=ScrollBarVisibility.Auto,Focusable=false};
            scroll.SizeChanged+=delegate{
                scroll.HorizontalScrollBarVisibility=scroll.ActualWidth<794?ScrollBarVisibility.Auto:ScrollBarVisibility.Disabled;
            };
            Place(grid,scroll,1);
            var timing=Columns(-1,36,-1,36,-0.94);timing.Margin=new Thickness(28,20,28,15);
            Place(timing,Adjust(Delay,delayName,delayTime,100,2000,50,Settings.Delay));
            Place(timing,Adjust(Cooldown,cooldownName,cooldownTime,0,5000,100,Settings.Cooldown),0,2);
            var protection=Columns(-1,0);protection.VerticalAlignment=VerticalAlignment.Center;
            skip.TextWrapping=TextWrapping.Wrap;Place(protection,skip);
            Place(protection,avoid,0,1);avoid.Padding=new Thickness(7,6,7,6);
            Place(timing,protection,0,4);
            Place(grid,Box(timing,"base",new Thickness(0,1,0,1)),2);

            var feedback=Columns(-1,0);
            warning.TextWrapping=TextWrapping.Wrap;warning.Margin=new Thickness(0,0,16,0);
            Place(feedback,warning);Place(feedback,retry,0,1);
            noticeBar.Child=feedback;noticeBar.Padding=new Thickness(28,9,28,9);
            Place(grid,noticeBar,3);
            var footer=Columns(-1,0,0);footer.Margin=new Thickness(28,0,28,0);
            Place(footer,saved);Place(footer,quit,0,1).Margin=new Thickness(0,0,12,0);Place(footer,hide,0,2);
            Place(grid,footer,4);
        }
        Grid Adjust(Slider s,TextBlock label,TextBlock value,int min,int max,int step,int initial) {
            var g=new Grid();Rows(g,24,36);
            var top=Columns(-1,0);Place(top,label);Place(top,value,0,1);Place(g,top);
            s.Minimum=min;s.Maximum=max;s.TickFrequency=step;s.SmallChange=step;s.LargeChange=step*3;
            s.IsSnapToTickEnabled=true;s.Value=initial;
            s.ValueChanged+=delegate {
                Settings.Delay=(int)Delay.Value;Settings.Cooldown=(int)Cooldown.Value;
                Commit();
            };
            Place(g,s,1);
            return g;
        }

        internal void ChangeLayout(Display[] list) {
            string id=screens.Length==0?null:screens[selectedScreen].Id;
            screens=list;selectedScreen=Math.Max(0,Array.FindIndex(list,x=>x.Id==id));
            CreateMap();PaintAll();
        }
        void SetLanguage(string lang) {Settings.Language=lang;Commit();}
        internal void TogglePause() {Settings.Paused=!Settings.Paused;Commit();}
        internal void Alert(string id) {notice=id;Feedback();}
        void Choose(ActionKind kind) {
            if(screens.Length==0)return;
            string key=Selected, path=null;
            if(kind==ActionKind.Folder) {
                using(var picker=new Forms.FolderBrowserDialog{Description=L("folder"),ShowNewFolderButton=false}) {
                    if(picker.ShowDialog()!=Forms.DialogResult.OK)return;
                    path=picker.SelectedPath;
                }
                if(!Folders.Valid(path)) {Alert("invalid");return;}
                if(key!=Selected)return;
            }
            Settings.Set(key,kind,path);notice=null;
            Commit();
        }
        void Recover() {
            if(screens.Length==0){if(RefreshRequested!=null)RefreshRequested();return;}
            if(damaged) {
                try {if(File.Exists(file))File.Copy(file,file+"."+DateTime.UtcNow.Ticks+".bak");}
                catch(Exception){return;}
                damaged=false;
            } else if(!unsaved){notice=null;Feedback();return;}
            Commit();
        }
        void Commit() {
            changed=true;
            unsaved=damaged || !Settings.Save(file);
            PaintAll();
            if(Edited!=null)Edited();
        }
        void Palette() {
            bool dark=Settings.Dark;
            string[] names={"base","soft","ink","muted","line","accent","select","rail","green","focus"};
            string[] colors=dark?
                new[]{"#111C32","#0B1427","#F0F5FF","#B4C6E2","#344666","#92B9FF","#1C355F","#465876","#66E0BF","#61DCF0"}:
                new[]{"#FFFFFF","#F1F5FC","#142647","#495F80","#D3DEEF","#2355D6","#EBF2FF","#CDD9EB","#007963","#058099"};
            for(int i=0;i<names.Length;i++)Resources[names[i]]=Paint(colors[i]);
        }
        void Feedback() {
            string issue=screens.Length==0?"disconnected":damaged?"corrupt":unsaved?"notSaved":notice;
            noticeBar.Visibility=issue==null?Visibility.Collapsed:Visibility.Visible;
            if(issue!=null) {
                noticeBar.Background=Ink("select");warning.Text=L(issue);
                retry.Content=L(screens.Length==0?"retry":damaged?"repair":unsaved?"retry":"dismiss");
                retry.BorderBrush=Ink("accent");retry.Foreground=Ink("accent");
            }
            saved.Text=damaged||unsaved?"":changed?"✓  "+L("saved"):Settings.Rules.Count==0?L("initial"):L("repeat");
        }
        internal string State {
            get {
                if(screens.Length==0)return L("noScreen");
                return Settings.Paused?L("paused"):screens.Any(d=>Settings.Rules.Any(r=>r.Key.StartsWith(d.Id,StringComparison.Ordinal)))?L("active"):L("allOff");
            }
        }
        void PaintAll() {
            Palette();
            Language=XmlLanguage.GetLanguage(Settings.Language);
            bool enabled=screens.Length>0;
            status.Text=State;status.Foreground=Ink("muted");
            dot.Fill=Ink(Settings.Paused||!enabled||State==L("allOff")?"muted":"green");
            string mode=Settings.Paused?"resume":"pause";
            Label(Pause,L(mode),mode,Ink("ink")); Pause.BorderBrush=Ink("line");
            string theme=Settings.Dark?"light":"dark";
            Theme.Content=Glyph(theme,Ink("muted"));Theme.ToolTip=L(theme);NameOf(Theme,L(theme));
            English.Content="English";Chinese.Content="简体中文";
            foreach(var b in new[]{English,Chinese}) {
                bool chosen=(b==English)==(Settings.Language=="en");
                b.Foreground=Ink(chosen?"accent":"muted");
                b.Background=chosen?Ink("base"):Brushes.Transparent;
                b.BorderBrush=chosen?Ink("line"):Brushes.Transparent;
                NameOf(b,chosen?L("choice",b.Content):b.Content.ToString());
            }
            layout.Text=L("layout");
            target.Text=enabled?L("display",selectedScreen+1):L("tab");target.Foreground=Ink("accent");
            position.Text=enabled?L("corner"+corner):L("noScreen");
            current.Text=details.Text="";
            if(enabled) {
                var d=screens[selectedScreen];
                current.Text=d.Main?L("pos",target.Text,L("primary")):target.Text;
                details.Text=L("location",d.W,d.H,Math.Round(d.Dpi*100.0/96));
            }
            details.Foreground=folder.Foreground=saved.Foreground=Ink("muted");
            var rule=Settings.Get(Selected);
            for(int i=0;i<4;i++) {
                var b=Options[i];b.IsEnabled=enabled;
                bool chosen=enabled && i==(int)rule.Kind;
                string name="opt"+i;
                NameOf(b,chosen?L("choice",L(name)):L(name));
                b.BorderBrush=Ink(chosen?"accent":"line");b.Background=Ink(chosen?"select":"base");
                var inside=Columns(33,-1,20);
                Place(inside,Glyph(name,Ink(chosen?"accent":"muted"),21)).HorizontalAlignment=HorizontalAlignment.Left;
                var label=Text(15,true);label.Text=L(name);label.Foreground=Ink(chosen?"accent":"ink");
                Place(inside,label,0,1);
                Place(inside,new Ellipse{Width=17,Height=17,Fill=Brushes.White,StrokeThickness=chosen?5:1.5,Stroke=Ink(chosen?"accent":"muted")},0,2);
                b.Content=inside;
            }
            folder.Visibility=rule.Kind==ActionKind.Folder?Visibility.Visible:Visibility.Collapsed;
            folder.Text=rule.Path??"";folder.ToolTip=folder.Text;
            delayName.Text=L("delay");cooldownName.Text=L("cooldown");
            delayTime.Text=L("unit",Settings.Delay);cooldownTime.Text=L("unit",Settings.Cooldown);
            delayTime.Foreground=cooldownTime.Foreground=Ink("accent");
            NameOf(Delay,delayName.Text);NameOf(Cooldown,cooldownName.Text);
            Delay.ToolTip=Cooldown.ToolTip=L("guard")+" · "+L("repeat");
            skip.Text=L("avoid");
            var track=new Border{Width=43,Height=24,CornerRadius=new CornerRadius(12),
                Background=Settings.Avoid?Paint("#2459DC"):Ink("muted")};
            track.Child=new Ellipse{Width=18,Height=18,Fill=Brushes.White,Margin=new Thickness(3),
                HorizontalAlignment=Settings.Avoid?HorizontalAlignment.Right:HorizontalAlignment.Left};
            avoid.Content=track;NameOf(avoid,skip.Text+" "+L(Settings.Avoid?"on":"off"));
            quit.Content=L("exit");
            Label(hide,L("hide"),"hide",Brushes.White);hide.Background=Paint("#2456DA");
            PaintMap();Feedback();
        }
    }
}
