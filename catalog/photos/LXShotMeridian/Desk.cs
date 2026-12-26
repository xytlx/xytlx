using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Threading.Tasks;
using System.Windows.Media.Imaging;
using Microsoft.Win32;

namespace LXShotMeridian
{
    public sealed class Desk : UserControl
    {
        readonly Review book=new Review();
        public bool Zh { get { return book.Chinese; } }
        public TimeSpan? Shift { get { return book.Shift; } }
        public Func<int,string[]> Pick;
        public Func<string> SaveAs;
        public Action LanguageChanged;
        readonly string preference;
        readonly Timeline timeline=new Timeline();
        readonly List<Action> labels=new List<Action>();
        readonly List<TimeZoneInfo> zones=new List<TimeZoneInfo>();
        readonly int[] selected=new int[2];
        readonly ComboBox[] files=new ComboBox[2], sources=new ComboBox[2], folds=new ComboBox[2];
        readonly Image[] thumbs=new Image[2];
        readonly Photo[] shown=new Photo[2];
        readonly Button[] load=new Button[2];
        readonly TextBlock[,] values=new TextBlock[5,2];
        readonly TextBlock[] camera=new TextBlock[2];
        readonly ScrollViewer scroll=new ScrollViewer();
        ComboBox display;
        Button align, export, reset, example, en, zh;
        TextBlock status, help, heading, delta, preview, scene;
        Grid table;
        Border previewBox;
        bool updating, loading;
        string note="";
        string L(string english,string chinese) { return book.L(english,chinese); }

        public Desk(string pref)
        {
            preference=pref;
            try { book.Chinese=File.ReadAllText(pref).Trim()=="zh-CN"; }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            NameScope.SetNameScope(this,new NameScope());
            using (var stream=typeof(Desk).Assembly.GetManifestResourceStream("Theme.xaml"))
                Resources=(ResourceDictionary)XamlReader.Load(stream);
            FontFamily=new FontFamily("Segoe UI, Microsoft YaHei UI");
            UseLayoutRounding=true;
            Background=Ink("#F1F4FA");
            Pick=OpenFiles;
            SaveAs=ChooseReport;
            zones.Add(TimeZoneInfo.Utc);
            foreach (var z in TimeZoneInfo.GetSystemTimeZones()) if (z.Id!="UTC") zones.Add(z);
            LayoutDesk();
            SizeChanged+=delegate {
                foreach (var img in thumbs) {
                    img.Width=ActualWidth<820 ? 56 : 99;
                    img.Height=ActualWidth<820 ? 47 : 62;
                    img.Margin=new Thickness(0,0,ActualWidth<820 ? 5 : 12,0);
                }
            };
            Refresh();
        }

