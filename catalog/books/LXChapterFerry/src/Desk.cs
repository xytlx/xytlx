using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;

[assembly: AssemblyTitle("LXChapterFerry")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]
[assembly: AssemblyCopyright("Copyright (c) 2026 xytlx")]

namespace Ferry
{
    public sealed partial class Desk : UserControl
    {
        readonly string preference;
        readonly List<string> sources=new List<string>();
        readonly Grid root;
        readonly ListBox chapters;
        readonly TextBox title, author;
        bool bookLanguageChosen;
        RadioButton BookLanguage { get { return Get<RadioButton>("BookLanguage"); } }
        RadioButton BookEnglish { get { return Get<RadioButton>("BookEnglish"); } }
        bool updating, cover, showChecks, narrow, compact, busy;
        string note="start", result="";
        public Book Book { get; private set; }
        public bool Zh { get; private set; }
        public bool Busy { get { return busy; } }
        int Index { get { return chapters.SelectedIndex; } }
        string L(string en,string zh) { return Zh ? zh : en; }
        T Get<T>(string name) where T:class { return (T)root.FindName(name); }
        TextBlock Label(string key) { return Get<TextBlock>(key); }
        Button Btn(string key) { return Get<Button>(key); }
        static Brush Color(string hex) { return (Brush)new BrushConverter().ConvertFromString(hex); }
        void Visible(string key,bool on) { Get<UIElement>(key).Visibility=on ? Visibility.Visible : Visibility.Collapsed; }
        void Click(string name,Action f) { Btn(name).Click+=delegate { if(!busy) f(); }; }
        void NameIt(string name,string text)
        {
            var el=Get<FrameworkElement>(name);
            AutomationProperties.SetName(el,text);
            el.ToolTip=text;
        }
        void Caption(string name,string en,string zh)
        {
            string text=L(en,zh);
            var el=Get<FrameworkElement>(name);
            if (el is Button) ((Button)el).Content=text;
            else ((TextBlock)el).Text=text;
            AutomationProperties.SetName(el,text);
        }
        public Desk(string settings)
        {
            preference=settings;
            try { Zh=File.ReadAllText(settings)=="zh-CN"; } catch { Zh=false; }
            using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("desk"))
                root=(Grid)XamlReader.Load(stream);
            Content=root;
            NameScope.SetNameScope(this,NameScope.GetNameScope(root));
            Book=new Book();
            chapters=Get<ListBox>("Chapters");
            title=Get<TextBox>("Title");
            author=Get<TextBox>("Author");
            Get<Image>("Harbor").Source=Bitmap(Art.Render(null,null));
            Get<Image>("Mark").Source=Logo();
            Click("English",()=>LanguageChoice(false));
            Click("Chinese",()=>LanguageChoice(true));
            Click("Browse",Choose);
            Click("Add",Choose);
            Click("Refresh",()=> { if (showChecks) {showChecks=false; Paint();} else Rescan(Index); });
            Click("Export",Export);
            Click("Up",()=>Move(-1));
            Click("Down",()=>Move(1));
            Click("Remove",()=>Move(0));
            Click("Previous",()=>Turn(-1));
            Click("Next",()=>Turn(1));
            Click("Cover",()=> { cover=!cover; showChecks=false; Paint(); });
            Click("Toggle",()=> { showChecks=!showChecks; Paint(); });
            Click("Help",Help);
            chapters.SelectionChanged+=delegate {
                if (updating) return;
                page=0; cover=false; showChecks=false; Paint();
            };
            BookLanguage.Checked+=BookLanguageChanged;
            BookEnglish.Checked+=BookLanguageChanged;
            title.TextChanged+=MetadataChanged;
            author.TextChanged+=MetadataChanged;
            AllowDrop=true;
            PreviewDragOver+=delegate(object s, DragEventArgs e) {
                e.Handled=true;
                e.Effects=!busy && e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy : DragDropEffects.None;
            };
            PreviewDrop+=delegate(object s, DragEventArgs e) { e.Handled=true; if(!busy) ImportDrop(e.Data); };
            PreviewKeyDown+=delegate(object s, KeyEventArgs e) {
                if (busy) return;
                if (e.Key==Key.F5) { Rescan(Index); e.Handled=true; }
                else if (e.Key==Key.F1) { Help(); e.Handled=true; }
                else if (Keyboard.Modifiers==ModifierKeys.Control && e.Key==Key.O) { Choose(); e.Handled=true; }
                else if (Keyboard.Modifiers==ModifierKeys.Control && e.Key==Key.S && Btn("Export").IsEnabled) { Export(); e.Handled=true; }
                else if (chapters.IsKeyboardFocusWithin && Keyboard.Modifiers==ModifierKeys.Control &&
                    (e.Key==Key.Up || e.Key==Key.Down)) { Move(e.Key==Key.Up?-1:1); e.Handled=true; }
            };
            Get<StackPanel>("Body").SizeChanged+=delegate { if (!updating) Paginate(); };
            SizeChanged+=delegate { Layout(); };
            Translate(); Layout(); Paint();
        }

