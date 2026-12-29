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
using Forms = System.Windows.Forms;

[assembly: AssemblyTitle("LXRefTupelo")]
[assembly: AssemblyProduct("LXRefTupelo")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]
[assembly: AssemblyCopyright("Copyright 2026 xytlx")]

namespace Tupelo
{
    public partial class Desk : Window
    {
        static Brush Paint(string value)
        {
            var b = (SolidColorBrush)new BrushConverter().ConvertFrom(value);
            b.Freeze();
            return b;
        }
        internal static readonly Brush Blue=Paint("#204ED1"), Purple=Paint("#7041C6"), Ink=Paint("#142744"),
            Muted=Paint("#49607F"), Line=Paint("#E2E9F4"), Green=Paint("#00634E"), Mint=Paint("#D5F7ED"),
            Tint=Paint("#F2F6FD"), Chosen=Paint("#DDEAFF"), Hover=Paint("#EAF2FF"), Dark=Paint("#1A2C4C");
        public bool Zh { get; private set; }
        public Commit Selected { get; private set; }
        public Snapshot Data { get; private set; }
        History repo;
        string path, git, problem, suffix, filesError;
        bool updating, busy, closed;
        int request;
        List<GraphRow> rows = new List<GraphRow>();
        List<Commit> hits = new List<Commit>();
        string[] files;
        readonly Grid root;
        readonly ComboBox left, right;
        readonly ListBox timeline, paths;
        readonly TextBox search;
        readonly System.Threading.SemaphoreSlim reader = new System.Threading.SemaphoreSlim(1);
        string preference
        {
            get
            {
                string local = Environment.GetEnvironmentVariable("LOCALAPPDATA");
                if (String.IsNullOrWhiteSpace(local)) throw new IOException();
                return History.Local(Path.Combine(local,"LXRefTupelo","language"));
            }
        }

        [STAThread] static void Main(string[] args)
        {
            var app = new Application();
            app.Run(new Desk(args.Length==1 ? args[0] : null));
        }

        TElement Get<TElement>(string name) where TElement : FrameworkElement
        {
            return (TElement)root.FindName(name);
        }
        Button Btn(string name) { return Get<Button>(name); }
        TextBlock Label(string name) { return Get<TextBlock>(name); }
        void Show(string name, bool visible)
        {
            Get<FrameworkElement>(name).Visibility=visible ? Visibility.Visible : Visibility.Collapsed;
        }
        void Bind(string key, Action fn) { Btn(key).Click += (s,e)=>fn(); }