        static Brush Ink(string color) { return (Brush)new BrushConverter().ConvertFromString(color); }
        static Thickness Gap(double x,double y=0) { return new Thickness(x,y,x,y); }
        static Grid GridOf(params double[] widths)
        {
            var grid=new Grid();
            foreach (var width in widths) grid.ColumnDefinitions.Add(new ColumnDefinition {
                Width=width==0 ? GridLength.Auto : width<0 ?
                    new GridLength(-width,GridUnitType.Star) : new GridLength(width) });
            return grid;
        }
        static void Add(Grid grid,UIElement element,int column,int row=0)
        {
            Grid.SetColumn(element,column); Grid.SetRow(element,row);
            grid.Children.Add(element);
        }
        static Border Box(UIElement child,string color,Thickness padding,int radius=0)
        {
            return new Border { Child=child, Background=Ink(color),Padding=padding,CornerRadius=new CornerRadius(radius) };
        }
        static TextBlock Text(string text,int size,string color,bool bold=false)
        {
            return new TextBlock { Text=text, Foreground=Ink(color),FontSize=size,
                FontWeight=bold ? FontWeights.SemiBold : FontWeights.Normal,TextWrapping=TextWrapping.Wrap,
                VerticalAlignment=VerticalAlignment.Center };
        }
        TextBlock Label(string english,string chinese,int size,string color,bool bold=false)
        {
            var t=Text("",size,color,bold);
            labels.Add(delegate { t.Text=L(english,chinese); });
            return t;
        }
        Button Btn(string name,string english,string chinese,Action run,string bg=null,string fg=null)
        {
            var b=new Button { Name=name, VerticalAlignment=VerticalAlignment.Center };
            if (bg!=null) {
                b.Background=Ink(bg); b.BorderBrush=Ink(bg); b.Foreground=Ink(fg??"#FFFFFF");
            }
            RegisterName(name,b);
            labels.Add(delegate { b.Content=L(english,chinese); AutomationProperties.SetName(b,(string)b.Content); });
            b.Click+=delegate { if (!loading) run(); };
            return b;
        }
        ComboBox ListBoxFor(string name,string english,string chinese,Action<int> action)
        {
            var c=new ComboBox { Name=name,IsTextSearchEnabled=true,VerticalAlignment=VerticalAlignment.Center };
            RegisterName(name,c);
            labels.Add(delegate { AutomationProperties.SetName(c,L(english,chinese)); });
            c.SelectionChanged+=delegate {
                if (!updating && !loading && c.SelectedIndex>=0) action(c.SelectedIndex);
            };
            return c;
        }
        void LayoutDesk()
        {
            var body=new StackPanel();
            scroll.Content=body;
            scroll.VerticalScrollBarVisibility=ScrollBarVisibility.Auto;
            scroll.HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled;
            Content=scroll;
            var top=GridOf(0,-1,0,0,0,0);
            Add(top,new Image { Source=App.Icon(), Width=38,Height=38 },0);
            var title=Text("LXShotMeridian",22,"#FFFFFF",true);
            title.Margin=Gap(10);
            Add(top,title,1);
            example=Btn("Example","Try example","试用示例",Example,"#323B70");
            reset=Btn("Reset","Clear","清空",Clear,"#181D42","#DADEF9");
            en=Btn("English","English","English",delegate { SetLanguage(false); });
            zh=Btn("Chinese","简体中文","简体中文",delegate { SetLanguage(true); });
            en.Padding=zh.Padding=Gap(10,6);
            reset.Margin=new Thickness(4,0,12,0);
            Add(top,example,2); Add(top,reset,3); Add(top,en,4); Add(top,zh,5);
            body.Children.Add(Box(top,"#181D42",Gap(24,13)));

            var graph=new StackPanel();
            var scale=GridOf(-1,0,-0.78);
            var intro=new StackPanel { VerticalAlignment=VerticalAlignment.Center };
            heading=Text("",21,"#FFFFFF",true);
            delta=Text("",14,"#CED3F3");
            RegisterName("Difference",delta);
            delta.Margin=new Thickness(0,3,6,0);
            intro.Children.Add(heading); intro.Children.Add(delta);
            Add(scale,intro,0);
            var caption=Label("Display zone","显示时区",14,"#DFE3FF",true);
            caption.Margin=Gap(12);
            Add(scale,caption,1);
            display=ListBoxFor("Display","Display time zone","显示时区",delegate(int idx) {
                book.Target=zones[idx]; note=""; Refresh();
            });
            display.Background=Ink("#303969"); display.Foreground=Ink("#FFFFFF"); display.BorderBrush=Ink("#616A98");
            Add(scale,display,2);
            graph.Children.Add(scale);
            timeline.Height=143; timeline.Review=book;
            timeline.Margin=new Thickness(0,7,0,0);
            graph.Children.Add(timeline);
            var panel=Box(graph,"#202650",new Thickness(26,16,26,4));
            panel.Background=new LinearGradientBrush(Color.FromRgb(30,37,78),Color.FromRgb(40,45,96),12);
            body.Children.Add(panel);

            var work=new StackPanel { Margin=new Thickness(24,16,24,18) };
            body.Children.Add(work);
            var row=GridOf(-1,0);
            var explanation=new StackPanel { VerticalAlignment=VerticalAlignment.Center };
            explanation.Children.Add(Label("Same-scene comparison","同场景对照",20,"#151F44",true));
            help=Text("",14,"#465376");
            help.Margin=new Thickness(0,3,12,0); explanation.Children.Add(help);
            Add(row,explanation,0);
            align=Btn("Align","","",Align,"#5149C9");
            Add(row,align,1);
            row.Margin=new Thickness(0,0,0,12); work.Children.Add(row);
            table=GridOf(-.52,-1,-1);
            for (int i=0;i<9;i++) table.RowDefinitions.Add(new RowDefinition { Height=GridLength.Auto });
            Header();
            RowLabel(0,"JPEG files","JPEG 照片");
            RowLabel(1,"Selected photo","所选照片");
            RowLabel(2,"If offset missing","缺少偏移时");
            RowLabel(3,"Repeated hour","重复时刻");
            RowLabel(4,"EXIF original","EXIF 拍摄时间");
            RowLabel(5,"EXIF offset","EXIF 偏移");
            RowLabel(6,"Modified · UTC","修改时间 · UTC");
            RowLabel(7,"Display time","换算时间");
            RowLabel(8,"Review","需核对");
            for (int i=0;i<2;i++) {
                for (int j=0;j<5;j++) {
                    var value=Text("",j==4 ? 14 : 15,j==3 ? "#343BA4" : j==4 ? "#874212" : "#182243",j==3);
                    if (j!=4) value.FontFamily=new FontFamily("Consolas, Microsoft YaHei UI");
                    values[j,i]=value;
                    Cell(value,i+1,j+4);
                }
            }
            var card=Box(table,"#FFFFFF",new Thickness(0),10);
            card.BorderThickness=new Thickness(1); card.BorderBrush=Ink("#D6DDEA");
            work.Children.Add(card);
            var summary=new StackPanel();
            scene=Text("",13,"#3D4774");
            preview=Text("",16,"#282C8D",true);
            summary.Children.Add(scene); summary.Children.Add(preview);
            previewBox=Box(summary,"#E2E6FE",Gap(14,9),8);
            previewBox.Margin=new Thickness(0,10,0,0);
            work.Children.Add(previewBox);
            var bottom=GridOf(-1,0);
            bottom.Margin=new Thickness(0,14,0,0);
            var notes=new StackPanel { VerticalAlignment=VerticalAlignment.Center, Margin=new Thickness(0,0,10,0) };
            status=Text("",14,"#334174",true);
            AutomationProperties.SetLiveSetting(status,AutomationLiveSetting.Polite);
            notes.Children.Add(status);
            notes.Children.Add(Label("Read-only  ·  Copying may change file times. Only a TXT report is saved.",
                "只读核对  ·  复制可能改变修改时间。仅保存 TXT 疑点清单。",13,"#526080"));
            Add(bottom,notes,0);
            export=Btn("Export","Export review list","导出疑点清单",Export,"#222B59");
            Add(bottom,export,1); work.Children.Add(bottom);
        }

