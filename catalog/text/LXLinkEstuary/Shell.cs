using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Markup;
using System.Windows.Shapes;
using Path = System.IO.Path;
using LinePath = System.Windows.Shapes.Path;

[assembly: AssemblyTitle("LXLinkEstuary")]
[assembly: AssemblyDescription("Review wiki links and save Markdown copies")]
[assembly: AssemblyCompany("xytlx")]
[assembly: AssemblyProduct("LXLinkEstuary")]
[assembly: AssemblyCopyright("Copyright (c) 2026 xytlx")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]

namespace Estuary
{
    public sealed class EntryView
    {
        public Row Link;
        public bool Zh;
        public string Literal { get { return Link.Literal; } }
        public string Position { get { return Link.Source+"  ·  "+Link.Line; } }
        public string Label { get { return Engine.Caption(Link.State,Zh); } }
        public string Spoken { get { return Literal+"   "+Position+"   "+Label; } }
        public string Ink { get {
            return new[]{"#23604C","#A02C1F","#824707","#594678"}[(int)Link.State];
        }}
        public string Symbol { get {
            switch (Link.State) {
                case Status.Ready: return "M2 8 L6 12 L14 3";
                case Status.Conflict: return "M2 8 H5 L10 3 H14 M5 8 L10 13 H14";
                case Status.Missing: return "M3 3 L13 13 M3 13 L13 3";
                default: return "M1 8 L8 1 L15 8 L8 15 Z M8 5 V9 M8 10 V11";
            }
        }}
    }

    public sealed class Shell : Window
    {
        public bool Zh { get; private set; }
        public bool Busy { get; private set; }
        public bool Persisted { get; private set; }
        public Book Current { get; private set; }
        public Problem Error { get; private set; }
        public string Output { get; private set; }

        readonly Func<bool,string> picker;
        readonly string preference;
        readonly Grid view;
        readonly ListBox results;
        readonly TreeView notes;
        readonly string[] tabs={"FilterAll","FilterReady","FilterMissing","FilterConflict","FilterReview"};
        int filter;
        bool updating, saving, closed;
        string subset="";
        TreeViewItem all;

        [STAThread]
        public static void Main()
        {
            var app=new Application();
            string data=Environment.GetEnvironmentVariable("LOCALAPPDATA");
            app.Run(new Shell(String.IsNullOrEmpty(data) ? null : Path.Combine(data,"LXLinkEstuary","language.txt"),null));
        }

        public Shell(string setting, Func<bool,string> folderPicker)
        {
            preference=setting;
            Persisted=true;
            try {
                if (!String.IsNullOrEmpty(preference) && File.Exists(preference)) {
                    Engine.LocalFolder(Path.GetDirectoryName(preference));
                    if ((File.GetAttributes(preference)&FileAttributes.ReparsePoint)==0 && new FileInfo(preference).Length<32)
                        Zh=File.ReadAllText(preference)=="zh-CN";
                }
            } catch { Zh=false; }
            picker=folderPicker??PickFolder;
            WindowStartupLocation=WindowStartupLocation.CenterScreen;
            MinWidth=636; MinHeight=420;
            Width=Math.Min(1140,SystemParameters.WorkArea.Width);
            Height=Math.Min(770,SystemParameters.WorkArea.Height);
            if (SystemParameters.WorkArea.Height<600) WindowState=WindowState.Maximized;
            using (var stream=typeof(Shell).Assembly.GetManifestResourceStream("Window.xaml"))
                view=(Grid)XamlReader.Load(stream);
            Content=view;
            results=Find<ListBox>("Results");
            notes=Find<TreeView>("Notes");
            results.LayoutUpdated+=(s,e)=>{
                if (!results.IsVisible) return;
                var item=results.ItemContainerGenerator.ContainerFromItem(results.SelectedItem) as ListBoxItem;
                double extra=item==null?0:results.ActualWidth-item.ActualWidth;
                var columns=Find<Grid>("Columns");
                if (extra>=0 && extra<40 && Math.Abs(columns.Margin.Right-16-extra)>0.5)
                    columns.Margin=new Thickness(21,0,16+extra,0);
            };
            DrawLogo();
            DrawContours();
            Button("English").Click+=(s,e)=>Choose(false);
            Button("Chinese").Click+=(s,e)=>Choose(true);
            Button("Open").Click+=Open;
            Button("Rescan").Click+=(s,e)=>Run(false,true);
            Button("Pick").Click+=Open;
            Button("Save").Click+=Save;
            for (int i=0;i<tabs.Length;i++) {
                int index=i;
                Button(tabs[i]).Click+=(s,e)=>{ filter=index; Refresh(null); };
            }
            notes.SelectedItemChanged+=(s,e)=>{
                if (updating || notes.SelectedItem==null) return;
                subset=(string)((TreeViewItem)notes.SelectedItem).Tag;
                Refresh(null);
            };
            results.SelectionChanged+=(s,e)=>{ if (!updating) InspectRow(); };
            Closing+=(s,e)=>{ if (Busy && saving) e.Cancel=true; };
            Closed+=(s,e)=>closed=true;
            view.SizeChanged+=(s,e)=>Fit();
            Localize();
        }

