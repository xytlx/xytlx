using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;
using Microsoft.Win32;
using Path = System.IO.Path;

[assembly: AssemblyTitle("LXCardWeft")]
[assembly: AssemblyProduct("LXCardWeft")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]
[assembly: AssemblyCopyright("Copyright 2026 xytlx")]

namespace LXCardWeft
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            var app=new Application();
            string local=Environment.GetEnvironmentVariable("LOCALAPPDATA");
            var desk=new Desk(String.IsNullOrEmpty(local)?null:Path.Combine(local,"LXCardWeft","language.txt"));
            var area=SystemParameters.WorkArea;
            var shell=new Window{
                Title="LXCardWeft",Content=desk,Icon=Desk.Logo(),MinWidth=640,MinHeight=360,
                Width=Math.Min(1120,area.Width),Height=Math.Min(780,area.Height),
                WindowStartupLocation=WindowStartupLocation.CenterScreen
            };
            if(area.Width<800 || area.Height<560) shell.WindowState=WindowState.Maximized;
            shell.PreviewKeyDown+=(s,e)=>{
                if(Keyboard.Modifiers!=ModifierKeys.Control) return;
                if(e.Key==Key.O){desk.Choose();e.Handled=true;}
                if(e.Key==Key.S){desk.Export();e.Handled=true;}
            };
            app.Run(shell);
        }
    }

    public sealed class Desk : Grid
    {
        const string Ink="#142F40", Muted="#486372", Accent="#006879", Blue="#086879",
            Tint="#DDF4F4", LineColor="#D4E2E7", Paper="#F1F5F7", White="#FFFFFF",
            Rust="#963812", Cream="#FFF0E5", Green="#136552";
        const string Folder="M2,19 L2,5 Q2,4 3,4 H9 L12,7 H21 V10 M2,19 L5,11 H23 L20,19 Z";
        const string Lock="M5,10 H19 V21 H5 Z M8,10 V7 A4,4 0 0 1 16,7 V10 M12,14 V17";
        const string Check="M4,12 L10,18 21,6";
        const string Warn="M12,2 L23,21 H1 Z M12,9 V14 M12,17 V17.3";
        const string Save="M12,3 V15 M7,10 L12,15 17,10 M3,15 V21 H21 V15";
        const string Arrow="M3,12 H20 M14,6 L20,12 14,18";
        const string Person="M12,3 A4,4 0 1 1 11.99,3 M4,21 Q4,14 12,14 Q20,14 20,21";
        const string Phone="M6,2 H9 L11,8 L8,10 Q10,14 14,16 L16,13 L22,15 V18 Q21,23 15,21 Q4,17 2,6 Q2,3 6,2 Z";
        const string Photo="M2,4 H22 V20 H2 Z M2,17 L8,11 L13,16 L16,13 L22,19 M16,7 A1.5,1.5 0 1 1 15.99,7";
        const string Lines="M3,6 H21 M3,12 H15 M3,18 H19";
        public bool Zh { get; private set; }
        public bool Busy { get; private set; }
        public bool Saved { get; private set; }
        public Book Data { get; private set; }
        public Button Open,Chinese,English,SaveCopy;
        public ListBox List;
        public ComboBox EncodingChoice;
        public Func<string> PickOpen, PickSave;
        readonly string preferences;
        string source, last="", file="";
        bool compact, updating, transient;
        ScrollViewer details;
        Grid pane;
        int selected, fallback;
        readonly string[] encodings={"UTF-8","GB18030","Big5","GBK","Windows-1252"};
        string L(string en,string zh){return Zh?zh:en;}

        public Desk(string preferencePath)
        {
            preferences=preferencePath;
            try { if(new FileInfo(preferences).Length<32) Zh=File.ReadAllText(preferences)=="zh-CN"; } catch { Zh=false; }
            Background=BrushOf(Paper);
            UseLayoutRounding=true;
            TextOptions.SetTextFormattingMode(this,TextFormattingMode.Display);
            PickOpen=OpenDialog;
            PickSave=SaveDialog;
            SizeChanged+=(s,e)=>{
                bool narrow=ActualWidth<900 || ActualHeight<580;
                if(narrow!=compact){compact=narrow; Build(true);}
            };
            Build(false);
        }
        string OpenDialog()
        {
            var dialog=new OpenFileDialog{Title=L("Choose a local address book","选择本机通讯录"),Filter=L("Contact files (*.vcf)|*.vcf","通讯录文件 (*.vcf)|*.vcf"),CheckFileExists=true,DereferenceLinks=false};
            return dialog.ShowDialog(Window.GetWindow(this))==true?dialog.FileName:null;
        }
        string SaveDialog()
        {
            var dialog=new SaveFileDialog{Title=L("Choose a new file name","选择新文件名"),Filter="vCard 3.0 (*.vcf)|*.vcf",DefaultExt=".vcf",AddExtension=true,OverwritePrompt=false,DereferenceLinks=false,FileName=Path.GetFileNameWithoutExtension(source)+"-v3.vcf"};
            return dialog.ShowDialog(Window.GetWindow(this))==true?dialog.FileName:null;
        }
        void Switch(bool chinese)
        {
            Zh=chinese;
            transient=false;
            try{
                Directory.CreateDirectory(Path.GetDirectoryName(preferences));
                File.WriteAllText(preferences,Zh?"zh-CN":"en");
            } catch {transient=true;}
            Build(true);
            (Zh?Chinese:English).Focus();
        }
        public void Choose()
        {
            if(Busy) return;
            try{
                string chosen=PickOpen();
                if(String.IsNullOrEmpty(chosen)) return;
                source=chosen; fallback=0; selected=0;
                Inspect();
            } catch {last="read";Build(false);}
        }
        async void Inspect()
        {
            Busy=true; Saved=false; last="readBusy"; Data=null;
            string encoding=encodings[fallback];
            Build(false);
            try{
                var result=await Task.Run(()=>Book.Read(source,encoding)).ConfigureAwait(false);
                await Dispatcher.InvokeAsync(()=>{Data=result;
                    if(!result.Ready) selected=result.Contacts.FindIndex(c=>!c.Ready);
                    Complete(result.Ready?"ready":"review");});
            }catch{Dispatcher.Invoke(new Action(()=>{source=null;Complete("read");}));}
        }
        public async void Export()
        {
            if(Busy || Data==null || !Data.Ready) return;
            try{
                var destination=PickSave();
                if(String.IsNullOrEmpty(destination)) return;
                Busy=true; Saved=false; last="writeBusy"; Build(true);
                await Task.Run(()=>Data.Save(destination)).ConfigureAwait(false);
                await Dispatcher.InvokeAsync(new Action(()=>{file=Path.GetFileName(destination);Saved=true;Complete("saved");}));
            }catch{Dispatcher.Invoke(new Action(()=>Complete("write")));}
        }
        void Complete(string status)
        {
            Busy=false; last=status; Build(true);
        }
        static SolidColorBrush BrushOf(string hex)
        {
            var b=(SolidColorBrush)new BrushConverter().ConvertFromString(hex);
            b.Freeze();
            return b;
        }
        internal static ImageSource Logo()
        {
            using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("app.ico")){
                var decoder=new IconBitmapDecoder(s,BitmapCreateOptions.None,BitmapCacheOption.OnLoad);
                return decoder.Frames.OrderByDescending(f=>f.PixelWidth).First();
            }
        }
        static Grid Columns(params double[] sizes)
        {
            var g=new Grid();
            foreach(double n in sizes) g.ColumnDefinitions.Add(new ColumnDefinition{Width=n==0?GridLength.Auto:n<0?new GridLength(-n,GridUnitType.Star):new GridLength(n)});
            return g;
        }
        static Grid Rows(params double[] sizes)
        {
            var g=new Grid();
            foreach(double n in sizes) g.RowDefinitions.Add(new RowDefinition{Height=n==0?GridLength.Auto:n<0?new GridLength(-n,GridUnitType.Star):new GridLength(n)});
            return g;
        }
        static void Put(Grid g,UIElement child,int col=0,int row=0)
        {
            SetColumn(child,col);SetRow(child,row);g.Children.Add(child);
        }
        static TextBlock Text(string value,double size=14,string color=Ink,bool bold=false,bool wrap=false)
        {
            return new TextBlock{Text=value,FontFamily=new FontFamily("Segoe UI, Microsoft YaHei UI"),
                FontSize=size,Foreground=BrushOf(color),FontWeight=bold?FontWeights.SemiBold:FontWeights.Normal,
                TextWrapping=wrap?TextWrapping.Wrap:TextWrapping.NoWrap,
                TextTrimming=wrap?TextTrimming.None:TextTrimming.CharacterEllipsis,
                VerticalAlignment=VerticalAlignment.Center};
        }
        static Border Box(UIElement child,string color,int radius=0,Thickness pad=default(Thickness))
        {
            return new Border{Child=child,Background=BrushOf(color),CornerRadius=new CornerRadius(radius),Padding=pad};
        }
        static Viewbox Symbol(string data,string color,double size)
        {
            var canvas=new Canvas{Width=24,Height=24};
            canvas.Children.Add(new System.Windows.Shapes.Path{Data=Geometry.Parse(data),Stroke=BrushOf(color),StrokeThickness=1.9,StrokeStartLineCap=PenLineCap.Round,StrokeEndLineCap=PenLineCap.Round,StrokeLineJoin=PenLineJoin.Round});
            return new Viewbox{Width=size,Height=size,Child=canvas,VerticalAlignment=VerticalAlignment.Center};
        }
        static FrameworkElement Label(string icon,string label,string color,double size=14,bool bold=false)
        {
            var row=Columns(0,-1);
            var mark=Symbol(icon,color,size+3);
            mark.Margin=new Thickness(0,0,8,0);
            Put(row,mark);Put(row,Text(label,size,color,bold),1);
            return row;
        }
        static void Accessible(DependencyObject c,string name){AutomationProperties.SetName(c,name);}
        static ControlTemplate Template(Type type,int radius,string hover,string selection)
        {
            var t=new ControlTemplate(type);
            var b=new FrameworkElementFactory(typeof(Border));
            b.Name="surface";
            b.SetValue(Border.CornerRadiusProperty,new CornerRadius(radius));
            b.SetValue(Border.BorderThicknessProperty,new Thickness(2));
            b.SetValue(Border.BorderBrushProperty,Brushes.Transparent);
            b.SetValue(Border.BackgroundProperty,new TemplateBindingExtension(Control.BackgroundProperty));
            b.SetValue(Border.PaddingProperty,new TemplateBindingExtension(Control.PaddingProperty));
            var p=new FrameworkElementFactory(typeof(ContentPresenter));
            p.SetValue(VerticalAlignmentProperty,VerticalAlignment.Center);
            p.SetValue(HorizontalAlignmentProperty,new TemplateBindingExtension(Control.HorizontalContentAlignmentProperty));
            b.AppendChild(p);
            t.VisualTree=b;
            var over=new Trigger{Property=IsMouseOverProperty,Value=true};
            over.Setters.Add(new Setter(Border.BackgroundProperty,BrushOf(hover),"surface"));
            t.Triggers.Add(over);
            var active=new Trigger{Property=type==typeof(Button)?Button.IsPressedProperty:ListBoxItem.IsSelectedProperty,Value=true};
            active.Setters.Add(new Setter(Border.BackgroundProperty,BrushOf(selection),"surface"));
            t.Triggers.Add(active);
            var focus=new Trigger{Property=IsKeyboardFocusedProperty,Value=true};
            focus.Setters.Add(new Setter(Border.BorderBrushProperty,BrushOf("#2676D9"),"surface"));
            t.Triggers.Add(focus);
            var disabled=new Trigger{Property=IsEnabledProperty,Value=false};
            disabled.Setters.Add(new Setter(Border.OpacityProperty,0.55,"surface"));
            t.Triggers.Add(disabled);
            return t;
        }
        Button ActionButton(string name,string title,string icon,Action action,int mode=0)
        {
            bool main=mode==1;
            string color=main?White:mode==2?Accent:Ink;
            double font=compact?13:14;
            var button=new Button{Name=name,Padding=new Thickness(compact?9:15,0,compact?9:15,0),
                Content=icon==null?(FrameworkElement)Text(title,font,color,true):Label(icon,title,color,font,true),
                Background=BrushOf(main?Accent:mode==2?White:mode==3?Tint:Paper),Height=compact?34:40,
                HorizontalContentAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center,
                Template=Template(typeof(Button),7,main?"#005664":"#CDE9ED",main?"#003E49":"#ADDBE1"),Cursor=Cursors.Hand};
            Accessible(button,title);
            button.Click+=(s,e)=>action();
            return button;
        }
        void Build(bool keep)
        {
            updating=true;
            double y=keep && details!=null?details.VerticalOffset:0;
            int first=List==null?0:List.SelectedIndex;
            if(keep && first>=0) selected=first;
            Children.Clear();
            Language=System.Windows.Markup.XmlLanguage.GetLanguage(Zh?"zh-CN":"en");
            var layout=Rows(compact?54:74,-1,0);
            Children.Add(layout);
            Open=ActionButton("Open",Data==null?L("Open a VCF file","打开 VCF 文件"):L("Open VCF","打开 VCF"),Folder,Choose,Data==null?1:3);
            Open.IsEnabled=!Busy;
            Open.ToolTip="Ctrl+O";
            SaveCopy=ActionButton("SaveCopy",L("Save v3.0 copy","另存 3.0 副本"),Save,Export,1);
            SaveCopy.IsEnabled=!Busy && Data!=null && Data.Ready;
            SaveCopy.ToolTip="Ctrl+S";
            English=ActionButton("English","English",null,()=>Switch(false),Zh?0:2);
            Chinese=ActionButton("Chinese","简体中文",null,()=>Switch(true),Zh?2:0);
            var language=Columns(0,0);
            Put(language,English); Put(language,Chinese,1);
            var header=Columns(0,0,-1,0,0);
            var logo=new Image{Source=Logo(),Width=compact?32:42,Height=compact?32:42,Margin=new Thickness(0,0,10,0)};
            Put(header,logo);
            Put(header,Text("LXCardWeft",compact?17:21,Ink,true),1);
            if(!compact){
                var note=Label(Lock,L("Local processing","仅本机处理"),Muted,13);
                note.HorizontalAlignment=HorizontalAlignment.Right;
                note.Margin=new Thickness(0,0,24,0);
                Put(header,note,2);
            }
            var lang=Box(language,Paper,9,new Thickness(3));
            lang.VerticalAlignment=VerticalAlignment.Center;
            Put(header,lang,3);
            if(Data!=null){Open.Margin=new Thickness(compact?10:20,0,0,0);Put(header,Open,4);}
            int edge=compact?12:26;
            var bar=Box(header,White,0,new Thickness(edge,0,edge,0));
            bar.BorderBrush=BrushOf(LineColor);bar.BorderThickness=new Thickness(0,0,0,1);
            Put(layout,bar);
            List=new ListBox();
            EncodingChoice=new ComboBox();
            details=null;
            if(Data==null) Put(layout,Welcome(),0,1);
            else {
                Put(layout,Review(),0,1);
                if(keep && y>0) details.ScrollToVerticalOffset(y);
            }
            Put(layout,Footer(),0,2);
            updating=false;
        }
        static Viewbox Illustration()
        {
            var c=new Canvas{Width=360,Height=294};
            Action<string,string,string,double> path=(d,fill,stroke,w)=>
                c.Children.Add(new System.Windows.Shapes.Path{Data=Geometry.Parse(d),Fill=fill==null?null:BrushOf(fill),Stroke=stroke==null?null:BrushOf(stroke),StrokeThickness=w,StrokeLineJoin=PenLineJoin.Round,StrokeStartLineCap=PenLineCap.Round,StrokeEndLineCap=PenLineCap.Round});
            path("M45,116 L45,59 Q45,45 59,45 H92 L102,33 H149 L159,45 H277 Q291,45 291,59 V112 Z","#A0DBDC",null,0);
            path("M35,138 L35,85 Q35,72 48,72 H156 L166,60 H210 L220,72 H290 Q303,72 303,85 V142 Z","#38ADA9",null,0);
            path("M25,115 Q25,99 41,99 H204 L216,85 H263 L275,99 H299 Q315,99 315,115 V225 Q315,241 299,241 H41 Q25,241 25,225 Z",White,Accent,4);
            path("M98,126 A23,23 0 1 1 97.98,126 M55,211 Q58,175 98,175 Q138,175 141,211 Z",Tint,null,0);
            path("M98,126 A23,23 0 1 1 97.98,126 M55,211 Q58,175 98,175 Q138,175 141,211 Z",null,Accent,4);
            path("M170,136 H265",null,Accent,8);
            path("M170,160 H213 M170,184 H252 M170,208 H207",null,"#ABC6D1",7);
            path("M283,227 L325,266",null,Ink,19);
            path("M264,162 A42,42 0 1 1 263.98,162",Tint,Ink,7);
            path("M244,204 L258,218 L283,191",null,Accent,8);
            return new Viewbox{Child=c,Stretch=Stretch.Uniform,MaxWidth=392,MaxHeight=314};
        }
        UIElement Welcome()
        {
            var content=Columns(-1.25,-1);
            content.MaxWidth=950;
            content.Margin=new Thickness(compact?22:54,compact?4:16,compact?22:54,compact?4:16);
            var intro=new StackPanel{VerticalAlignment=VerticalAlignment.Center};
            intro.Children.Add(Text(L("CONTACT IMPORT CHECK","旧通讯录导入体检"),compact?12:14,Accent,true));
            var title=Text(L("Check an old\naddress book","检查旧通讯录"),compact?27:44,Ink,true,true);
            title.LineHeight=compact?34:53;
            title.Margin=new Thickness(0,compact?6:12,0,compact?6:16);
            intro.Children.Add(title);
            var description=Text(L("Review names, phone numbers, photos and text encoding before saving a vCard 3.0 copy.","逐条核对姓名、号码、照片和文字编码，预览后另存为 vCard 3.0 副本。"),compact?14:18,Muted,false,true);
            description.LineHeight=compact?20:28;
            description.MaxWidth=414;
            description.HorizontalAlignment=HorizontalAlignment.Left;
            intro.Children.Add(description);
            Open.HorizontalAlignment=HorizontalAlignment.Left;
            Open.Margin=new Thickness(0,compact?13:28,0,0);
            Open.Height=compact?38:48;
            Open.MinWidth=compact?154:192;
            intro.Children.Add(Open);
            var formats=Text(L("Supports vCard 2.1 and 3.0","支持 vCard 2.1 和 3.0"),compact?12:14,Muted);
            formats.Margin=new Thickness(0,compact?6:12,0,0);intro.Children.Add(formats);
            Put(content,intro);Put(content,Illustration(),1);
            var scroll=new ScrollViewer{Content=content,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,VerticalContentAlignment=VerticalAlignment.Center};
            Accessible(scroll,L("Getting started","开始使用"));
            return scroll;
        }
        UIElement Review()
        {
            var area=Rows(0,-1);
            var tools=Columns(-1,0,0);
            var filename=Text(Path.GetFileName(source),compact?14:16,Ink,true);
            filename.ToolTip=filename.Text;
            filename.Margin=new Thickness(0,0,12,0);
            Put(tools,filename);
            var hint=L("Default text encoding","未标注时使用的编码");
            var selector=Text(hint,compact?12:14,Muted);
            selector.Margin=new Thickness(0,0,10,0);
            Put(tools,selector,1);
            EncodingChoice.ItemsSource=encodings;
            EncodingChoice.SelectedIndex=fallback;
            EncodingChoice.Height=32; EncodingChoice.Width=134; EncodingChoice.FontSize=14;
            EncodingChoice.Foreground=BrushOf(Ink);EncodingChoice.VerticalContentAlignment=VerticalAlignment.Center;
            EncodingChoice.ToolTip=L("If names look wrong, try the original file’s encoding. Marked fields keep their own encoding.","姓名乱码时可尝试原文件的编码。已声明编码的字段不受影响。");
            Accessible(EncodingChoice,hint);
            EncodingChoice.IsEnabled=!Busy;
            EncodingChoice.SelectionChanged+=(s,e)=>{
                if(updating || Busy || EncodingChoice.SelectedIndex<0 || fallback==EncodingChoice.SelectedIndex) return;
                fallback=EncodingChoice.SelectedIndex;
                Inspect();
            };
            Put(tools,EncodingChoice,2);
            int gap=compact?10:22;
            tools.Margin=new Thickness(gap,compact?5:12,gap,compact?5:12);
            Put(area,tools);
            var workspace=Columns(compact?180:258,-1);
            var rail=Rows(0,-1);
            var count=Text(L("Contacts","联系人")+"  "+Data.Contacts.Count,compact?14:16,Ink,true);
            count.Margin=new Thickness(14,compact?9:16,10,compact?8:14);
            var railTop=new StackPanel();
            railTop.Children.Add(count);
            if(Data.Contacts.Any(c=>!c.Ready)){
                var find=ActionButton("NextProblem",L("Next issue","定位问题"),Warn,NextProblem,3);
                find.Margin=new Thickness(9,0,9,6);
                railTop.Children.Add(find);
            }
            Put(rail,railTop);
            List.BorderThickness=new Thickness(0);
            List.Background=Brushes.Transparent;
            List.Padding=new Thickness(0);
            List.Margin=new Thickness(5,0,5,5);
            List.HorizontalContentAlignment=HorizontalAlignment.Stretch;
            ScrollViewer.SetHorizontalScrollBarVisibility(List,ScrollBarVisibility.Disabled);
            Accessible(List,L("Contacts","联系人"));
            int i=0;
            var style=Template(typeof(ListBoxItem),8,"#EDF5F6",Tint);
            foreach(var c in Data.Contacts){
                i++;
                string name=NameOf(c,i);
                var item=Columns(0,-1);
                string icon=c.Ready?Person:Warn, fill=c.Ready?White:Cream;
                var tile=Box(Symbol(icon,c.Ready?Accent:Rust,compact?16:19),fill,18);
                tile.Width=tile.Height=compact?26:34;
                tile.VerticalAlignment=VerticalAlignment.Center;
                tile.Margin=new Thickness(0,0,compact?6:10,0);
                Put(item,tile);
                var content=new StackPanel();
                var caption=Text(name,compact?13:15,Ink,true);
                caption.ToolTip=name;
                content.Children.Add(caption);
                string status=c.Ready?(c.Phones==0?L("No phone number","无号码"):L("Phones  "+c.Phones,"号码  "+c.Phones)):L("Needs review","需要检查");
                var sub=Text(status,compact?12:13,c.Ready?Muted:Rust);
                sub.Margin=new Thickness(0,3,0,0);
                content.Children.Add(sub);Put(item,content,1);
                var entry=new ListBoxItem{Content=item,Template=style,HorizontalContentAlignment=HorizontalAlignment.Stretch,Padding=new Thickness(compact?4:9,compact?5:9,compact?4:9,compact?5:9)};
                Accessible(entry,name+"  "+status);
                List.Items.Add(entry);
            }
            List.SelectedIndex=Math.Max(0,Math.Min(selected,List.Items.Count-1));
            var current=List;
            current.SizeChanged+=(s,e)=>{
                if(current.SelectedIndex>=0)
                    Reveal(current);
            };
            Put(rail,List,0,1);
            var left=Box(rail,White,12);left.Margin=new Thickness(0,0,compact?8:16,0);
            Put(workspace,left);
            pane=Rows(0,0,-1);
            Put(workspace,pane,1);
            List.SelectionChanged+=(s,e)=>{if(!updating && List.SelectedIndex>=0){selected=List.SelectedIndex;ShowFields();}};
            ShowFields();
            workspace.Margin=new Thickness(gap,0,gap,compact?7:14);
            Put(area,workspace,0,1);
            return area;
        }
        static ScrollViewer Scroller(DependencyObject node)
        {
            var viewer=node as ScrollViewer;
            if(viewer!=null) return viewer;
            for(int i=0;i<VisualTreeHelper.GetChildrenCount(node);i++){
                viewer=Scroller(VisualTreeHelper.GetChild(node,i));
                if(viewer!=null) return viewer;
            }
            return null;
        }
        static void Reveal(ListBox list)
        {
            var scroller=Scroller(list);
            if(scroller==null || list.SelectedIndex<0) return;
            if(list.SelectedIndex<scroller.VerticalOffset || list.SelectedIndex+1>scroller.VerticalOffset+scroller.ViewportHeight)
                scroller.ScrollToVerticalOffset(list.SelectedIndex);
        }
        void NextProblem()
        {
            int count=Data.Contacts.Count;
            for(int i=1;i<=count;i++){
                int j=(List.SelectedIndex+i)%count;
                if(Data.Contacts[j].Ready) continue;
                List.SelectedIndex=j;
                Reveal(List);
                details.ScrollToTop();
                break;
            }
        }
        string NameOf(Contact c,int index)
        {
            return String.IsNullOrEmpty(c.Name)?L("Contact ","联系人 ")+index:c.Name;
        }
        void ShowFields()
        {
            pane.Children.Clear();
            var c=Data.Contacts[List.SelectedIndex];
            var heading=Columns(-1,0);
            string title=NameOf(c,List.SelectedIndex+1);
            var name=Text(title,compact?17:23,Ink,true);
            name.ToolTip=title; name.Margin=new Thickness(0,0,8,0);
            Put(heading,name);
            string counts=L("Fields  ","字段  ")+c.Before+(c.Ready?" → "+c.After:L("  ·  Blocked","  ·  已阻止"));
            Put(heading,Text(counts,compact?13:15,c.Ready?Accent:Rust,true),1);
            heading.Margin=new Thickness(4,compact?0:6,6,compact?5:13);
            Put(pane,heading);
            var labels=Columns(-1,compact?24:38,-1);
            Put(labels,Text(L("Source","原字段")+(c.Version=="2.1" || c.Version=="3.0"?"  ·  vCard "+c.Version:""),compact?12:14,Muted,true));
            Put(labels,Symbol(Arrow,Muted,16),1);
            Put(labels,Text(L("Preview  ·  vCard 3.0","转换预览  ·  vCard 3.0"),compact?12:14,Accent,true),2);
            labels.Margin=new Thickness(12,0,12,compact?5:9);
            Put(pane,labels,0,1);
            var stack=new StackPanel();
            foreach(var f in c.Fields.OrderBy(f=>f.Code=="")) stack.Children.Add(FieldRow(f));
            details=new ScrollViewer{Content=stack,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
            Accessible(details,L("Field comparison","字段对照"));
            Put(pane,details,0,2);
        }
        string FieldName(string id)
        {
            switch(id){
                case "N":return L("Structured name","结构化姓名");
                case "FN":return L("Display name","显示姓名");
                case "TEL":return L("Phone","电话号码");
                case "PHOTO":return L("Photo","照片");
                case "ADR":return L("Address","地址");
                case "EMAIL":return L("Email","电子邮件");
                case "ORG":return L("Organization","单位");
                case "NOTE":return L("Note","备注");
                default:return id.Length>14?id.Substring(0,13)+"…":id;
            }
        }
        FrameworkElement FieldRow(Field f)
        {
            bool bad=f.Code!="", added=f.Added, changed=f.Changed;
            var block=Rows(0,0);
            var heading=Columns(0,-1,0);
            string icon=f.Id=="TEL"?Phone:f.Id=="PHOTO"?Photo:f.Id=="N" || f.Id=="FN"?Person:Lines;
            Put(heading,Label(icon,FieldName(f.Id),bad?Rust:Ink,compact?12:14,true));
            string meta=(f.Line>0?L("Line ","第 ")+f.Line+L(""," 行"):"")+(f.EncodingName==""?"":"  ·  "+f.EncodingName);
            var info=Text(meta,12,Muted);info.Margin=new Thickness(12,0,6,0);Put(heading,info,1);
            string state=bad?L("Check field","需检查"):added?L("Added","已补齐"):changed?L("Converted","已转换"):L("Unchanged","未改动");
            Put(heading,Text(state,12,bad?Rust:changed?Accent:Muted,true),2);
            heading.Margin=new Thickness(0,0,0,compact?4:7);
            Put(block,heading);
            var compare=Columns(-1,compact?24:38,-1);
            string before=added?L("Missing","缺失"):f.From;
            string after=bad?Reason(f.Code):f.Id=="PHOTO"?f.Header+":"+f.Value:f.To;
            var original=Text(before,compact?13:14,Muted,false,true);
            var next=Text(after,compact?13:14,bad?Rust:changed?Blue:Ink,changed,true);
            original.VerticalAlignment=next.VerticalAlignment=VerticalAlignment.Top;
            Put(compare,original);
            Put(compare,Symbol(bad?Warn:Arrow,bad?Rust:changed?Accent:Muted,compact?14:17),1);
            Put(compare,next,2);
            Put(block,compare,0,1);
            int p=compact?8:12;
            var box=Box(block,bad?Cream:changed?"#E1F5F6":White,9,new Thickness(p,p-1,p,p));
            box.Margin=new Thickness(0,0,2,compact?5:8);
            return box;
        }
        string Reason(string error)
        {
            switch(error){
                case "structure":return L("Check BEGIN:VCARD and END:VCARD on separate lines.","请检查单独成行的 BEGIN:VCARD 与 END:VCARD。");
                case "version":return L("Use exactly one VERSION line, 2.1 or 3.0.","请只保留一行 VERSION，版本为 2.1 或 3.0。");
                case "name":return L("Add a nonempty, single-line name (N or FN).","请补全单行姓名（N 或 FN）。");
                case "duplicate":return L("Check for a duplicate name field.","请检查重复的姓名字段。");
                case "phone":return L("Check the number and its separators. Keep one number per TEL.","检查号码及分隔符，每个 TEL 只保留一个号码。");
                case "picture":return L("Check the embedded JPEG or PNG. Its bytes, type or size failed validation.","请检查内嵌 JPEG 或 PNG。数据、格式或大小未通过验证。");
                case "decode":return L("Cannot decode. Check CHARSET or change the encoding for unmarked text.","无法解码。请核对 CHARSET 或调整未标注文本的编码。");
                case "charset":return L("Unsupported CHARSET. Re-export the source as UTF-8.","不支持此 CHARSET。请将源通讯录重新导出为 UTF-8。");
                case "qp":return L("Check quoted-printable escapes and soft line breaks.","请检查 Quoted-Printable 转义和软换行。");
                case "encoding":return L("Unsupported transfer encoding. Try a UTF-8 export.","不支持此传输编码。请尝试导出为 UTF-8。");
                case "external":return L("External resources and entities are blocked. Embed photos as Base64.","禁止外部资源和实体。照片请用 Base64 内嵌。");
                case "limit":return L("Size limit exceeded. Split the file or shorten the field.","超过大小限制。请拆分文件或缩短字段。");
                case "roundtrip":return L("Reopening changed the preview. Check the source before retrying.","重新读取结果与预览不一致。请检查原始数据。");
                case "unsupported":return L("Unsupported property. Use a simpler address book export.","不支持该属性。请尝试简化格式后重新导出。");
                default:return L("Check the property name, parameters and value.","请检查字段名、参数和值。");
            }
        }
        UIElement Footer()
        {
            var row=Columns(-1,0);
            bool error=last=="read" || last=="write" || last=="review";
            string message;
            switch(last){
                case "readBusy":message=L("Checking contacts…","正在检查联系人…");break;
                case "writeBusy":message=L("Saving the copy…","正在另存副本…");break;
                case "read":message=L("Cannot read this file. Open a local .vcf up to 16 MiB with at most 5,000 contacts.","无法读取。请打开不超过 16 MiB、最多 5,000 人的本机 .vcf 文件。");break;
                case "write":message=L("Copy not saved. Use a new .vcf name in a writable local folder.","未保存。请在可写的本机文件夹中使用新的 .vcf 文件名。");break;
                case "review":message=String.Format(L("Blocked contacts  ·  {0}     Fix marked fields in a duplicate, then reopen.","有 {0} 条联系人记录未通过。请在副本中核对标记字段后重新打开。"),Data.Contacts.Count(c=>!c.Ready));break;
                case "ready":message=String.Format(L("{0} contacts   ·   {1} → {2} fields   ·   UTF-8","共 {0} 人   ·   {1} → {2} 个字段   ·   UTF-8"),Data.Contacts.Count,Data.SourceCount,Data.TargetCount);break;
                case "saved":message=L("Saved a new copy  ·  ","已另存副本  ·  ")+file;break;
                default:message=L("Files stay on this device. The original is never overwritten.","文件仅在本机处理，原件不会被覆盖。");break;
            }
            var content=Columns(0,-1);
            string color=error?Rust:Data==null?Muted:Green;
            var icon=Symbol(error?Warn:Data==null?Lock:Check,color,18);
            icon.Margin=new Thickness(0,0,10,0);Put(content,icon);
            var note=Text(message+(transient?L("   Language for this session only.","   语言仅本次生效。"):""),compact?13:14,color,Data!=null,!Saved);
            note.ToolTip=note.Text;
            AutomationProperties.SetLiveSetting(note,AutomationLiveSetting.Polite);
            Put(content,note,1);
            content.Margin=new Thickness(0,0,10,0);
            Put(row,content);
            if(Data!=null) Put(row,SaveCopy,1);
            var footer=Box(row,error?Cream:White,0,new Thickness(compact?12:26,compact?7:16,compact?12:26,compact?7:16));
            footer.BorderBrush=BrushOf(LineColor);footer.BorderThickness=new Thickness(0,1,0,0);
            footer.MinHeight=compact?42:62;
            return footer;
        }
    }
}
