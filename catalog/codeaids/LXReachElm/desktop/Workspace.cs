using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Automation;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Interop;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using Forms = System.Windows.Forms;

public class Reference {
    public string source { get; set; }
    public string file { get; set; }
    public int line { get; set; }
}
public class Row {
    public string id { get; set; }
    public string file { get; set; }
    public int line { get; set; }
    public string reason { get; set; }
    public string state { get; set; }
    public string coverage { get; set; }
    public int[] body { get; set; }
    public string[] path { get; set; }
    public string[] peers { get; set; }
    public string[] links { get; set; }
    public Reference[] refs { get; set; }
    public int refCount { get; set; }
    public bool @static { get; set; }
    public bool truncated { get; set; }
}
public class Issue {
    public string file { get; set; }
    public string code { get; set; }
    public int line { get; set; }
}
public class Report {
    public string error { get; set; }
    public string[] entries { get; set; }
    public string[] modules { get; set; }
    public string[] @public { get; set; }
    public bool complete { get; set; }
    public Row[] rows { get; set; }
    public Issue[] issues { get; set; }
}
public class Choice {
    public string Id { get; set; }
    public bool Entry { get; set; }
    public bool Public { get; set; }
    public string EntryLabel { get; set; }
    public string PublicLabel { get; set; }
}
public class Line {
    public Row Item { get; set; }
    public string Name { get { return Item.id.Split('.').Last(); } }
    public string Place { get { return Item.file + ":" + Item.line; } }
    public string Hint { get { return Item.id + "   " + Place; } }
    public string Verdict { get; set; }
    public Brush Ink { get; set; }
    public override string ToString() { return Hint + " " + Verdict; }
}