        T Find<T>(string name) where T:class { return (T)view.FindName(name); }
        TextBlock Text(string name) { return Find<TextBlock>(name); }
        Button Button(string name) { return Find<Button>(name); }
        string Say(string en,string cn) { return Zh ? cn : en; }
        static Brush Color(string hex) { return (Brush)new BrushConverter().ConvertFromString(hex); }

        void DrawLogo()
        {
            var doc=new System.Xml.XmlDocument();
            using (var svg=typeof(Shell).Assembly.GetManifestResourceStream("icon.svg")) doc.Load(svg);
            var group=new DrawingGroup();
            foreach (System.Xml.XmlElement shape in doc.GetElementsByTagName("path"))
                group.Children.Add(new GeometryDrawing(Color(shape.GetAttribute("fill")),null,Geometry.Parse(shape.GetAttribute("d"))));
            var logo=new DrawingImage(group);
            logo.Freeze();
            Find<Image>("Logo").Source=logo;
            Icon=logo;
        }

        void DrawContours()
        {
            var canvas=Find<Canvas>("Contours");
            var ink=Color("#DED0B7");
            for (int ring=0;ring<11;ring++) {
                var line=new Polyline { Stroke=ink,StrokeThickness=1 };
                for (int a=0;a<=360;a+=2) {
                    double t=a*Math.PI/180, r=100+ring*6.2+14*Math.Sin(3*t+.18*ring)+7*Math.Sin(6*t);
                    line.Points.Add(new Point(231+1.23*r*Math.Cos(t),192+r*Math.Sin(t)));
                }
                canvas.Children.Add(line);
            }
        }

        void Fit()
        {
            bool shortView=view.ActualHeight<578;
            bool narrow=view.ActualWidth<930;
            bool small=shortView || narrow;
            Find<Border>("Top").Padding=small ? new Thickness(14,5,14,5) : new Thickness(26,14,26,14);
            Text("Subtitle").Visibility=narrow?Visibility.Collapsed:Visibility.Visible;
            Find<Grid>("Welcome").Margin=new Thickness(small ? 22 : 62,0,small ? 22 : 62,0);
            Text("Headline").FontSize=small?32:50;
            Text("Headline").Margin=new Thickness(0,small?6:14,0,small?10:16);
            Text("Summary").FontSize=small?14:17;
            Text("Summary").LineHeight=small?20:26;
            Button("Pick").Margin=new Thickness(-3,small?10:24,0,0);
            Find<Border>("Help").Visibility=shortView?Visibility.Collapsed:Visibility.Visible;
            Find<DockPanel>("Toolbar").Margin=small?new Thickness(14,4,12,4):new Thickness(24,13,24,13);
            Text("BookName").FontSize=small?17:23;
            Find<ColumnDefinition>("Rail").Width=new GridLength(narrow?Math.Min(214,view.ActualWidth*.31):Math.Min(258,view.ActualWidth*.225));
            Find<RowDefinition>("InspectorHeight").Height=new GridLength(shortView ? Math.Max(108,view.ActualHeight*.24) : Math.Min(188,view.ActualHeight*.24));
            Find<WrapPanel>("Tabs").Margin=small?new Thickness(2,0,0,0):new Thickness(14,7,0,7);
            foreach (string tab in tabs) {
                Button(tab).Padding=narrow?new Thickness(4,4,4,4):new Thickness(10,6,10,6);
                Button(tab).FontSize=narrow?12:13;
            }
            Find<Grid>("Columns").Height=small?23:34;
            Text("DetailsTitle").Visibility=shortView?Visibility.Collapsed:Visibility.Visible;
            Find<StackPanel>("Details").Margin=small?new Thickness(12,2,10,2):new Thickness(22,16,20,15);
            Find<Border>("Foot").Padding=small?new Thickness(12,5,12,5):new Thickness(23,10,23,10);
            Find<ScrollViewer>("MessageScroll").MaxHeight=shortView ? 35 : 52;
        }