        void Cell(FrameworkElement child,int col,int row)
        {
            var box=Box(child,row==7 ? "#F0F2FF" : row==0 ? "#F8FAFE" : "#FFFFFF",
                new Thickness(13,row<=3?6:8,13,row<=3?6:8));
            box.BorderBrush=Ink("#E3E8F2");
            box.BorderThickness=new Thickness(col==0?0:1,(row==0 || row==2 || row==3) ? 0 : 1,0,0);
            Add(table,box,col,row);
        }
        void RowLabel(int row,string english,string chinese)
        {
            Cell(Label(english,chinese,14,"#465477",true),0,row);
        }
        void Header()
        {
            for (int j=0;j<2;j++) {
                int i=j;
                string id=i==0?"A":"B";
                var top=GridOf(0,-1,0);
                thumbs[i]=new Image { Name="Photo"+id, Width=99,Height=62,Stretch=Stretch.Uniform,Margin=new Thickness(0,0,12,0) };
                RegisterName(thumbs[i].Name,thumbs[i]);
                Add(top,thumbs[i],0);
                camera[i]=Text("",15,i==0?"#096A63":"#964619",true);
                Add(top,camera[i],1);
                load[i]=Btn("Load"+id,"","",delegate { Import(i); },i==0?"#146963":"#91481F");
                load[i].Padding=Gap(10,6);
                Add(top,load[i],2);
                Cell(top,i+1,0);
                files[i]=ListBoxFor("File"+id,"Camera "+id+" photo","相机 "+id+" 照片",delegate(int n) {
                    selected[i]=n; note=""; Refresh();
                });
                sources[i]=ListBoxFor("Source"+id,"Camera "+id+" zone for missing offsets","相机 "+id+" 缺少偏移时的时区",delegate(int n) {
                    book.Source[i]=n==0 ? null : zones[n-1];
                    foreach (Photo p in book.Photos[i]) p.Fold=0;
                    book.Unpin(); note=""; Refresh();
                });
                folds[i]=ListBoxFor("Fold"+id,"Camera "+id+" repeated hour","相机 "+id+" 重复时刻",delegate(int n) {
                    Current(i).Fold=n; book.Unpin(); note=""; Refresh();
                });
                Cell(files[i],i+1,1); Cell(sources[i],i+1,2); Cell(folds[i],i+1,3);
            }
        }

