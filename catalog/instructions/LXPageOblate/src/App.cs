using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;

using System.Collections.Generic;
using Microsoft.Win32;
using Path=System.IO.Path;
[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyFileVersion("0.1.1.0")]
[assembly: AssemblyTitle("LXPageOblate")]
[assembly: AssemblyProduct("LXPageOblate")]
[assembly: AssemblyCopyright("Copyright © 2026 xytlx")]

namespace PagePack {
    static class Entry {
        [STAThread] static void Main() {
            var app=new Application();
            var desk=new Desk(Environment.GetCommandLineArgs().Skip(1).Contains("--temporary")?null:
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LXPageOblate"));
            app.Run(desk.View);
        }
    }

    public sealed partial class Desk {
        public Window View { get; private set; }
        public bool Chinese { get; private set; }
        public string State { get; private set; }
        public bool Busy { get {return job!=null;} }
        public int Start {get;private set;}
        public int Pages {get {return book==null ? 0:book.Count;}}
        public int Selected {get {return picked.Length;}}
        readonly string pref;
        readonly Dictionary<string,FrameworkElement> labels=new Dictionary<string,FrameworkElement>();
        Book book;
        CancellationTokenSource job;
        bool sample,closing,volatileLanguage,formatError;
        int[] picked=new int[0];
        int edge=1800,detail,done,total;
        string saved;
        long savedBytes;
        List<BitmapSource> sheet=new List<BitmapSource>();
        TextBox Range {get {return Get<TextBox>("Range");}}
        TextBox Question {get {return Get<TextBox>("Question");}}
        T Get<T>(string key) where T:FrameworkElement {return (T)View.FindName(key);}
        Button Btn(string key) {return Get<Button>(key);}
        void Text(string key,string value) {Get<TextBlock>(key).Text=value;}
        void Visible(string key,bool value) {Get<FrameworkElement>(key).Visibility=value?Visibility.Visible:Visibility.Collapsed;}
        string L(string en,string zh) {return Chinese?zh:en;}
        static Brush Color(string hex) {return (Brush)new BrushConverter().ConvertFromString(hex);}
        static void Label(FrameworkElement item,string text) {
            AutomationProperties.SetName(item,text);
            item.ToolTip=text;
        }
        static BitmapSource ImageOf(byte[] bytes) {
            using(var stream=new MemoryStream(bytes)) {
                var img=BitmapFrame.Create(stream,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad);
                img.Freeze();return img;
            }
        }
        void Bind(string button,Action action) {Btn(button).Click+=(s,e)=>action();}
        void Register(FrameworkElement e) {
            if(e.Tag is string) labels.Add(labels.Count.ToString(),e);
            foreach(object v in LogicalTreeHelper.GetChildren(e)) if(v is FrameworkElement) Register((FrameworkElement)v);
        }