        public Desk(string initial)
        {
            Width=Math.Min(1260,SystemParameters.WorkArea.Width);
            Height=Math.Min(848,SystemParameters.WorkArea.Height);
            MinWidth=960; MinHeight=540;
            WindowStartupLocation=WindowStartupLocation.CenterScreen;
            Foreground=Ink; FontFamily=new FontFamily("Segoe UI, Microsoft YaHei UI"); FontSize=14;
            TextOptions.SetTextFormattingMode(this,TextFormattingMode.Display);
            var assembly=typeof(Desk).Assembly;
            using(var stream=assembly.GetManifestResourceStream("Layout")) root=(Grid)XamlReader.Load(stream);
            Content=root;
            using (var stream=assembly.GetManifestResourceStream("Mark"))
            {
                var icon = new IconBitmapDecoder(stream,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad);
                Icon=icon.Frames.Last();
                Get<Image>("Mark").Source=Icon;
                Get<Image>("WelcomeMark").Source=Icon;
            }
            left=Get<ComboBox>("LeftRef"); right=Get<ComboBox>("RightRef");
            timeline=Get<ListBox>("Timeline"); paths=Get<ListBox>("Files");
            timeline.ItemTemplate=new DataTemplate { VisualTree=new FrameworkElementFactory(typeof(TimelineRow)) };
            search=Get<TextBox>("Search");
            Bind("Choose",Browse); Bind("Repo",Browse);
            Bind("Chinese",()=>SetLanguage(true)); Bind("English",()=>SetLanguage(false));
            Bind("Help",Help); Bind("Dismiss",()=>Report(null)); Bind("Export",Export);
            Bind("LocateGit",Locate); Bind("Reload",Reload);
            Bind("Swap",()=> {
                if(busy) return;
                updating=true;
                int index=left.SelectedIndex;
                left.SelectedIndex=right.SelectedIndex; right.SelectedIndex=index;
                updating=false;
                Compare();
            });
            Bind("CloseDetails",CloseDetails);
            Bind("Peer",()=>Select(Selected.Peers[0],true));
            Bind("Prev",()=>Find(-1)); Bind("Next",()=>Find(1));
            Bind("Base",()=>Cycle(Data.Side("B"),1));
            Bind("Patch",()=>Cycle(Data.All.Where(c=>c.Match).ToList(),1));
            search.TextChanged += (s,e)=>UpdateHits();
            search.GotKeyboardFocus += (s,e)=>Get<Border>("FindBox").BorderBrush=Blue;
            search.LostKeyboardFocus += (s,e)=>Get<Border>("FindBox").BorderBrush=Line;
            left.SelectionChanged += (s,e)=>Compare(); right.SelectionChanged += (s,e)=>Compare();
            PreviewKeyDown += Keys;
            AllowDrop=true;
            DragOver += (s,e)=> {
                e.Effects = e.Data.GetDataPresent(DataFormats.FileDrop) && !busy ? DragDropEffects.Copy : DragDropEffects.None;
                e.Handled=true;
            };
            Drop += (s,e)=> {
                var a=e.Data.GetData(DataFormats.FileDrop) as string[];
                if(a!=null && a.Length==1 && !busy) Open(a[0]); else Report("repo");
            };
            Closed += (s,e)=> { closed=true; request++; };
            try { Zh=File.ReadAllText(preference)=="zh-CN"; } catch { Zh=false; }
            Translate();
            Loaded += (s,e)=> { if(initial!=null) Open(initial); else Btn("Choose").Focus(); };
        }

        void SetLanguage(bool chinese)
        {
            Zh=chinese;
            Translate();
            try
            {
                var file=preference;
                Directory.CreateDirectory(Path.GetDirectoryName(file));
                File.WriteAllText(file,Zh ? "zh-CN" : "en");
            }
            catch { Report("storage"); }
        }

        void Translate()
        {
            Title="LXRefTupelo   ·   " + T("title");
            root.Language=XmlLanguage.GetLanguage(Zh ? "zh-CN" : "en");
            foreach(string key in new[]{"WelcomeTitle","Intro","Drop","Hint","ReadOnly","ParentsTitle"})
                Label(key).Text=T(key);
            foreach(string key in new[]{"Choose","LocateGit"}) Btn(key).Content=T(key);
            foreach(string key in new[]{"Repo","Reload","Help","Dismiss","Swap","Search","Prev","Next","Base","Patch",
                "CloseDetails","Export","Timeline","LeftRef","RightRef","Hash","Files"})
            {
                var control=Get<FrameworkElement>(key);
                AutomationProperties.SetName(control,T(key));
                control.ToolTip=T(key);
            }
            foreach(string key in new[]{"English","Chinese"})
            {
                bool selected=(key=="Chinese")==Zh;
                Btn(key).Background=selected ? Brushes.White : Dark;
                Btn(key).Foreground=selected ? Ink : Brushes.White;
                AutomationProperties.SetItemStatus(Btn(key),selected ? (Zh?"当前语言":"Selected") : "");
            }
            Label("ExportText").Text=T("Export");
            Label("LeftLabel").Text=Zh?"左":"L"; Label("RightLabel").Text=Zh?"右":"R";
            if(problem!=null) Report(problem,suffix);
            UpdateState(); Redraw(timeline); Details();
        }

        void Report(string code, string extra=null)
        {
            problem=code; suffix=extra;
            Label("Problem").Text=code==null ? "" : T(code) + (extra==null ? "" : "  "+extra);
            Show("Notice",code!=null);
            Show("LocateGit",code=="git");
        }