        // Decode just the selected local JPEG into a bounded, memory-only preview.
        static BitmapSource Thumbnail(Photo p)
        {
            if (p==null || p.Error!=null || p.FilePath==null) return null;
            try {
                using (var file=File.OpenRead(p.FilePath)) {
                    if (file.Length>67108864) return null;
                    var decoder=new JpegBitmapDecoder(file,BitmapCreateOptions.DelayCreation,BitmapCacheOption.None);
                    var frame=decoder.Frames[0];
                    int width=frame.PixelWidth,height=frame.PixelHeight;
                    if (width<1 || height<1 || (long)width*height>120000000) return null;
                    file.Position=0;
                    var picture=new BitmapImage();
                    picture.BeginInit();
                    picture.CacheOption=BitmapCacheOption.OnLoad;
                    picture.StreamSource=file;
                    if (width>=height) picture.DecodePixelWidth=Math.Min(440,width);
                    else picture.DecodePixelHeight=Math.Min(440,height);
                    picture.EndInit();
                    picture.Freeze();
                    return picture;
                }
            } catch (Exception) { return null; }
        }
        void ShowPhoto(int i,Photo p)
        {
            if (shown[i]==p) return;
            shown[i]=p;
            var img=thumbs[i];
            img.Source=Thumbnail(p);
            img.Visibility=img.Source==null ? Visibility.Collapsed : Visibility.Visible;
            if (img.Source==null) { img.ToolTip=null; return; }
            img.ToolTip=new Image { Source=img.Source,MaxWidth=420,MaxHeight=290 };
            AutomationProperties.SetName(img,p.Name);
        }

        Photo Current(int i) { return book.Photos[i].Length==0 ? null : book.Photos[i][selected[i]]; }