        void Choose(bool zh)
        {
            Zh=zh;
            try {
                string directory=Path.GetDirectoryName(preference);
                if (!Directory.Exists(directory)) {
                    Engine.LocalFolder(Path.GetDirectoryName(directory));
                    Directory.CreateDirectory(directory);
                }
                Engine.LocalFolder(directory);
                if (File.Exists(preference) && (File.GetAttributes(preference)&FileAttributes.ReparsePoint)!=0)
                    throw new IOException();
                string temp=Path.Combine(directory,Guid.NewGuid().ToString("N")+".tmp");
                using (var writer=new StreamWriter(new FileStream(temp,FileMode.CreateNew,FileAccess.Write)))
                    writer.Write(zh?"zh-CN":"en");
                if (File.Exists(preference)) File.Replace(temp,preference,null);
                else File.Move(temp,preference);
                Persisted=true;
            } catch { Persisted=false; }
            Localize();
        }

        void Highlight(Button b,bool active,bool dark)
        {
            b.Background=active ? Color(dark?"#313A32":"#F6DDCF") : Brushes.Transparent;
            b.Foreground=active ? Color(dark?"#FFFFFF":"#8C2B1B") : Color("#464A41");
            AutomationProperties.SetItemStatus(b,active?Say("Selected","已选中"):"");
        }
        void SetAction(string key,string label)
        {
            var b=Button(key);
            if (key=="Pick" || key=="Save") Text(key+"Text").Text=label;
            else b.Content=label;
            AutomationProperties.SetName(b,label);
        }