        void UpdateState()
        {
            bool loaded=Data!=null;
            Show("Workspace",repo!=null); Show("Start",repo==null);
            Show("Export",loaded); Show("Reload",path!=null);
            Btn("Choose").IsEnabled=Btn("Repo").IsEnabled=Btn("Reload").IsEnabled=!busy;
            Btn("Swap").IsEnabled=left.IsEnabled=right.IsEnabled=!busy;
            search.IsEnabled=loaded;
            Label("RepoLabel").Text=path==null ? T("Repo") : new DirectoryInfo(path).Name;
            string status=busy ? T("loading") : T("require");
            if (loaded)
            {
                int matches=Data.All.Count(c=>c.Match);
                var bases=Data.Side("B");
                Btn("Patch").IsEnabled=matches!=0;
                Btn("Base").IsEnabled=bases.Count>0;
                Label("PatchText").Text=T("Patch")+"  "+matches;
                Btn("Base").Content=bases.Count==0 ? T(Data.Shallow ? "missing":"unrelated") :
                    T("Base")+"   "+bases[0].Short+(bases.Count>1 ? "  +"+(bases.Count-1) : "");
                Label("LeftCount").Text=T("L")+"  "+Data.Side("L").Count;
                Label("RightCount").Text=T("R")+"  "+Data.Side("R").Count;
                status=(Data.Shallow ? T("warning")+"  " : "") +
                    (Data.LeftId==Data.RightId ? T("same") : T("notice"));
            }
            else
            {
                Btn("Base").IsEnabled=Btn("Patch").IsEnabled=false;
                Btn("Base").Content=T("Base"); Label("PatchText").Text=T("Patch");
                Label("LeftCount").Text=Label("RightCount").Text="";
            }
            Label("Status").Text=status;
            UpdateHits();
        }

        void Help() { MessageBox.Show(this,T("help"),Title,MessageBoxButton.OK,MessageBoxImage.Information); }
        void Browse()
        {
            using(var picker=new Forms.FolderBrowserDialog { Description=T("Choose"), ShowNewFolderButton=false })
                if (picker.ShowDialog()==Forms.DialogResult.OK) Open(picker.SelectedPath);
        }
        void Locate()
        {
            var dialog=new Microsoft.Win32.OpenFileDialog { Title=T("LocateGit"), Filter="git.exe|git.exe", FileName="git.exe" };
            if (dialog.ShowDialog(this)==true && Path.GetFileName(dialog.FileName).Equals("git.exe",StringComparison.OrdinalIgnoreCase))
            { git=dialog.FileName; Reload(); }
        }
        void Reload() { if(!busy && path!=null) Open(path,true); }

        void Clear()
        {
            request++; Data=null; Selected=null; files=null; filesError=null;
            Show("Inspector",false);
            rows.Clear(); timeline.ItemsSource=null;
            busy=true; Report(null);
        }

        public async void Open(string folder, bool keep=false)
        {
            if (busy) return;
            string a=keep ? left.Text : null, b=keep ? right.Text : null;
            Clear(); repo=null; path=null; UpdateState();
            try
            {
                path=History.Local(folder);
                var next=await Task.Run(()=>History.Open(path,git));
                if (closed) return;
                repo=next;
                updating=true;
                left.ItemsSource=right.ItemsSource=repo.Refs;
                left.SelectedItem=repo.Refs.FirstOrDefault(t=>t.Name==a) ??
                    repo.Refs.FirstOrDefault(t=>t.Name==repo.Current) ?? repo.Refs[0];
                right.SelectedItem=repo.Refs.FirstOrDefault(t=>t.Name==b) ??
                    repo.Refs.FirstOrDefault(t=>t!=left.SelectedItem && (t.Name=="main" || t.Name=="master")) ??
                    repo.Refs.FirstOrDefault(t=>t!=left.SelectedItem) ?? repo.Refs[0];
                updating=false;
                busy=false; Compare();
            }
            catch (Exception e) { updating=false; busy=false; UpdateState(); Report(e.Message); }
        }