        string ZoneName(TimeZoneInfo z)
        {
            if (z.Id=="UTC") return L("UTC  ·  Universal time","UTC  ·  协调世界时");
            string name=z.Id;
            switch (z.Id) {
                case "Eastern Standard Time": name=L("New York","纽约"); break;
                case "Pacific Standard Time": name=L("Los Angeles","洛杉矶"); break;
                case "Mountain Standard Time": name=L("Denver","丹佛"); break;
                case "Central Standard Time": name=L("Chicago","芝加哥"); break;
                case "China Standard Time": name=L("Beijing","北京"); break;
                case "Taipei Standard Time": name=L("Taipei","台北"); break;
                case "GMT Standard Time": name=L("London","伦敦"); break;
                case "Tokyo Standard Time": name=L("Tokyo","东京"); break;
                case "India Standard Time": name=L("New Delhi","新德里"); break;
                case "W. Europe Standard Time": name=L("Berlin","柏林"); break;
                case "Romance Standard Time": name=L("Paris","巴黎"); break;
                case "AUS Eastern Standard Time": name=L("Sydney","悉尼"); break;
                default: if (Zh && z.DisplayName.Any(c=>c>=0x4e00 && c<=0x9fff)) return z.DisplayName; break;
            }
            return name+"  ·  UTC"+Clock.Sign(z.BaseUtcOffset)+(z.SupportsDaylightSavingTime ? "*" : "");
        }
        static void Options(ComboBox box,string[] choices,int index)
        {
            string[] old=box.ItemsSource as string[];
            if (old==null || !old.SequenceEqual(choices)) box.ItemsSource=choices;
            box.SelectedIndex=index;
            box.ToolTip=choices[index];
        }