        void Localize()
        {
            view.Language=XmlLanguage.GetLanguage(Zh?"zh-CN":"en");
            Text("Subtitle").Text=Say("Markdown link checker","Markdown 链接检查");
            Title="LXLinkEstuary  ·  "+Text("Subtitle").Text;
            SetAction("English","English"); SetAction("Chinese","简体中文");
            Highlight(Button("English"),!Zh,true); Highlight(Button("Chinese"),Zh,true);
            Text("Kicker").Text=Say("[[  WIKI LINKS  ]]","[[  双括号链接  ]]");
            Text("Headline").Text=Say("Check your\nnote links.","检查笔记链接");
            Text("Summary").Text=Say("Find missing notes and name conflicts. Turn unique matches into relative Markdown links in a separate copy.",
                "找出缺失目标和重名笔记。只在新副本中，把唯一匹配的链接转换为 Markdown 相对链接。");
            SetAction("Pick",Say("Choose notes folder","选择笔记文件夹"));
            Text("Step1").Text=Say("01     Scan a folder","01     扫描文件夹");
            Text("Step2").Text=Say("02     Review matches","02     核对匹配结果");
            Text("Step3").Text=Say("03     Save a copy","03     另存副本");
            Text("Hint1").Text=Say("Select a local folder of UTF-8 .md notes. Subfolders are included.","选择本机 UTF-8 编码的 .md 笔记文件夹，包含子文件夹。");
            Text("Hint2").Text=Say("Select a link to see its source line and possible destinations.","选择链接，查看来源行号、候选路径和保留原因。");
            Text("Hint3").Text=Say("Get all .md notes and a text report. Uncertain links stay as written.","另存全部 .md 笔记和文本报告，无法确认的链接保持原样。");
            SetAction("Rescan",Say("Rescan","重新扫描"));
            SetAction("Open",Say("Change folder","更换文件夹"));
            SetAction("Save",Say("Save a copy","另存副本"));
            Button("Save").ToolTip=Say("Save all .md notes and report.txt outside the original folder. Filters only affect this view.",
                "将全部 .md 笔记和 report.txt 保存到原文件夹外。筛选仅影响当前视图。");
            Text("TreeHeading").Text=Say("SOURCE NOTES","来源笔记");
            Text("LinkTitle").Text=Say("Wiki link","双括号链接");
            Text("SourceTitle").Text=Say("Source  ·  Line","来源  ·  行号");
            Text("StatusTitle").Text=Say("Status","状态");
            AutomationProperties.SetName(notes,Text("TreeHeading").Text);
            AutomationProperties.SetName(results,Say("Links and matches","链接与匹配结果"));
            AutomationProperties.SetName(Find<ScrollViewer>("DetailsScroll"),Say("Link details","链接详情"));
            if (Current!=null) {
                Header(all,Say("All notes","全部笔记"),true);
                var scroll=Find<ScrollViewer>("DetailsScroll");
                var rowScroll=ChildScroll(results);
                double listOffset=rowScroll==null ? 0 : rowScroll.VerticalOffset;
                double offset=scroll.VerticalOffset;
                var entry=results.SelectedItem as EntryView;
                Refresh(entry==null?null:entry.Link);
                scroll.UpdateLayout();
                scroll.ScrollToVerticalOffset(offset);
                if (rowScroll!=null) rowScroll.ScrollToVerticalOffset(listOffset);
            }
            Feedback();
        }

        static ScrollViewer ChildScroll(DependencyObject parent)
        {
            for(int i=0;i<VisualTreeHelper.GetChildrenCount(parent);i++) {
                var child=VisualTreeHelper.GetChild(parent,i);
                var found=child as ScrollViewer ?? ChildScroll(child);
                if (found!=null) return found;
            }
            return null;
        }

        string PickFolder(bool save)
        {
            using (var dialog=new System.Windows.Forms.FolderBrowserDialog()) {
                dialog.Description=save ? Say("Choose a destination outside your notes folder. A new folder will contain all .md notes and report.txt.",
                    "请选择原笔记文件夹以外的位置。程序会新建文件夹，保存全部 .md 笔记和 report.txt。")
                    : Say("Choose a local folder of UTF-8 .md notes.","请选择本机 UTF-8 编码的 .md 笔记文件夹。");
                dialog.ShowNewFolderButton=false;
                return dialog.ShowDialog(new DialogOwner(this))==System.Windows.Forms.DialogResult.OK ? dialog.SelectedPath : null;
            }
        }
        sealed class DialogOwner : System.Windows.Forms.IWin32Window
        {
            public IntPtr Handle {get;private set;}
            public DialogOwner(Window window) { Handle=new System.Windows.Interop.WindowInteropHelper(window).Handle; }
        }

        void Open(object sender,RoutedEventArgs e) { Run(false); }
        void Save(object sender,RoutedEventArgs e) { Run(true); }

        async void Run(bool write,bool repeat=false)
        {
            if (Busy) return;
            try {
                string path=repeat ? Current.Root : picker(write);
                if (String.IsNullOrEmpty(path)) return;
                Error=null; Output=null; Busy=true; saving=write;
                Feedback();
                if (write) {
                    bool lang=Zh;
                    Output=await Task.Run(()=>Engine.Export(Current,path,lang));
                } else {
                    Book b=await Task.Run(()=>Engine.Scan(path));
                    if (closed) return;
                    Current=b;
                    Find<Grid>("Welcome").Visibility=Visibility.Collapsed;
                    Find<Grid>("Desk").Visibility=Visibility.Visible;
                    Populate();
                }
            } catch (Problem ex) { Error=ex; }
            catch (Exception) { Error=new Problem(write?"write":"read"); }
            finally {
                Busy=false; saving=false;
                if (!closed) Feedback();
            }
        }