        void LanguageChoice(bool zh)
        {
            Zh=zh;
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(preference));
                File.WriteAllText(preference,zh?"zh-CN":"en");
            }
            catch { note="memory"; }
            Translate(); Paint();
        }

        void Translate()
        {
            Language=XmlLanguage.GetLanguage(L("en","zh-CN"));
            foreach(var key in new[]{"English","Chinese"})
            {
                bool selected=Zh==(key=="Chinese");
                Btn(key).Background=Color(selected?"#3A556B":"#142D43");
                Btn(key).BorderBrush=Color(selected?"#C19E60":"#142D43");
                Btn(key).Foreground=Color(selected?"#FFE0A4":"#F2F6F5");
                AutomationProperties.SetItemStatus(Btn(key),selected?L("Selected","已选择"):"");
            }
            Caption("LanguageLabel","EPUB language","电子书语言");
            UpdateBookLanguage();
            Caption("Details","Book details","书籍信息");
            Caption("TitleLabel","Book title","书名");
            Caption("AuthorLabel","Author  (optional)","作者（选填）");
            NameIt("Title",Label("TitleLabel").Text);
            NameIt("Author",Label("AuthorLabel").Text);
            Caption("Add","+  Add files","＋ 添加章节");
            Caption("Up","↑  Up","↑ 上移");
            Caption("Down","↓  Down","↓ 下移");
            Caption("Remove","Remove","移除");
            NameIt("Remove",L("Remove from this book only","仅从书中移除，保留原文件"));
            Caption("ProofLabel","Page proof","分页校样");
            Caption("Checks","Preflight","出版前检查");
            Caption("Browse","Choose Markdown files","选择 Markdown 文件");
            Caption("DropLabel","Drop your chapters here","把章节拖到这里");
            Caption("DropHint","Combine Markdown files into one EPUB with a linked table of contents.","将多份 Markdown 文稿合为一本带可跳转目录的 EPUB 电子书。");
            Caption("EmptyList","Add .md or .markdown files, then use the arrows to set the reading order.","添加 .md 或 .markdown 文件，使用下方箭头调整阅读顺序。");
            Caption("Offline","Offline   /   EPUB 3","离线处理   /   EPUB 3");
            Caption("Export","Export EPUB","导出 EPUB");
            NameIt("Previous",L("Previous page","上一页"));
            NameIt("Next",L("Next page","下一页"));
            NameIt("Help",L("How to build a book (F1)","制书帮助 (F1)"));
            NameIt("Chapters",L("Reading order","阅读顺序"));
            NameIt("Jacket",L("Cover preview","封面预览"));
            NameIt("Mark","LXChapterFerry");
        }

        void Layout()
        {
            narrow=ActualWidth>0 && ActualWidth<1030;
            compact=ActualHeight>0 && ActualHeight<620;
            Get<ColumnDefinition>("Side").Width=new GridLength(narrow?256:300);
            Get<ColumnDefinition>("Aside").Width=new GridLength(narrow?0:270);
            Grid.SetColumn(Get<Border>("Panel"),narrow?1:2);
            Get<StackPanel>("Fields").Margin=compact?new Thickness(14,1,14,8):new Thickness(19,18,19,17);
            Get<Border>("TocBar").Padding=compact?new Thickness(12,6,12,6):new Thickness(16,13,16,13);
            Get<Border>("Mast").Padding=compact?new Thickness(10,5,10,5):new Thickness(18,12,18,12);
            Get<Grid>("Sheet").Margin=compact?new Thickness(22,16,22,14):new Thickness(38,26,38,28);
            Get<Grid>("Canvas").Margin=compact?new Thickness(10,0,10,6):new Thickness(22,0,22,16);
            Get<Image>("Harbor").Height=compact?68:140;
            Label("DropLabel").FontSize=compact?21:28;
            Label("DropLabel").Margin=compact?new Thickness(0,3,0,4):new Thickness(0,13,0,7);
            Btn("Browse").Margin=new Thickness(0,compact?9:20,0,0);
            Visible("Details",!compact);
            if(!narrow) showChecks=false;
            Paint();
        }

        void UpdateBookLanguage()
        {
            BookEnglish.Content=L("English","英文");
            BookLanguage.Content=L("Simplified Chinese","简体中文");
            BookEnglish.IsEnabled=BookLanguage.IsEnabled=sources.Count>0;
            AutomationProperties.SetName(BookEnglish,Label("LanguageLabel").Text+" "+BookEnglish.Content);
            AutomationProperties.SetName(BookLanguage,Label("LanguageLabel").Text+" "+BookLanguage.Content);
        }

        void BookLanguageChanged(object sender, RoutedEventArgs args)
        {
            if (updating) return;
            bookLanguageChosen=true;
            note="ready";
            Paint();
        }

        void MetadataChanged(object sender, TextChangedEventArgs args)
        {
            if(updating) return;
            if(note=="saved") note="ready";
            Status(); Buttons(); Proof();
        }
        void Buttons()
        {
            Btn("Up").IsEnabled=Index>0;
            Btn("Down").IsEnabled=Index>=0 && Index<sources.Count-1;
            Btn("Remove").IsEnabled=Index>=0;
            Btn("Cover").IsEnabled=sources.Count>0 && title.Text.Trim().Length>0;
            Btn("Export").IsEnabled=Btn("Cover").IsEnabled && Book.Errors==0;
            Btn("Refresh").IsEnabled=showChecks || sources.Count>0;
        }
        void Paint()
        {
            if(updating) return;
            bool has=sources.Count>0;
            Visible("EmptyList",!has);
            Visible("Toggle",narrow);
            Visible("Panel",!narrow || showChecks);
            Visible("Proof",!showChecks);
            Caption("Refresh",showChecks?"Back to proof":"Recheck",showChecks?"返回校样":"重新检查");
            if(showChecks)
            {
                Btn("Refresh").Content=L("Back","返回");
                AutomationProperties.SetName(Btn("Refresh"),L("Back to proof","返回校样"));
            }
            Caption("Contents","Chapters"+(has?"  "+sources.Count:""),"章节目录"+(has?"  "+sources.Count:""));
            Caption("Toggle","Checks "+(Book.Issues.Count==0?"":Book.Issues.Count.ToString()),"检查 "+(Book.Issues.Count==0?"":Book.Issues.Count.ToString()));
            Caption("Cover",cover?"Pages":"Cover",cover?"正文":"封面");
            Buttons(); Findings(); Proof(); Status();
        }

        void Status()
        {
            string message=L("Your files stay on this computer.","文件只在本机处理。");
            if (sources.Count>0)
            {
                message=Book.Errors>0 ? L("Fix the marked files, then recheck (F5).","修正文稿中的问题，再按 F5 复查。")
                    : title.Text.Trim()=="" ? L("Enter a book title to export.","请输入书名再导出。")
                    : Book.Issues.Count>0 ? L("Review the notes before export.","导出前请查看检查提示。")
                    : L("Ready to export. Review the reading order.","可以导出，请核对阅读顺序。");
            }
            if (note=="saved") message=L("Saved  ·  ","已保存  ·  ")+result;
            if (note=="fail") message=L("Could not save. Choose another local folder or file name.","无法保存，请更换本机目录或文件名。");
            if (note=="skip") message=L("Only local Markdown files are accepted (up to 200).","仅支持本地 Markdown 文稿，最多 200 章。");
            if (note=="duplicate") message=L("Those files are already in this book.","这些文稿已经在书中。");
            if (note=="memory") message=L("Language changed for this session only.","偏好无法保存，本次切换仍有效。");
            Label("Status").Text=message;
            Label("Status").ToolTip=message;
        }

        void Choose()
        {
            var d=new OpenFileDialog { Multiselect=true, Filter=L("Markdown files","Markdown 文件")+"|*.md;*.markdown", Title=L("Add chapters","添加章节") };
            if (d.ShowDialog()==true) Import(d.FileNames);
        }
        public void ImportDrop(IDataObject data)
        {
            string[] files=data.GetData(DataFormats.FileDrop) as string[];
            if(files!=null) Import(files);
        }
        public void Import(string[] files)
        {
            int first=sources.Count;
            bool skipped=false;
            foreach(string file in files)
            {
                try
                {
                    string ext=Path.GetExtension(file).ToLowerInvariant();
                    if (sources.Count>=200 || (ext!=".md" && ext!=".markdown") || !Path.IsPathRooted(file) ||
                        file.StartsWith("\\") || file.StartsWith("/")) { skipped=true; continue; }
                    string full=Path.GetFullPath(file);
                    if (!sources.Contains(full,StringComparer.OrdinalIgnoreCase)) sources.Add(full);
                }
                catch { skipped=true; }
            }
            if (sources.Count>first) { page=0; cover=false; Rescan(first); }
            else note="duplicate";
            if (skipped) note="skip";
            Status();
        }
        void Move(int delta)
        {
            int i=Index;
            if(i<0 || i+delta<0 || i+delta>=sources.Count) return;
            string path=sources[i];
            sources.RemoveAt(i);
            if(delta!=0) sources.Insert(i+delta,path);
            else page=0;
            Rescan(Math.Min(i+delta,sources.Count-1));
        }

        // Keep the UI painting while file I/O and image encoding run off-thread.
        T Work<T>(Func<T> action,string caption)
        {
            busy=true;
            root.IsEnabled=false;
            Cursor=Cursors.Wait;
            Label("Status").Text=caption;
            try
            {
                var frame=new DispatcherFrame();
                var task=Task.Run(action);
                task.ContinueWith(t=>Dispatcher.BeginInvoke(new Action(()=>frame.Continue=false)));
                Dispatcher.PushFrame(frame);
                return task.GetAwaiter().GetResult();
            }
            finally { busy=false; root.IsEnabled=true; Cursor=null; }
        }

        void Rescan(int index)
        {
            note="ready";
            Book=Work(()=>Book.Inspect(sources),L("Checking chapters…","正在检查章节…"));
            updating=true;
            chapters.Items.Clear();
            foreach (var c in Book.Chapters)
            {
                var row=new DockPanel();
                var num=new TextBlock { Text=(chapters.Items.Count+1).ToString("00"), FontFamily=new FontFamily("Georgia"),
                    Foreground=Color("#875C21"), Width=34, FontSize=17, VerticalAlignment=VerticalAlignment.Center };
                row.Children.Add(num);
                string file=Path.GetFileName(c.Source);
                if(Book.Chapters.Count(x=>Path.GetFileName(x.Source).Equals(file,StringComparison.OrdinalIgnoreCase))>1)
                    file=Path.GetFileName(Path.GetDirectoryName(c.Source))+" / "+file;
                bool issue=Book.Issues.Any(x=>x.Chapter==c);
                var names=new StackPanel();
                names.Children.Add(new TextBlock {Text=(issue?"!  ":"")+c.Title, FontSize=15, FontWeight=FontWeights.SemiBold,
                    TextTrimming=TextTrimming.CharacterEllipsis, Foreground=Color(issue?"#923D29":"#183349")});
                names.Children.Add(new TextBlock {Text=file,FontSize=13, Foreground=Color("#506273"),TextTrimming=TextTrimming.CharacterEllipsis});
                foreach(var heading in c.Blocks.Where(x=>x.Tag=="h2" && x.Text.Trim()!="").Take(80))
                {
                    var sub=new Button {Content=new TextBlock { Text="└  "+heading.Text, TextTrimming=TextTrimming.CharacterEllipsis,
                        FontWeight=FontWeights.Normal, FontSize=13, Foreground=Color("#425F71") },
                        Background=Brushes.Transparent, BorderThickness=new Thickness(0), HorizontalAlignment=HorizontalAlignment.Left,
                        MinHeight=26, Padding=new Thickness(1,2,5,1), ToolTip=heading.Text };
                    AutomationProperties.SetName(sub,heading.Text);
                    sub.Click+=delegate { Jump(Book.Chapters.IndexOf(c),heading.Line); };
                    names.Children.Add(sub);
                }
                row.Children.Add(names);
                row.ToolTip=c.Title+"\n"+c.Source;
                AutomationProperties.SetName(row,num.Text+" "+c.Title+" "+file);
                chapters.Items.Add(row);
            }
            if (sources.Count==0) bookLanguageChosen=false;
            if (!bookLanguageChosen)
            {
                string sample=string.Join("",Book.Chapters.SelectMany(c=>c.Blocks).Take(200).Select(x=>x.Text));
                int han=sample.Count(ch=>ch>='\u3400' && ch<='\u9fff');
                if (han>0 && han*3>=sample.Count(char.IsLetter)) BookLanguage.IsChecked=true;
                else BookEnglish.IsChecked=true;
            }
            UpdateBookLanguage();
            chapters.SelectedIndex=index;
            if (index>=0) chapters.ScrollIntoView(chapters.SelectedItem);
            if (title.Text=="" && Book.Chapters.Count>0 && Book.Chapters[0].Blocks.Count>0)
                title.Text=Book.Limit(Book.Chapters[0].Title,100);
            if (index<0) cover=false;
            showChecks=narrow && Book.Errors>0;
            updating=false;
            Paint();
        }

        void Export()
        {
            Rescan(Index);
            if(!Btn("Export").IsEnabled) return;
            if(Book.Issues.Count>0 && MessageBox.Show(L("Math and HTML are kept as plain text. Check any open code fences. Continue?",
                "公式和 HTML 将按纯文本保留，请检查未闭合的代码块。继续导出吗？"),"LXChapterFerry",MessageBoxButton.OKCancel,MessageBoxImage.Warning)!=MessageBoxResult.OK) return;
            string name=string.Concat(title.Text.Split(Path.GetInvalidFileNameChars())).TrimEnd('.',' ');
            var d=new SaveFileDialog { FileName=Book.Limit(name,80)+".epub", Filter=L("EPUB book","EPUB 电子书")+"|*.epub",
                DefaultExt=".epub", OverwritePrompt=true, Title=L("Save book","保存电子书") };
            if(d.ShowDialog()==true) Save(d.FileName);
        }

        public bool Save(string file)
        {
            if(!Btn("Export").IsEnabled) return false;
            string t=title.Text.Trim(), a=author.Text.Trim();
            try
            {
                string language=BookLanguage.IsChecked==true?"zh-CN":"en";
                Work(()=> { Epub.Write(Book,t,a,language,file); return true; }, L("Writing EPUB…","正在生成 EPUB…"));
                result=Path.GetFileName(file); note="saved";
            }
            catch { note="fail"; }
            Paint();
            return note=="saved";
        }

        void Help()
        {
            MessageBox.Show(L(
                "1. Drop local UTF-8 Markdown files or press Ctrl+O. The first heading supplies a title you can edit.\n\n2. Select a chapter. Move it with the arrows or Ctrl+Up / Down. Remove only changes this list.\n\n3. Use ![alt](images/photo.png) or JPEG below the chapter folder. Link to selected chapters with [label](file.md#heading-name). Repeated headings get -1, -2. Raw HTML and math appear as text.\n\n4. Edit the source outside the app and press F5. Review the cover and export with Ctrl+S. Reader pagination may differ. Only language is remembered.",
                "1. 拖入本机 UTF-8 Markdown 文件，或按 Ctrl+O 选择。可修改自动填写的书名。\n\n2. 选中章节，用箭头按钮或 Ctrl+上/下 调序。移除只影响列表。\n\n3. 图片须位于章节目录或其子目录，使用 ![说明](图/海.png)，也支持 JPEG。用 [文字](章节.md#标题) 跳至已添加章节，重复标题依次加 -1、-2。HTML 和公式以纯文本显示。\n\n4. 在外部修改文稿后按 F5 复查。检查封面后按 Ctrl+S 导出。阅读器分页可能不同。关闭后只记住语言。"),
                L("How to build a book","制书帮助"),MessageBoxButton.OK,MessageBoxImage.Information);
        }

        public static ImageSource Logo()
        {
            var group=new DrawingGroup();
            using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("icon"))
            {
                var doc=System.Xml.Linq.XDocument.Load(stream);
                foreach(var path in doc.Root.Elements()) group.Children.Add(new GeometryDrawing(
                    Color(path.Attribute("fill").Value),null,Geometry.Parse(path.Attribute("d").Value)));
            }
            return new DrawingImage(group);
        }

        [STAThread]
        static void Main()
        {
            var app=new Application();
            var desk=new Desk(Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA") ?? Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LXChapterFerry","language"));
            var area=SystemParameters.WorkArea;
            var w=new Window { Title="LXChapterFerry", Icon=Logo(), Content=desk, MinWidth=670, MinHeight=420,
                Width=Math.Min(1240,area.Width), Height=Math.Min(820,area.Height), WindowStartupLocation=WindowStartupLocation.CenterScreen };
            w.Closing+=delegate(object sender,System.ComponentModel.CancelEventArgs e) { e.Cancel=desk.Busy; };
            app.Run(w);
        }
    }
}