        void Refresh()
        {
            updating=true;
            Language=XmlLanguage.GetLanguage(Zh?"zh-CN":"en");
            foreach (var set in labels) set();
            foreach (var b in new[]{en,zh}) {
                bool active=(b==zh)==Zh;
                b.Background=b.BorderBrush=Ink(active?"#EBEFFF":"#2E3561");
                b.Foreground=Ink(active?"#202955":"#EFF2FF");
                AutomationProperties.SetItemStatus(b,active?L("Selected","已选择"):"");
            }
            var names=zones.Select(ZoneName).ToArray();
            Options(display,names,zones.IndexOf(book.Target));
            string hint=L("Base UTC offsets. * Rules may vary by date. Converted times include the actual offset.",
                "列出标准偏移。* 表示可能随日期变化，换算时间附实际偏移。");
            display.ToolTip=display.SelectedItem+"\n"+hint;
            var marks=new Reading[2];
            bool showFold=false;
            for (int i=0;i<2;i++) {
                var photos=book.Photos[i];
                var p=Current(i);
                string id=i==0?"A":"B";
                ShowPhoto(i,p);
                string pick=(photos.Length==0 ? L("+  Add ","＋ 添加 ") : L("Replace ","替换 "))+id;
                load[i].Content=pick;
                AutomationProperties.SetName(load[i],pick+L(" photos"," 的照片"));
                camera[i].Text=L("Camera ","相机 ")+id+(p==null ? "" : "  ("+photos.Length+")");
                files[i].IsEnabled=p!=null;
                Options(files[i],p==null ? new[]{L("Choose JPEGs above","请在上方选择 JPEG")} :
                    photos.Select((shot,n)=>(n+1).ToString("00")+"   "+shot.Name).ToArray(),selected[i]);
                Options(sources[i],new[]{L("Unknown  ·  no assumption","未知  ·  不推断")}.Concat(names).ToArray(),
                    book.Source[i]==null ? 0 : zones.IndexOf(book.Source[i])+1);
                sources[i].ToolTip=sources[i].SelectedItem+"\n"+hint;
                var r=p==null ? null : book.Read(i,p);
                marks[i]=r;
                bool ambiguous=r!=null && r.Choices!=null;
                showFold|=ambiguous;
                folds[i].IsEnabled=ambiguous;
                Options(folds[i],ambiguous ? new[]{L("Unresolved","待确认"),L("First  ","第一次  ")+Clock.Sign(r.Choices[0]),
                    L("Second  ","第二次  ")+Clock.Sign(r.Choices[1])} : new[]{"—"},ambiguous?p.Fold:0);
                for (int j=0;j<5;j++) values[j,i].Text="—";
                if (p==null) continue;
                values[0,i].Text=p.Raw??book.Unknown;
                values[1,i].Text=p.Offset??book.Unknown;
                values[2,i].Text=book.Modified(p);
                values[3,i].Text=book.Result(r);
                string flags=book.Findings(r);
                values[4,i].Text=flags.Length==0 ? L("No flags","未见疑点") : flags;
            }
            foreach (UIElement cell in table.Children)
                if (Grid.GetRow(cell)==3) cell.Visibility=showFold ? Visibility.Visible : Visibility.Collapsed;
            bool ready=marks.All(r=>r!=null && r.Utc.HasValue);
            bool any=marks.Any(r=>r!=null);
            timeline.Marks=marks;
            timeline.InvalidateVisual();
            heading.Text=book.Sample ? L("Example timeline","示例时间轴") : L("Capture timeline","拍摄时间轴");
            delta.Text=ready ? L("B relative to A    ","B 相对 A    ")+Clock.Delta(marks[1].Utc.Value-marks[0].Utc.Value) :
                any ? L("Two known times are needed to compare.","需要两个确定的拍摄时刻才能比较。") :
                      L("Add JPEGs from two cameras to compare times.","添加两台相机的 JPEG 照片，比较拍摄时刻。");
            if (ready && marks[0].Target.Value.Date!=marks[1].Target.Value.Date)
                delta.Text+=L("    /    Different dates","    /    不同日期");
            AutomationProperties.SetName(timeline,heading.Text+"  "+delta.Text);
            help.Text=Shift.HasValue ? L("Select another photo to check the same shift. The white ring marks A’s time.",
                "切换照片复核固定调整量。白圈标示 A 的时刻。") :
                L("Pick the same moment in A and B. Align only if the shots match.",
                  "分别选择 A 和 B 拍下的同一瞬间。确认对应后再校准。");
            align.IsEnabled=ready || Shift.HasValue;
            align.Content=Shift.HasValue ? L("Remove alignment","取消校准") : L("Align B to A","以 A 校准 B");
            AutomationProperties.SetName(align,(string)align.Content);
            previewBox.Visibility=Shift.HasValue ? Visibility.Visible : Visibility.Collapsed;
            if (Shift.HasValue) {
                scene.Text=L("Reference pair   ","基准照片   ")+book.Basis[0].Name+"    /    "+book.Basis[1].Name;
                preview.Text=L("B preview   ","B 预览   ")+Clock.Delta(Shift.Value)+"     →     "+book.Preview(marks[1]);
            }
            reset.IsEnabled=any;
            example.IsEnabled=!any;
            export.IsEnabled=any;
            switch (note) {
                case "saved": status.Text=L("Review list saved.","已保存疑点清单。"); break;
                case "saveError": status.Text=L("Choose a new .txt name in a writable folder.","请在可写文件夹中另选新的 .txt 文件名。"); break;
                case "pref": status.Text=L("Language changed for this session only.","本次切换已生效，无法保存语言偏好。"); break;
                case "limit": status.Text=L("Choose up to 500 JPEGs per camera.","每台相机最多选择 500 张 JPEG。"); break;
                case "loadError": status.Text=L("Cannot open selection. Try local JPEGs.","无法打开所选文件，请重试本地 JPEG。"); break;
                case "loading": status.Text=L("Reading photo times…","正在读取拍摄时间…"); break;
                default: status.Text=any ? L("Review list covers both cameras. * Zone rules may vary by date.",
                    "清单汇总各照片的疑点。* 时区偏移可能随日期变化。") : L("Original photos stay untouched.","不会修改原图。"); break;
            }
            updating=false;
            if (LanguageChanged!=null) LanguageChanged();
        }