internal partial class Workspace {
    readonly Window win;
    readonly ListBox list, roots;
    readonly TextBox search, rootSearch;
    readonly Canvas plot;
    readonly StackPanel facts;
    readonly string pref = Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA") ?? Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LXReachElm","language");
    readonly Dictionary<string,Dictionary<string,string>> labels =
        Host.Json().Deserialize<Dictionary<string,Dictionary<string,string>>>(Host.Text("labels"));
    readonly string[] filters = {"all","candidate","keep","unknown"};
    string savedFile;
    string lang = "en", folder, reportFile, message = "idle", filter = "all";
    bool busy;
    Report report;
    List<Choice> choices;
    Row current;
    T Get<T>(string name) where T:class { return win.FindName(name) as T; }
    Button B(string name) { return Get<Button>(name); }
    TextBlock Label(string name) { return Get<TextBlock>(name); }
    string L(string name) { return labels[lang][name]; }
    static Brush Color(string hex) { return (Brush)new BrushConverter().ConvertFromString(hex); }
    static readonly Dictionary<string,string> Ink = new Dictionary<string,string> {
        {"candidate","#92BBFF"}, {"keep","#5FE8C7"}, {"unknown","#C8AEFF"} };
    static readonly Dictionary<string,string> Mark = new Dictionary<string,string> {
        {"candidate","◇  "}, {"keep","●  "}, {"unknown","△  "} };
    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int val, int size);

    public Workspace(Window window, string[] args) {
        win = window;
        list = Get<ListBox>("Results");
        roots = Get<ListBox>("Roots");
        search = Get<TextBox>("Search");
        rootSearch = Get<TextBox>("RootSearch");
        plot = Get<Canvas>("Plot");
        facts = Get<StackPanel>("Facts");
        try { if (File.ReadAllText(pref) == "zh-CN") lang = "zh-CN"; } catch { }
        int opt = Array.IndexOf(args, "--lang");
        if (opt >= 0 && opt + 1 < args.Length) lang = args[opt+1] == "zh-CN" ? "zh-CN" : "en";
        win.Width = Math.Min(win.Width, SystemParameters.WorkArea.Width - 12);
        win.Height = Math.Min(win.Height, SystemParameters.WorkArea.Height - 12);
        win.SourceInitialized += delegate {
            int val = 1;
            DwmSetWindowAttribute(new WindowInteropHelper(win).Handle, 20, ref val, 4);
            win.Icon = Imaging.CreateBitmapSourceFromHIcon(System.Drawing.Icon.ExtractAssociatedIcon(
                System.Reflection.Assembly.GetExecutingAssembly().Location).Handle, Int32Rect.Empty,
                System.Windows.Media.Imaging.BitmapSizeOptions.FromEmptyOptions());
        };
        win.Loaded += delegate {
            if (args.Length > 0 && !args[0].StartsWith("--")) {
                int n = Array.IndexOf(args, "--coverage");
                StartProject(args[0], n > 0 && n+1 < args.Length ? args[n+1] : null);
            }
        };
        win.PreviewKeyDown += OnKey;
        B("English").Click += delegate { Switch("en"); };
        B("Chinese").Click += delegate { Switch("zh-CN"); };
        B("Open").Click += delegate { Open(); };
        B("Refresh").Click += delegate { Scan(Options()); };
        B("Coverage").Click += delegate {
            var dlg = new Microsoft.Win32.OpenFileDialog { Filter = L("report")+"|*.json" };
            if (dlg.ShowDialog(win) == true) { reportFile = dlg.FileName; Scan(Options()); }
        };
        B("Remove").Click += delegate { reportFile = null; Scan(Options()); };
        B("Export").Click += delegate { ExportReview(); };
        B("Save").Click += delegate { WriteReview(); };
        B("Dismiss").Click += delegate { CloseOverlay(); };
        B("Browse").Click += delegate {
            using (var dlg=new Forms.FolderBrowserDialog {Description=L("Browse"), ShowNewFolderButton=false}) {
                if (dlg.ShowDialog()==Forms.DialogResult.OK)
                    Get<TextBox>("Dest").Text=Path.Combine(dlg.SelectedPath,"LXReachElm-review.json");
            }
        };
        B("Scope").Click += delegate { Choose(); };
        B("Cancel").Click += delegate { CloseOverlay(); };
        B("Apply").Click += delegate {
            CloseOverlay();
            Scan(new { entries=choices.Where(c=>c.Entry).Select(c=>c.Id).ToArray(),
                       @public=choices.Where(c=>c.Public).Select(c=>c.Id).ToArray(),
                       complete=Get<CheckBox>("Confirm").IsChecked == true });
        };
        B("Notices").Click += delegate {
            var text = new TextBox { Text=Host.Text("notices"), IsReadOnly=true,
                TextWrapping=TextWrapping.Wrap, VerticalScrollBarVisibility=ScrollBarVisibility.Auto,
                Background=Color("#0E1D34"), Foreground=Brushes.White, Padding=new Thickness(18), FontSize=14 };
            new Window { Title=L("lic"), Content=text, Owner=win, Width=700, Height=550,
                         WindowStartupLocation=WindowStartupLocation.CenterOwner }.ShowDialog();
        };
        foreach (string f in filters) {
            FilterButton(f).Click += delegate { filter=f; RefreshList(); };
        }
        search.TextChanged += delegate { RefreshList(); };
        rootSearch.TextChanged += delegate { FilterRoots(); };
        list.SelectionChanged += delegate {
            current = list.SelectedItem == null ? null : ((Line)list.SelectedItem).Item;
            Get<ScrollViewer>("Details").ScrollToTop();
            Evidence();
        };
        plot.SizeChanged += delegate { Draw(); };
        Render();
    }

    Button FilterButton(string f) { return B(char.ToUpperInvariant(f[0])+f.Substring(1)); }
    void Switch(string language) {
        lang = language;
        try {
            Directory.CreateDirectory(Path.GetDirectoryName(pref));
            File.WriteAllText(pref,lang,new UTF8Encoding(false));
        } catch { message = "temp"; }
        double offset = Get<ScrollViewer>("Details").VerticalOffset;
        Render();
        Get<ScrollViewer>("Details").ScrollToVerticalOffset(offset);
    }
    void Render() {
        win.Language = XmlLanguageFor(lang);
        foreach (string key in labels[lang].Keys) {
            object e = win.FindName(key);
            if (e is Button) ((Button)e).Content = L(key);
            else if (e is TextBlock) ((TextBlock)e).Text = L(key);
            else if (e is CheckBox) ((CheckBox)e).Content = L(key);
        }
        foreach (string key in new []{"Search","RootSearch","Results","Roots"}) {
            string value=L(key=="Search" ? "SearchTitle" : key=="Results" ? "Functions" :
                           key=="Roots" ? "ScopeTitle" : "RootSearch");
            AutomationProperties.SetName(Get<FrameworkElement>(key),value);
            Get<FrameworkElement>(key).ToolTip=value;
        }
        Label("ScopeFind").Text=L("SearchTitle");
        StyleButton(B("English"),lang=="en");
        StyleButton(B("Chinese"),lang=="zh-CN");
        Label("Project").Text=folder==null ? L("folder") : new DirectoryInfo(folder).Name;
        Label("Project").ToolTip=folder;
        B("Open").IsEnabled=!busy;
        B("Refresh").IsEnabled=!busy && folder!=null;
        B("Scope").IsEnabled=B("Coverage").IsEnabled=report!=null && !busy;
        B("Export").IsEnabled=report!=null && !busy && report.rows.Length>0;
        B("Remove").Visibility=reportFile==null?Visibility.Collapsed:Visibility.Visible;
        B("Remove").IsEnabled=!busy;
        if (reportFile!=null) {
            string name=Path.GetFileName(reportFile);
            B("Remove").Content=(name.Length>15 ? name.Substring(0,12)+"…" : name)+"   ×";
            B("Remove").ToolTip=L("Remove")+" · "+name;
            AutomationProperties.SetName(B("Remove"),L("Remove"));
        }
        Label("Counts").Text=report==null ? "" : string.Format(L("counts"),report.modules.Length,report.entries.Length,report.@public.Length);
        SetMessage();
        RefreshList();
    }
    static System.Windows.Markup.XmlLanguage XmlLanguageFor(string lang) {
        return System.Windows.Markup.XmlLanguage.GetLanguage(lang);
    }
    static void StyleButton(Button b, bool active) {
        b.Background=Color(active?"#244776":"#142843");
        b.BorderBrush=Color(active?"#5385BD":"#293F5B");
        b.Foreground=Color(active?"#FFFFFF":"#BBD1EE");
    }
    void SetMessage() {
        string m=L(message);
        if (message=="saved") m+="    ·    "+savedFile;
        if (message=="ok" && report!=null) {
            if (report.issues.Length>0) m = L(report.issues[0].code)+"   ·   "+report.issues[0].file;
            else if (!report.complete || report.entries.Length+report.@public.Length==0) m=L("scopeopen");
        }
        Label("Message").Text=L("read")+"    /    "+m;
        Label("Message").ToolTip=m;
    }
    void Open() {
        using(var dlg=new Forms.FolderBrowserDialog {Description=L("folder"), ShowNewFolderButton=false}) {
            if (dlg.ShowDialog()==Forms.DialogResult.OK) StartProject(dlg.SelectedPath,null);
        }
    }
    void StartProject(string path,string coverage) {
        folder=Path.GetFullPath(path);
        reportFile=coverage;
        filter="all";
        report=null;
        search.Clear();
        Scan(new {});
    }
    object Options() {
        if (report==null) return new {};
        return new { report.entries,report.@public,report.complete };
    }
    async void Scan(object options) {
        if (busy) return;
        busy=true;
        message="working";
        string selected=current==null?null:current.id;
        string input=Host.Json().Serialize(new {root=folder,coverage=reportFile,args=options});
        report=null;
        Render();
        try {
            var result=await Task.Run(()=> Host.Json().Deserialize<Report>(Host.Invoke(input,null)));
            if (result.error!=null) message=result.error;
            else {
                report=result;
                current=report.rows.FirstOrDefault(x=>x.id==selected);
                message="ok";
            }
        } catch { message="invalid"; }
        busy=false;
        Render();
    }
    void RefreshList() {
        var rows=report==null ? new Row[0] : report.rows;
        string id=current==null ? null : current.id;
        foreach(string f in filters) {
            var b=FilterButton(f);
            b.Content=L(f)+"  "+rows.Count(x=>f=="all" || x.state==f);
            StyleButton(b,f==filter);
        }
        string s=search.Text.Trim();
        var lines=rows.Where(x=>(filter=="all" || filter==x.state) &&
            (x.id+" "+x.file).IndexOf(s,StringComparison.OrdinalIgnoreCase)>=0)
            .OrderBy(x=>Array.IndexOf(filters,x.state))
            .Select(x=>new Line { Item=x, Ink=Color(Ink[x.state]), Verdict=Mark[x.state]+L(x.state) }).ToList();
        list.ItemsSource=lines;
        Label("Empty").Text=lines.Count>0 ? "" : L(busy?"working":folder==null?"folder":rows.Length==0?"none":"nomatch");
        if (lines.Count>0) {
            list.SelectedItem=lines.FirstOrDefault(x=>x.Item.id==id)??lines[0];
            list.ScrollIntoView(list.SelectedItem);
        } else { current=null; Evidence(); }
    }
    void Choose() {
        if (report==null) return;
        choices=report.modules.Concat(report.rows.Select(r=>r.id)).Distinct().Select(x=>new Choice{
            Id=x, Entry=report.entries.Contains(x), Public=report.@public.Contains(x),
            EntryLabel=L("EntryLabel")+" "+x, PublicLabel=L("PublicLabel")+" "+x
        }).ToList();
        rootSearch.Clear();
        FilterRoots();
        Get<CheckBox>("Confirm").IsChecked=report.complete;
        Get<Border>("Overlay").Visibility=Visibility.Visible;
        Get<Grid>("Work").IsEnabled=false;
        rootSearch.Focus();
    }
    void FilterRoots() {
        roots.ItemsSource=choices.Where(x=>x.Id.IndexOf(rootSearch.Text.Trim(),StringComparison.OrdinalIgnoreCase)>=0).ToList();
    }
    void CloseOverlay() {
        bool saving=Get<Border>("SavePanel").Visibility==Visibility.Visible;
        Get<Border>("SavePanel").Visibility=Visibility.Collapsed;
        Get<Border>("Overlay").Visibility=Visibility.Collapsed;
        Get<Grid>("Work").IsEnabled=true;
        B(saving?"Export":"Scope").Focus();
    }
    void OnKey(object sender,KeyEventArgs e) {
        if (!Get<Grid>("Work").IsEnabled) {
            if (e.Key==Key.Escape) { CloseOverlay(); e.Handled=true; }
            return;
        }
        if (busy || Keyboard.Modifiers!=ModifierKeys.Control) return;
        if (e.Key==Key.O) Open();
        else if (e.Key==Key.F) { search.Focus(); search.SelectAll(); }
        else if (e.Key==Key.E && report!=null) Choose();
        else if (e.Key==Key.S && B("Export").IsEnabled) ExportReview();
        else return;
        e.Handled=true;
    }
    void ExportReview() {
        var parentDir=Directory.GetParent(folder);
        var box=Get<TextBox>("Dest");
        box.Text=Path.Combine(parentDir==null ? Path.GetTempPath() : parentDir.FullName,"LXReachElm-review.json");
        AutomationProperties.SetName(box,L("Dest"));
        Label("SaveError").Text="";
        Get<Border>("SavePanel").Visibility=Visibility.Visible;
        Get<Grid>("Work").IsEnabled=false;
        box.Focus();
        box.SelectAll();
    }
    void WriteReview() {
        try {
            string raw=Get<TextBox>("Dest").Text.Trim();
            if (raw.Length<4 || raw[1]!=':' || !char.IsLetter(raw[0]) ||
                (raw[2]!='\\' && raw[2]!='/') || raw.IndexOf(':',2)>=0 ||
                !raw.EndsWith(".json",StringComparison.OrdinalIgnoreCase)) {
                Label("SaveError").Text=L("outside");
                return;
            }
            var dest=Path.GetFullPath(raw);
            var parent=new FileInfo(dest).Directory;
            bool safe=!dest.StartsWith(Path.GetFullPath(folder).TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase);
            for (;parent!=null;parent=parent.Parent)
                if ((parent.Attributes & FileAttributes.ReparsePoint)!=0) safe=false;
            if (!safe || File.Exists(dest) || dest.StartsWith(@"\\") || dest.IndexOf(':',2)>=0) {
                Label("SaveError").Text=L("outside");
                return;
            } else {
                var export=new { title=L("goal"),language=lang,
                    review=new {report.modules,report.entries,report.@public,report.complete,report.issues,report.rows},
                    decisions=report.rows.Select(x=>new {x.id,decision=L(x.state),reason=L(x.reason),coverage=CoverageText(x)}).ToArray() };
                var bytes=Encoding.UTF8.GetBytes(Host.Json().Serialize(export));
                using (var fs=new FileStream(dest,FileMode.CreateNew,FileAccess.Write)) fs.Write(bytes,0,bytes.Length);
                message="saved";
                savedFile=dest;
            }
        } catch { Label("SaveError").Text=L("savefail"); return; }
        CloseOverlay();
        SetMessage();
    }
}