        async void Compare()
        {
            if (updating || busy || repo==null || left.SelectedItem==null || right.SelectedItem==null) return;
            Clear();
            var a=(Ref)left.SelectedItem; var b=(Ref)right.SelectedItem;
            left.ToolTip=a.Name; right.ToolTip=b.Name;
            UpdateState();
            try
            {
                var result=await Task.Run(()=>repo.Compare(a,b));
                if (closed) return;
                Data=result;
                rows=GraphRow.Create(this,Data);
                timeline.ItemsSource=rows;
                if(rows.Count>0) timeline.ScrollIntoView(rows[0]);
            }
            catch(Exception e) { Report(e.Message); }
            finally { busy=false; UpdateState(); }
        }

        static void Redraw(DependencyObject obj)
        {
            var cell=obj as TimelineRow;
            if (cell!=null) { cell.Refresh(); return; }
            for(int i=0; i<VisualTreeHelper.GetChildrenCount(obj); i++) Redraw(VisualTreeHelper.GetChild(obj,i));
        }

        public void FocusGraph() { timeline.Focus(); }
        void CloseDetails()
        {
            request++; Selected=null; Show("Inspector",false); Redraw(timeline); FocusGraph(); UpdateHits();
        }
        public async void Select(Commit c,bool scroll)
        {
            if (c==null || busy) return;
            Selected=c;
            int ticket=++request;
            files=null; filesError=null;
            Details();
            if (scroll) timeline.ScrollIntoView(rows.First(r=>r.Left==c || r.Right==c || r.Base==c));
            Redraw(timeline); UpdateHits();
            var rrepo=repo;
            await reader.WaitAsync();
            try
            {
                if (ticket!=request) return;
                var result=await Task.Run(()=>rrepo.Files(c));
                if (ticket==request) files=result;
            }
            catch(Exception e) { if(ticket==request) filesError=e.Message; }
            finally { reader.Release(); }
            if (ticket==request) Details();
        }

        void Details()
        {
            var c=Selected;
            if(c==null) return;
            Show("Inspector",true);
            Label("Kind").Text=T(c.Side)+(c.Merge ? "   /   "+T("merge") : "");
            Label("Kind").Foreground=c.Side=="L" ? Blue : c.Side=="R" ? Purple : Ink;
            Label("Subject").Text=c.Title.Length==0 ? T("untitled") : c.Title;
            Label("Author").Text=c.Author+"    "+c.Date;
            Get<TextBox>("Hash").Text=c.Id;
            Show("MatchNote",c.Match && c.Peers.Count==0);
            Label("MatchNote").Text=T("unresolved");
            Show("Peer",c.Peers.Count>0);
            if (c.Peers.Count>0)
            {
                Btn("Peer").Content=T("Peer")+"   "+c.Peers[0].Short+
                    (c.Peers.Count>1 ? "  +"+(c.Peers.Count-1) : "");
                Btn("Peer").ToolTip=String.Join("\n",c.Peers.Select(p=>p.Short+"  "+p.Title));
            }
            var list=Get<WrapPanel>("Parents"); list.Children.Clear();
            Show("ParentsTitle",c.Parents.Length>0);
            foreach (var hash in c.Parents)
            {
                var parent=Data.All.FirstOrDefault(t=>t.Id==hash);
                var button=new Button { Content=hash.Substring(0,8), FontFamily=new FontFamily("Consolas"),
                    Height=30, Padding=new Thickness(8,0,8,0), Margin=new Thickness(0,1,7,3), IsEnabled=parent!=null,
                    ToolTip=hash+"\n"+(parent==null ? T("outside") : parent.Title) };
                ToolTipService.SetShowOnDisabled(button,true);
                button.Click += (s,e)=>Select(parent,true);
                list.Children.Add(button);
            }
            Label("FilesTitle").Text=T("Files")+(files==null ? "" : "  "+files.Length);
            Label("FileInfo").Text=filesError!=null ? T(filesError) : files==null ? T("reading") :
                files.Length==0 ? T("none") : c.Merge ? T("fromParent") : c.Parents.Length==0 ? T("first") : "";
            Show("FileInfo",Label("FileInfo").Text.Length>0);
            paths.Items.Clear();
            if (files==null) return;
            foreach(var name in files)
            {
                var panel=new DockPanel { Margin=new Thickness(0,5,0,5), ToolTip=name.Substring(3) };
                string code=name.Substring(0,1);
                panel.Children.Add(new TextBlock { Text=T(code), Foreground=code=="A" ? Green : Purple,
                    FontWeight=FontWeights.SemiBold, Width=Zh ? 46 : 66, FontSize=13 });
                panel.Children.Add(new TextBlock { Text=name.Substring(3), TextWrapping=TextWrapping.Wrap, Foreground=Ink });
                AutomationProperties.SetName(panel,T(code)+" "+name.Substring(3));
                paths.Items.Add(panel);
            }
        }