        public Desk(string userFolder) {
            pref=userFolder;
            try {Chinese=pref!=null && File.ReadAllText(Path.Combine(pref,"language"))=="zh-CN";} catch {Chinese=false;}
            var asm=Assembly.GetExecutingAssembly();
            using(var resource=asm.GetManifestResourceStream("Desk.xaml")) View=(Window)XamlReader.Load(resource);
            using(var ico=System.Drawing.Icon.ExtractAssociatedIcon(asm.Location))
                if(ico!=null) View.Icon=System.Windows.Interop.Imaging.CreateBitmapSourceFromHIcon(ico.Handle,Int32Rect.Empty,BitmapSizeOptions.FromEmptyOptions());
            View.Width=Math.Min(1360,SystemParameters.WorkArea.Width-20);
            View.Height=Math.Min(900,SystemParameters.WorkArea.Height-20);
            Register(View);
            BuildTiles();
            Start=1;
            State="empty";
            Bind("En",()=>SetLanguage(false)); Bind("Zh",()=>SetLanguage(true));
            Bind("Open",Choose); Bind("Example",()=>{ if(ConfirmReplace()) LoadFile(null); });
            Bind("Help",Help); Bind("Save",ChooseZip); Bind("Reveal",ShowZip);
            Bind("Cancel",Stop);
            Bind("Next",()=>Turn(6));Bind("Previous",()=>Turn(-6));
            Bind("Back",Back);Bind("ZoomIn",()=>Magnify(1.35)); Bind("ZoomOut",()=>Magnify(1/1.35));
            Bind("ToggleDetail",()=>Toggle(detail));
            Bind("All",()=>SelectPages(0));Bind("Odd",()=>SelectPages(1));Bind("Even",()=>SelectPages(2));
            Bind("Clear",()=>Range.Clear());
            Bind("Light",()=>Quality(1200));Bind("Normal",()=>Quality(1800));Bind("Fine",()=>Quality(2600));
            Range.TextChanged+=(s,e)=> {ParseRange(); Edited();};
            Question.TextChanged+=(s,e)=> {Visible("Placeholder",Question.Text.Length==0);Edited();};
            View.PreviewKeyDown+=Key;
            View.Loaded+=(s,e)=> {Btn("Open").Focus();LoadFile(null);};
            View.Closing+=(s,e)=> { if(Busy) {closing=true; e.Cancel=true; Stop();} };
            View.Closed+=(s,e)=> { if(book!=null) book.Dispose(); };
            Translate();
        }
        void SetLanguage(bool zh) {
            Chinese=zh;
            try {
                Directory.CreateDirectory(pref);
                File.WriteAllText(Path.Combine(pref,"language"),zh?"zh-CN":"en");
                volatileLanguage=false;
            } catch {volatileLanguage=true;}
            Translate();
        }
        void Translate() {
            View.Language=XmlLanguage.GetLanguage(Chinese?"zh-CN":"en");
            foreach(var item in labels.Values) {
                string label=((string)item.Tag).Split('|')[Chinese?1:0];
                if(item is TextBlock) ((TextBlock)item).Text=label;
                if(item is Button) ((Button)item).Content=label;
            }
            Label(Btn("Open"),L("Open PDF  ·  Ctrl+O","打开 PDF  ·  Ctrl+O"));
            Label(Btn("Save"),L("Export a new ZIP  ·  Ctrl+S","导出为新 ZIP  ·  Ctrl+S"));
            Label(Range,L("Page numbers or ranges","页码或连续范围"));
            Label(Question,L("Optional question, up to 4000 characters","选填问题，最多 4000 个字符"));
            Label(Btn("Previous"),L("Previous six pages","上一组六页"));
            Label(Btn("Next"),L("Next six pages","下一组六页"));
            Label(Btn("ZoomIn"),L("Zoom in","放大"));
            Label(Btn("ZoomOut"),L("Zoom out","缩小"));
            Label(Btn("En"),Chinese?"English":"English ✓");
            Label(Btn("Zh"),Chinese?"简体中文 ✓":"简体中文");
            Active(Btn("En"),!Chinese);Active(Btn("Zh"),Chinese);
            Refresh();
        }
        void Key(object sender,KeyEventArgs e) {
            if(e.Key==System.Windows.Input.Key.Escape) {
                if(Busy) Stop();else if(detail>0) Back();else return;
            } else if(!Busy && Keyboard.Modifiers==ModifierKeys.Control && e.Key==System.Windows.Input.Key.O) Choose();
            else if(!Busy && Keyboard.Modifiers==ModifierKeys.Control && e.Key==System.Windows.Input.Key.S && Btn("Save").IsEnabled) ChooseZip();
            else if(!Busy && e.Key==System.Windows.Input.Key.F1) Help();
            else return;
            e.Handled=true;
        }
        void Help() {
            MessageBox.Show(View,L(
                "Open a local PDF (Ctrl+O) or use the sample. Select thumbnails or enter pages such as 1, 3-5. Use 2-11/3 to pick 2, 5, 8 and 11. Use the magnifier to inspect a page. Esc returns or cancels.\n\nPage 1 includes any cover. Pick up to 60 pages in source order. Larger images help with small labels. Size is estimated from preview PNGs. Unseen pages use the preview average. Scans and fine details can change the result.\n\nExport (Ctrl+S) to a new ZIP, then extract it. Open index.md and the numbered PNGs together. Check the file name, images and your question before sharing. No OCR or uploading.\n\nLimits: 120 MiB, 500 pages, 8192 display units per side, 300 MiB of image data. Protected PDFs are declined.",
                "打开本地 PDF（Ctrl+O）或试用示例。点选缩略图或输入 1, 3-5 等页码。输入 2-11/3 可抽选第 2、5、8、11 页。点放大镜查看细节，按 Esc 返回或取消。\n\n封面计入页码。每次按原顺序最多导出 60 页。图表小字可用更高分辨率。体积按预览 PNG 估算，未浏览的页面按已浏览页面的平均值计算。扫描件和图像细节会影响实际大小。\n\n导出为新 ZIP（Ctrl+S）后解压，配合 index.md 查看各页 PNG。分享前请核对文件名、图像和问题。程序不做文字识别，不上传内容。\n\n限制为 120 MiB、500 页、每边 8192 个显示单位、图像总量 300 MiB。拒绝受保护的 PDF。"),
                L("Using LXPageOblate","使用 LXPageOblate"),MessageBoxButton.OK,MessageBoxImage.Information);
        }
        bool ConfirmReplace() {
            return Question.Text.Length==0 || MessageBox.Show(View,
                L("Opening another document clears the current question. Continue?","打开其他文档将清空当前问题，是否继续？"),
                "LXPageOblate",MessageBoxButton.YesNo,MessageBoxImage.Question)==MessageBoxResult.Yes;
        }
        void Choose() {
            var dlg=new OpenFileDialog {Title=L("Open PDF","打开 PDF"),Filter="PDF (*.pdf)|*.pdf",Multiselect=false,CheckFileExists=true};
            if(dlg.ShowDialog(View)==true && ConfirmReplace()) LoadFile(dlg.FileName);
        }
        void ChooseZip() {
            var dlg=new SaveFileDialog {Title=L("Create a new ZIP","创建新 ZIP"),Filter="ZIP (*.zip)|*.zip",DefaultExt=".zip",FileName="Pages-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".zip",OverwritePrompt=false};
            if(dlg.ShowDialog(View)==true) Export(dlg.FileName);
        }
        void ShowZip() {
            try {
                if(!File.Exists(saved)) throw new FileNotFoundException();
                System.Diagnostics.Process.Start(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe"),"/select,\""+saved+"\"");
            } catch {State="destination"; Refresh();}
        }
        void Stop() {
            if(job==null) return;
            job.Cancel();Btn("Cancel").IsEnabled=false;Status();
        }
        void Work(string kind,Func<CancellationToken,Action> run) {
            if(Busy) return;
            job=new CancellationTokenSource();
            var token=job.Token;
            State=kind;done=0;
            Refresh();
            Task.Run(delegate {
                Action update=null;
                string error=null;
                try { update=run(token); }
                catch(OperationCanceledException) {error="cancel";}
                catch(InvalidDataException ex) {error=ex.Message;}
                catch(Exception ex) {
                    error=kind=="export"?"destination":ex.GetBaseException().HResult==unchecked((int)0x8007052B)?"protected":"invalid";
                }
                View.Dispatcher.BeginInvoke(new Action(delegate {
                    job.Dispose();job=null;
                    State=error??"ready";
                    if(update!=null) update();
                    Refresh();
                    if(closing) View.Close();
                }));
            });
        }
        static List<BitmapSource> Thumbs(Book doc,int first,CancellationToken token) {
            var images=new List<BitmapSource>();
            for(int n=first;n<=Math.Min(first+5,doc.Count);n++) images.Add(ImageOf(doc.Render(n,520,token)));
            return images;
        }
        public void LoadFile(string path) {
            Work("loading",delegate(CancellationToken token) {
                var next=path==null?Book.Read(Sample.Build(),"Estuary Atlas.pdf",token):Book.Open(path,token);
                try {
                    var images=Thumbs(next,1,token);
                    token.ThrowIfCancellationRequested();
                    return delegate {
                        if(book!=null) book.Dispose();
                        Question.Clear();
                        book=next;sheet=images;sample=path==null;
                        Start=1;detail=0; Get<Image>("Full").Source=null;
                        Range.Text=sample?"1, 3, 5":"1";
                        ParseRange();
                    };
                } catch {next.Dispose();throw;}
            });
        }
        void Turn(int amount) {
            int first=Start+amount;
            if(first<1 || first>Pages) return;
            Work("loading",delegate(CancellationToken token) {
                var images=Thumbs(book,first,token);
                return delegate { Start=first;sheet=images;detail=0;Get<Image>("Full").Source=null; };
            });
        }
        void Inspect(int n) {
            Work("loading",delegate(CancellationToken token) {
                var img=ImageOf(book.Render(n,1800,token));
                return delegate {
                    detail=n;
                    // The detail panel is still collapsed. Fit against the visible contact sheet.
                    var full=Get<Image>("Full");
                    full.Source=img;
                    full.Width=Math.Max(160,Math.Min(Get<Panel>("Tiles").ActualWidth-40,
                        (Get<Panel>("Tiles").ActualHeight-76)*img.Width/img.Height));
                    Get<ScrollViewer>("Pan").ScrollToHome();
                    Visible("Detail",true);Btn("Back").Focus();
                };
            });
        }
        void Magnify(double factor) {
            var img=Get<Image>("Full");
            img.Width=Math.Max(100,Math.Min(3600,img.Width*factor));
        }
        void Back() {
            int n=detail;
            detail=0;Get<Image>("Full").Source=null;
            Refresh();Btn("Zoom"+(n-Start+1)).Focus();
        }
        void Quality(int value) {edge=value;Edited();}
        void Toggle(int page) {
            if(page<1 || page>Pages) return;
            var set=new SortedSet<int>(picked);
            if(!set.Remove(page)) set.Add(page);
            Range.Text=Picks.Format(set);
        }
        void SelectPages(int mode) {
            Range.Text=Picks.Format(Enumerable.Range(1,Pages).Where(n=>mode==0 || n%2==mode%2));
        }
        void ParseRange() {
            formatError=false;
            try {picked=Picks.Parse(Range.Text,Pages);}
            catch(InvalidDataException) {
                picked=new int[0]; formatError=!string.IsNullOrWhiteSpace(Range.Text);
            }
        }
        void Edited() {
            if(!Busy && book!=null) State="ready";
            Refresh();
        }
        public void Export(string path) {
            if(book==null || Selected==0 || Selected>Pack.Limit) return;
            string range=Range.Text,question=Question.Text;
            bool zh=Chinese;
            int pixels=edge;
            total=Selected;
            Work("export",delegate(CancellationToken token) {
                Pack.Write(book,range,pixels,question,zh,path,token,
                    i=>View.Dispatcher.BeginInvoke(new Action(()=>{done=i;Status();})));
                long size=new FileInfo(path).Length;
                return delegate {State="done";saved=path;savedBytes=size;};
            });
        }
    }
}