        void Feedback()
        {
            foreach(string key in new[]{"Pick","Open","Save","Rescan"}) Button(key).IsEnabled=!Busy;
            var message=Text("Message");
            var symbol=Find<LinePath>("Signal");
            string status,ink="#4D554D",bg="#F3EFE5";
            string path="M3 8 V6 A5 5 0 0 1 13 6 V8 M1 8 H15 V17 H1 Z M8 11 V14";
            if (Busy) {
                status=saving ? Say("Checking originals and saving a copy…","正在复核原件并保存副本…") : Say("Reading notes and checking links…","正在读取笔记并检查链接…");
                path="M1 3 H15 M1 9 H11 M1 15 H6";
            } else if (Error!=null) {
                status=Error.Describe(Zh); ink="#912817"; bg="#FFE4D8";
                path="M8 1 L16 16 H0 Z M8 6 V11 M8 12 V14";
            } else if (Output!=null) {
                status=Say("Saved all notes and report.txt in ","全部笔记和 report.txt 已保存至 ")+Path.GetFileName(Output);
                ink="#215443"; bg="#E0EFE4"; path="M1 8 L6 13 L16 2";
            } else status=Current==null ?
                Say("Offline  ·  Your original notes stay untouched.","离线处理  ·  不修改原始笔记。") :
                Say("Save includes all .md notes and report.txt, even when filtered. Originals stay untouched.",
                    "另存全部 .md 笔记和 report.txt，筛选不影响导出范围。原件保持不变。");
            message.Text=status;
            message.ToolTip=Output??status;
            message.Foreground=symbol.Stroke=Color(ink);
            symbol.Data=Geometry.Parse(path);
            Find<Border>("Foot").Background=Color(bg);
            Text("Storage").Text=Persisted?"":Say("Language for this session only","语言仅本次有效");
            Find<ScrollViewer>("MessageScroll").ScrollToTop();
        }

        void Header(TreeViewItem node,string label,bool folder)
        {
            var line=new StackPanel { Orientation=Orientation.Horizontal };
            line.Children.Add(new LinePath {
                Data=Geometry.Parse(folder?"M1 3 H7 L9 5 H17 V15 H1 Z M1 7 H17":"M3 1 H11 L15 5 V17 H3 Z M11 1 V5 H15 M6 9 H12 M6 12 H10"),
                Stroke=Color(folder?"#925536":"#62675C"),StrokeThickness=1.3,StrokeLineJoin=PenLineJoin.Round,
                VerticalAlignment=VerticalAlignment.Center, Width=19,Height=19 });
            line.Children.Add(new TextBlock {Text=label,Margin=new Thickness(7,0,0,0),VerticalAlignment=VerticalAlignment.Center,
                FontWeight=folder?FontWeights.SemiBold:FontWeights.Normal});
            node.Header=line;
            node.ToolTip=node==all?label:node.Tag;
            AutomationProperties.SetName(node,label);
        }

        void Populate()
        {
            updating=true;
            notes.Items.Clear();
            filter=0; subset="";
            all=new TreeViewItem { Tag="",IsExpanded=true };
            Header(all,Say("All notes","全部笔记"),true);
            notes.Items.Add(all);
            var folders=new Dictionary<string,TreeViewItem> { {"",all} };
            foreach (Note note in Current.Notes) {
                string key="";
                var pieces=note.Path.Split('/');
                for(int i=0;i<pieces.Length;i++) {
                    bool folder=i<pieces.Length-1;
                    string next=key+pieces[i]+(folder?"/":"");
                    if (!folders.ContainsKey(next)) {
                        var node=new TreeViewItem { Tag=next, IsExpanded=folder && Current.Notes.Count<=100 };
                        Header(node,pieces[i],folder);
                        folders[key].Items.Add(node);
                        if (folder) folders[next]=node;
                    }
                    key=next;
                }
            }
            all.IsSelected=true;
            updating=false;
            Text("BookName").Text=Current.Name;
            Text("BookName").ToolTip=Current.Name;
            Refresh(null);
        }