        void Cycle(List<Commit> choices, int direction)
        {
            if(choices.Count==0) return;
            int index=choices.IndexOf(Selected);
            if(index<0 && direction<0) index=0;
            Select(choices[(index+direction+choices.Count)%choices.Count],true);
        }
        void Find(int direction) { Cycle(hits,direction); }
        void UpdateHits()
        {
            string q=search.Text.Trim();
            Show("Hint",search.Text.Length==0);
            hits=q.Length==0 || Data==null ? new List<Commit>() : Data.All.Where(c=>c.Contains(q)).ToList();
            Btn("Next").IsEnabled=Btn("Prev").IsEnabled=hits.Count>0;
            Label("Hits").Text=q.Length==0 ? "" : hits.Count==0 ? T("noHits") :
                hits.Contains(Selected) ? (hits.IndexOf(Selected)+1)+"/"+hits.Count : hits.Count.ToString();
        }

        void Keys(object sender, KeyEventArgs e)
        {
            bool ctrl=Keyboard.Modifiers==ModifierKeys.Control;
            if(e.Key==Key.F1) Help();
            else if(ctrl && e.Key==Key.O && !busy) Browse();
            else if(e.Key==Key.F5 && !busy) Reload();
            else if(ctrl && e.Key==Key.F && Data!=null) { search.Focus(); search.SelectAll(); }
            else if(e.Key==Key.Enter && search.IsKeyboardFocusWithin) Find(Keyboard.Modifiers==ModifierKeys.Shift ? -1 : 1);
            else if(e.Key==Key.Escape && !left.IsDropDownOpen && !right.IsDropDownOpen)
            {
                if (problem!=null) Report(null);
                else if(Selected!=null) CloseDetails();
                else search.Clear();
            }
            else if(timeline.IsKeyboardFocusWithin && Data!=null &&
                (e.Key==Key.Down || e.Key==Key.Up || e.Key==Key.Left || e.Key==Key.Right || e.Key==Key.Home || e.Key==Key.End))
            {
                int i=rows.FindIndex(item=>Selected!=null && (item.Left==Selected || item.Right==Selected || item.Base==Selected));
                if(e.Key==Key.Home) i=0;
                if(e.Key==Key.End) i=rows.Count-1;
                if(e.Key==Key.Down) i++; else if(e.Key==Key.Up) i--;
                var r=rows[Math.Max(0,Math.Min(i,rows.Count-1))];
                bool toRight=e.Key==Key.Right || (e.Key!=Key.Left && Selected!=null && Selected.Side=="R");
                Select(r.Base ?? (toRight ? r.Right : r.Left) ?? r.Left ?? r.Right,true);
            }
            else return;
            e.Handled=true;
        }

        void Export()
        {
            if(Data==null || MessageBox.Show(this,T("privacy"),T("Export"),MessageBoxButton.YesNo,MessageBoxImage.Question)!=MessageBoxResult.Yes) return;
            var dialog=new Microsoft.Win32.SaveFileDialog { Title=T("Export"),Filter=T("Export")+"|*.txt",
                DefaultExt=".txt",FileName="LXRefTupelo-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".txt",OverwritePrompt=false };
            if(dialog.ShowDialog(this)==true)
            {
                try { Data.Save(dialog.FileName,Zh); Report("saved",Path.GetFileName(dialog.FileName)); }
                catch(Exception e) { Report(e.Message); }
            }
        }
    }
}