        void SetLanguage(bool chinese)
        {
            book.Chinese=chinese;
            if (note=="pref") note="";
            try {
                Directory.CreateDirectory(Path.GetDirectoryName(preference));
                File.WriteAllText(preference,chinese?"zh-CN":"en");
            } catch (IOException) { note="pref"; }
              catch (UnauthorizedAccessException) { note="pref"; }
            Refresh();
        }
        string[] OpenFiles(int i)
        {
            var dialog=new OpenFileDialog { Title=L("Choose JPEGs for camera ","为以下相机选择 JPEG  ")+(i==0?"A":"B"),
                Filter=L("JPEG photos","JPEG 照片")+"|*.jpg;*.jpeg;*.jpe", Multiselect=true, CheckFileExists=true,
                AddExtension=true, RestoreDirectory=true };
            return dialog.ShowDialog(Window.GetWindow(this))==true ? dialog.FileNames : null;
        }
        string ChooseReport()
        {
            var dialog=new SaveFileDialog { Title=L("Save a new review list","另存新疑点清单"),
                Filter=L("Text report","文本报告")+"|*.txt", DefaultExt=".txt", AddExtension=true,
                FileName="LXShotMeridian-"+DateTime.Now.ToString("yyyyMMdd-HHmmss",CultureInfo.InvariantCulture)+".txt",
                OverwritePrompt=false, RestoreDirectory=true };
            return dialog.ShowDialog(Window.GetWindow(this))==true ? dialog.FileName : null;
        }
        async void Import(int i)
        {
            try {
                string[] paths=Pick(i);
                if (paths==null || paths.Length==0) return;
                if (paths.Length>500) { note="limit"; Refresh(); return; }
                loading=true;
                note="loading"; Refresh();
                IsEnabled=false;
                load[i].Content=L("Reading…","读取中…");
                Photo[] batch=await Task.Run(()=>paths.Select(Photo.Read).ToArray());
                if (book.Sample) Wipe();
                if (book.Photos[i].Length>0) book.Source[i]=null;
                book.Photos[i]=batch; selected[i]=0;
                book.Unpin(); note="";
            }
            catch (Exception) { note="loadError"; }
            finally { loading=false; IsEnabled=true; Refresh(); }
        }
        void Export()
        {
            try {
                var path=SaveAs();
                if (path==null) return;
                book.Save(path);
                note="saved";
            } catch (Exception) { note="saveError"; }
            Refresh();
        }
        void Align()
        {
            if (Shift.HasValue) book.Unpin();
            else {
                var a=Current(0); var b=Current(1);
                var first=book.Read(0,a); var second=book.Read(1,b);
                book.Basis=new[]{a,b};
                book.Shift=first.Utc.Value-second.Utc.Value;
            }
            note=""; Refresh();
            if (Shift.HasValue) { UpdateLayout(); previewBox.BringIntoView(); }
        }
        void Wipe()
        {
            for (int i=0;i<2;i++) {
                book.Photos[i]=new Photo[0]; selected[i]=0; book.Source[i]=null;
            }
            book.Sample=false; book.Unpin(); note="";
        }
        void Clear() { Wipe(); book.Target=TimeZoneInfo.Utc; Refresh(); scroll.ScrollToTop(); }
        void Example()
        {
            Wipe();
            book.Sample=true;
            book.Target=TimeZoneInfo.Utc;
            var copied=new DateTime(2025,6,10,9,30,0,DateTimeKind.Utc);
            book.Photos[0]=new[]{
                new Photo { Name="Pier_A.jpg", Raw="2025:06:07 02:04:00",Offset="+02:00",Modified=copied },
                new Photo { Name="Bridge_A.jpg",Raw="2025:06:07 02:28:00",Offset="+02:00",Modified=copied }};
            book.Photos[1]=new[]{
                new Photo { Name="Pier_B.jpg", Raw="2025:06:06 19:56:30",Offset="-04:00",Modified=copied },
                new Photo { Name="Bridge_B.jpg", Raw="2025:06:06 20:20:30",Offset="-04:00",Modified=copied },
                new Photo { Name="Night_B.jpg", Raw="2025:06:06 21:30:00",Modified=copied }};
            Refresh();
        }
    }
}