        void Refresh(Row keep)
        {
            if (Current==null) return;
            updating=true;
            var rows=Current.Rows.Where(r=>subset=="" || subset==r.Source ||
                (subset.EndsWith("/") && r.Source.StartsWith(subset,StringComparison.Ordinal))).ToList();
            Text("Stats").Text=String.Format(Say("{0} notes   /   {1} links   /   {2} ready to convert",
                "{0} 篇笔记   /   {1} 条链接   /   {2} 条可转换"),Current.Notes.Count,Current.Rows.Count,
                Current.Rows.Count(r=>r.State==Status.Ready));
            Text("Stats").ToolTip=Text("Stats").Text;
            for(int i=0;i<tabs.Length;i++) {
                int count=i==0?rows.Count:rows.Count(r=>(int)r.State==i-1);
                string label=i==0?Say("All","全部"):Engine.Caption((Status)(i-1),Zh);
                SetAction(tabs[i],label+"  "+count);
                Highlight(Button(tabs[i]),filter==i,false);
            }
            var list=rows.Where(r=>filter==0 || (int)r.State==filter-1)
                .Select(r=>new EntryView { Link=r,Zh=Zh }).ToList();
            results.ItemsSource=list;
            if (list.Count>0) {
                results.SelectedItem=list.FirstOrDefault(r=>r.Link==keep)??list[0];
                results.ScrollIntoView(results.SelectedItem);
            }
            Text("NoRows").Text=list.Count!=0?"":(rows.Count==0 ? Say("No wiki links here.","此处没有双括号链接。")
                : Say("No links in this filter. Choose All.","当前筛选无结果。请选择“全部”。"));
            updating=false;
            InspectRow();
        }

        void Branch(string path,bool last)
        {
            var panel=new DockPanel();
            var mark=new LinePath { Data=Geometry.Parse(last?"M6 0 V7 Q6 13 12 13 H23":"M6 0 V26 M6 13 H23"),
                Stroke=Color("#C75D41"),StrokeThickness=1.9, Width=30,Height=26, VerticalAlignment=VerticalAlignment.Top };
            panel.Children.Add(mark);
            panel.Children.Add(new TextBlock {Text=path,FontFamily=new FontFamily("Consolas, Microsoft YaHei UI"),
                TextWrapping=TextWrapping.Wrap,FontSize=15,Margin=new Thickness(1,3,0,2)});
            Find<StackPanel>("Paths").Children.Add(panel);
        }
        void InspectRow()
        {
            var item=results.SelectedItem as EntryView;
            var paths=Find<StackPanel>("Paths");
            paths.Children.Clear();
            Text("DetailsTitle").Text=Say("LINK DETAILS","解析详情");
            Text("Origin").Text=Text("Why").Text="";
            if (item!=null) {
                Row row=item.Link;
                Text("Origin").Text=row.Source+"  ·  "+row.Line+":"+row.Column+"     "+row.Literal;
                Text("Why").Text=row.Explain(Zh);
                for(int i=0;i<row.Paths.Count && i<30;i++) Branch(row.Paths[i],row.Replacement==null && i==row.Paths.Count-1);
                if (row.Paths.Count>30) Branch(Say("See report.txt for all paths.","全部路径见 report.txt。"),true);
                if (row.Replacement!=null) Branch(row.Replacement,true);
            } else {
                Text("Why").Text=Say("Select a link to see possible paths. Saving includes every note.","选择链接查看候选路径。另存时包含全部笔记。");
            }
            Find<ScrollViewer>("DetailsScroll").ScrollToTop();
        }
    }
}
