
using System;
using System.Linq;
using System.Text;
using System.IO;
using System.Collections.Generic;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Web.Script.Serialization;

[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyTitle("LXStashPoppy")]
[assembly: AssemblyCopyright("Copyright © 2026 xytlx")]

namespace LX {
    public sealed class Desk : Window {
        static Stream Asset(string name) {return typeof(Desk).Assembly.GetManifestResourceStream(name);}
        static SolidColorBrush ColorOf(string code) {
            var b=(SolidColorBrush)new BrushConverter().ConvertFrom(code);b.Freeze();return b;
        }
        static readonly Brush Ink=ColorOf("#172443"), Blue=ColorOf("#264DD0"), Sub=ColorOf("#4E6281"),
            Purple=ColorOf("#6342BB"), Teal=ColorOf("#007264"), Pale=ColorOf("#EDF3FF");
        readonly Dictionary<string,Dictionary<string,string>> words;
        readonly string preference;
        readonly HashSet<string> selected=new HashSet<string>();
        readonly ListBox stack;
        readonly TextBox name;
        string lang="en",message="",extra="";
        bool busy,unsaved,failed;
        Repo repo;
        State state;
        Plan plan;
        T Get<T>(string id) where T:FrameworkElement {return (T)FindName(id);}
        Button Btn(string id) {return Get<Button>(id);}
        TextBlock Label(string id) {return Get<TextBlock>(id);}
        string L(string key,params object[] data) {return string.Format(words[lang][key],data);}
        void ShowPart(string id,bool visible) {
            Get<FrameworkElement>(id).Visibility=visible?Visibility.Visible:Visibility.Collapsed;
        }
        static void A11y(DependencyObject el,string label) {AutomationProperties.SetName(el,label);}
        public Desk(string prefs) {
            preference=prefs;
            try {if(File.ReadAllText(prefs)=="zh-CN") lang="zh-CN";} catch(Exception) {}
            using(var stream=new StreamReader(Asset("strings"),Encoding.UTF8))
                words=new JavaScriptSerializer().Deserialize<Dictionary<string,Dictionary<string,string>>>(stream.ReadToEnd());
            Title="LXStashPoppy"; FontFamily=new FontFamily("Segoe UI, Microsoft YaHei UI");FontSize=14;
            UseLayoutRounding=true; SnapsToDevicePixels=true;
            TextOptions.SetTextFormattingMode(this,TextFormattingMode.Display);
            Width=Math.Min(1120,SystemParameters.WorkArea.Width);Height=Math.Min(758,SystemParameters.WorkArea.Height);
            MinWidth=878; MinHeight=540; WindowStartupLocation=WindowStartupLocation.CenterScreen;
            using(var file=Asset("ui")) {
                var surface=(Grid)XamlReader.Load(file);
                Content=surface; NameScope.SetNameScope(this,NameScope.GetNameScope(surface));
            }
            using(var icon=Asset("icon")) {
                var frames=new IconBitmapDecoder(icon,BitmapCreateOptions.None,BitmapCacheOption.OnLoad).Frames;
                Icon=frames.Last(); Get<Image>("Logo").Source=frames.Last();
            }
            stack=Get<ListBox>("Stack");
            name=Get<TextBox>("NameBox");
            Btn("Choose").Click+=(s,e)=>Browse();
            Btn("FirstOpen").Click+=(s,e)=>Browse();
            Btn("Refresh").Click+=(s,e)=>Reload();
            Btn("Zh").Click+=(s,e)=>Switch("zh-CN");
            Btn("En").Click+=(s,e)=>Switch("en");
            Btn("Clear").Click+=(s,e)=>{selected.Clear();RenderFiles();Update();};
            Btn("PreviewSave").Click+=(s,e)=>Preview(false);
            Btn("PreviewRestore").Click+=(s,e)=>Preview(true);
            Btn("Back").Click+=(s,e)=>Back();
            Btn("Confirm").Click+=(s,e)=>Apply();
            stack.SelectionChanged+=(s,e)=>Update();
            name.TextChanged+=(s,e)=>Update();
            name.KeyDown+=(s,e)=>{if(e.Key==Key.Enter && Btn("PreviewSave").IsEnabled) Preview(false);};
            PreviewKeyDown+=(s,e)=>{
                if(busy) return;
                if(e.Key==Key.Escape && plan!=null) {Back();e.Handled=true;}
                if(e.Key==Key.F5 && repo!=null && plan==null) {Reload();e.Handled=true;}
                if(e.Key==Key.O && Keyboard.Modifiers==ModifierKeys.Control && plan==null) {Browse();e.Handled=true;}
            };
            Closing+=(s,e)=>{if(busy) e.Cancel=true;};
            Render();
        }

        void Browse() {
            using(var dlg=new System.Windows.Forms.FolderBrowserDialog()) {
                dlg.Description=L("selectRoot"); dlg.ShowNewFolderButton=false;
                if(repo!=null) dlg.SelectedPath=repo.Root;
                if(dlg.ShowDialog()==System.Windows.Forms.DialogResult.OK) Open(dlg.SelectedPath);
            }
        }
        void Switch(string code) {
            lang=code;
            try {
                Directory.CreateDirectory(Path.GetDirectoryName(preference));
                File.WriteAllText(preference,code);unsaved=false;
            } catch(Exception){unsaved=true;}
            Render();
        }
        void Status(string key="",string detail="",bool error=false) {
            message=key; extra=detail;failed=error;Update();
        }
        async Task Work(string key,Func<Task> fn) {
            if(busy) return;
            busy=true;
            Get<ProgressBar>("Progress").Visibility=Visibility.Visible;
            Status(key);
            try { await fn(); }
            catch(Guard e) { Status(e.Message,e.Detail,true); }
            catch(Exception) { Status("error","",true); }
            finally {
                busy=false; Get<ProgressBar>("Progress").Visibility=Visibility.Hidden;Update();
            }
        }
        public async void Open(string path) {
            await Work("busy",async ()=>{
                var r=new Repo(path,Git.Find());
                var current=await Task.Run(()=>r.Scan());
                repo=r; state=current; selected.Clear(); name.Clear();plan=null;
                stack.SelectedIndex=-1; Status(); Render();
            });
        }
        async void Reload() {
            if(repo==null || plan!=null) return;
            await Work("busy",async ()=>{
                var next=await Task.Run(()=>repo.Scan());
                selected.IntersectWith(next.Files.Where(c=>c.Ready).Select(c=>c.Path));
                state=next;Status();Render();
            });
        }
        async void Preview(bool restore) {
            if(state==null||plan!=null) return;
            var paths=selected.OrderBy(p=>p,StringComparer.Ordinal).ToArray();
            string text=name.Text; var snap=stack.SelectedItem as ListBoxItem;
            string id=snap==null?null:(string)snap.Tag;
            await Work("checking",async ()=>{
                plan=await Task.Run(()=>restore?repo.Restore(state,id):repo.Save(state,paths,text));
                Status(); Render();
            });
            if(plan!=null) Btn("Back").Focus();
        }
        void Back() {
            bool restore=plan.Taking;
            plan=null;Status();Render();
            if(restore) stack.Focus();else name.Focus();
        }
        async void Apply() {
            if(plan==null||plan.Blocked) return;
            var current=plan;
            await Work("applying",async ()=>{
                try { await Task.Run(()=>repo.Apply(current)); }
                catch {plan=null; Render();throw;}
                plan=null;
                if(!current.Taking) {name.Clear(); selected.Clear();}
                try {
                    state=await Task.Run(()=>repo.Scan());
                    if(!current.Taking) stack.SelectedIndex=-1;
                    Status(current.Taking?"restored":"saved");
                } catch(Exception) {state=null; Status("after","",true);}
                Render();
            });
        }

        void Update() {
            bool loaded=state!=null;
            ShowPart("Workspace",loaded && plan==null);
            ShowPart("Start",!loaded);
            ShowPart("Review",plan!=null);
            ShowPart("Choose",loaded); ShowPart("Refresh",repo!=null);
            ShowPart("BranchBox",loaded);
            Get<Grid>("Workspace").IsEnabled=!busy;
            Get<Grid>("Review").IsEnabled=!busy;
            Btn("Choose").IsEnabled=Btn("Refresh").IsEnabled=!busy && plan==null;
            Btn("FirstOpen").IsEnabled=!busy;
            Btn("Clear").IsEnabled=selected.Count!=0;
            Btn("PreviewSave").IsEnabled=selected.Count!=0 && name.Text.Trim().Length>0 && !busy;
            Btn("PreviewRestore").IsEnabled=stack.SelectedIndex>=0 && !busy;
            Btn("Confirm").IsEnabled=plan!=null && !plan.Blocked && !busy;
            Label("Selected").Text=L("selected",selected.Count);
            int skipped=loaded?state.Files.Count(f=>!f.Ready):0;
            string msg=message!=""?L(message):!loaded?"":plan!=null?
                (plan.Blocked?L("conflict"):L("count",plan.Items.Count)):
                skipped!=0?L("skip",skipped):L("tip");
            Label("Notice").Text=msg+(extra==""?"":"  "+extra);
            Label("Notice").Foreground=failed|| (plan!=null && plan.Blocked)?Purple:
                (message=="saved"||message=="restored"?Teal:Sub);
            Label("PrefError").Text=unsaved?L("pref"):"";ShowPart("PrefError",unsaved);
            ShowPart("Bar",msg.Length>0||unsaved);
        }
        void Render() {
            Language=XmlLanguage.GetLanguage(lang);
            foreach(string code in new[]{"En","Zh"}) {
                bool active=code=="En"?lang=="en":lang=="zh-CN";
                Btn(code).Background=active?Blue:Brushes.White;
                Btn(code).BorderBrush=active?Blue:ColorOf("#BCCCE4");
                Btn(code).Foreground=active?Brushes.White:Ink;
            }
            Btn("FirstOpen").Content=Btn("Choose").Content=L("open"); Label("Prompt").Text=L("start");
            Btn("Refresh").Content=L("refresh");Btn("Refresh").ToolTip="F5";
            Btn("Choose").ToolTip="Ctrl+O";Btn("Back").Content=L("back");Btn("Back").ToolTip="Esc";
            Btn("PreviewSave").Content=L("preview");Btn("PreviewRestore").Content=L("retrieve");
            Btn("Clear").Content=L("clear");
            Label("ChangesTitle").Text=L("changes");Label("StackTitle").Text=L("stashes");
            Label("NameLabel").Text=L("nameLabel"); A11y(name,L("nameLabel"));A11y(stack,L("stashes"));
            Label("FileLabel").Text=Label("FileHeader").Text=L("file");
            Label("IndexLabel").Text=L("stage");Label("WorkLabel").Text=L("work");
            Label("IndexHeader").Text=L("beforeIndex");Label("WorkHeader").Text=L("beforeWork");
            Label("NoChanges").Text=L("noChanges");Label("NoStashes").Text=L("noStash");
            Label("RepoTitle").Text=repo==null?"LXStashPoppy":Path.GetFileName(repo.Root);
            if(state!=null) {
                Label("RepoTitle").ToolTip=repo.Root;
                Label("Branch").Text=state.Branch+"   "+state.Head.Substring(0,8);Label("Branch").ToolTip=state.Branch;
                Label("StackCount").Text=state.Stack.Count.ToString();
                ShowPart("NoChanges",state.Files.Count==0);ShowPart("NoStashes",state.Stack.Count==0);
                RenderFiles(); RenderStack();
                if(plan!=null) RenderPlan();
            }
            Update();
        }

        static TextBlock Text(string value,Brush color,bool strong=false) {
            return new TextBlock{Text=value,Foreground=color,FontWeight=strong?FontWeights.SemiBold:FontWeights.Normal,
                VerticalAlignment=VerticalAlignment.Center,TextTrimming=TextTrimming.CharacterEllipsis,ToolTip=value};
        }
        static Grid Row(params GridLength[] widths) {
            var g=new Grid();
            foreach(var width in widths) g.ColumnDefinitions.Add(new ColumnDefinition{Width=width});
            return g;
        }
        static void Cell(Grid grid,int at,FrameworkElement el) {
            Grid.SetColumn(el,at);grid.Children.Add(el);
        }
        static GridLength Star(double size=1) {return new GridLength(size,GridUnitType.Star);}
        static Border Line(Grid g) {
            return new Border{BorderThickness=new Thickness(0,0,0,1), BorderBrush=ColorOf("#E5EBF5"),Child=g};
        }
        TextBlock ChangeLabel(string key,bool staged) {
            return key=="same"?Text("—",Sub):
                Text(L(key),key=="modified"?(staged?Purple:Teal):Sub,true);
        }
        void RenderFiles() {
            var host=Get<StackPanel>("Files");
            A11y(host,L("filesList"));
            host.Children.Clear();
            foreach(var c in state.Files) {
                var row=Row(new GridLength(58),Star(),new GridLength(123),new GridLength(128));
                row.MinHeight=42;
                var check=new CheckBox{Tag=c.Path,IsChecked=selected.Contains(c.Path),
                    IsEnabled=c.Ready,HorizontalAlignment=HorizontalAlignment.Center,VerticalAlignment=VerticalAlignment.Center,
                    LayoutTransform=new ScaleTransform(1.16,1.16)};
                A11y(check,c.Path+", "+L("stage")+" "+L(c.Stage)+", "+L("work")+" "+L(c.Work));
                row.Background=check.IsChecked==true?Pale:Brushes.White;
                check.Checked+=(s,e)=>{selected.Add(c.Path);row.Background=Pale;Update();};
                check.Unchecked+=(s,e)=>{selected.Remove(c.Path);row.Background=Brushes.White;Update();};
                check.GotKeyboardFocus+=(s,e)=>check.BringIntoView();
                if(c.Ready) {
                    row.Cursor=Cursors.Hand;
                    row.MouseLeftButtonUp+=(s,e)=>{
                        if(!check.IsMouseOver){check.IsChecked=!check.IsChecked;check.Focus();}
                    };
                } else row.ToolTip=L(c.Reason);
                Cell(row,0,check);
                var label=Text(c.Path,c.Ready?Ink:Sub);
                label.Margin=new Thickness(0,0,10,0);label.ToolTip=c.Ready?c.Path:c.Path+"\n"+L(c.Reason);
                Cell(row,1,label);Cell(row,2,ChangeLabel(c.Stage,true));Cell(row,3,ChangeLabel(c.Work,false));
                host.Children.Add(Line(row));
            }
        }
        void RenderStack() {
            var was=stack.SelectedItem as ListBoxItem;
            string current=was==null?null:(string)was.Tag;
            stack.Items.Clear();
            foreach(var snap in state.Stack) {
                var block=new StackPanel();
                var title=Text(snap.Name,Ink,true);title.FontSize=15;block.Children.Add(title);
                var meta=Row(Star(),new GridLength(95));meta.Margin=new Thickness(0,6,0,0);
                var id=Text(snap.Id.Substring(0,9),Blue);
                id.FontFamily=new FontFamily("Consolas");id.ToolTip=snap.Id;id.HorizontalAlignment=HorizontalAlignment.Right;
                var time=Text(snap.Time.ToString("yyyy-MM-dd   HH:mm"),Sub);time.FontSize=13;
                Cell(meta,0,time); Cell(meta,1,id);block.Children.Add(meta);
                var item=new ListBoxItem{Content=block,Tag=snap.Id};
                A11y(item,snap.Name+" "+snap.Id);
                stack.Items.Add(item);
                if(current==snap.Id)stack.SelectedItem=item;
            }
            if(stack.SelectedIndex<0 && stack.Items.Count>0) stack.SelectedIndex=0;
        }
        FrameworkElement VersionView(byte[] bytes,bool staged) {
            var box=new StackPanel { Margin=new Thickness(10,4,10,12) };
            string value;
            string scope=bytes.Length>4096?"slice":(bytes.Length==0?"blank":"full");
            try {
                int n=Math.Min(bytes.Length,4096);
                if(n<bytes.Length) while(n>0 && (bytes[n]&192)==128) --n;
                value=Git.Utf.GetString(bytes,0,n);
                if(value.Any(ch=>char.IsControl(ch)&&ch!='\n'&&ch!='\r'&&ch!='\t')) throw new DecoderFallbackException();
            } catch(DecoderFallbackException) {
                scope="hex";
                value=BitConverter.ToString(bytes,0,Math.Min(bytes.Length,64)).Replace('-',' ');
            }
            var label=L(staged?"stage":"work")+"   ·   "+L(scope);
            var header=Text(label,staged?Purple:Teal,true);
            header.Margin=new Thickness(0,0,0,6);box.Children.Add(header);
            var view=new TextBox{Text=value,IsReadOnly=true,FontFamily=new FontFamily("Consolas, Microsoft YaHei UI"),
                TextWrapping=TextWrapping.Wrap,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,
                Background=ColorOf("#F4F7FD"),Foreground=Ink,BorderThickness=new Thickness(0),
                MinHeight=62,MaxHeight=128,Padding=new Thickness(10,9,10,9)};
            A11y(view,label);box.Children.Add(view);return box;
        }
        void RenderPlan() {
            var host=Get<StackPanel>("PlanItems");
            var open=host.Children.OfType<Border>().Select(x=>x.Child).OfType<Grid>()
                .SelectMany(g=>g.Children.OfType<Expander>()).Where(x=>x.IsExpanded).Select(x=>(string)x.Tag).ToArray();
            host.Children.Clear();A11y(host,L("detail"));
            Label("ReviewTitle").Text=L(plan.Taking?"taking":"saving")+"   /   "+plan.Name;
            Label("ReviewTitle").ToolTip=plan.Name;
            Label("ReviewInfo").Text=(plan.Taking?plan.Id+"   ·   ":"")+"HEAD  "+state.Head.Substring(0,12);
            Label("Warning").Text=L(plan.Blocked?"blocked":plan.Taking?"willTake":"willSave");
            Label("Warning").Foreground=plan.Blocked?Purple:Ink;
            Btn("Confirm").Content=L(plan.Taking?"confirmRestore":"confirmSave");
            foreach(var i in plan.Items) {
                var row=Row(Star(1.4),Star(),Star());row.MinHeight=54;
                var title=Text(i.Path,Ink,true);title.Margin=new Thickness(4,10,12,10);
                title.TextWrapping=TextWrapping.Wrap;
                if(i.Reason!=null) {
                    title.Margin=new Thickness(28,10,12,10);Cell(row,0,title);
                    var error=Text(L(i.Reason),Purple,true);error.TextWrapping=TextWrapping.Wrap;
                    Grid.SetColumnSpan(error,2);Cell(row,1,error);
                } else {
                    var idx=i.FromIndex==i.ToIndex?Text(L("same"),Sub):
                        Text(i.FromIndex.Substring(7,8)+"  →  "+i.ToIndex.Substring(7,8),Purple,true);
                    var wt=i.Before.SequenceEqual(i.After)?Text(L("same"),Sub):
                        Text(i.Before.Length+"  →  "+i.After.Length+"    "+L("modified"),Teal,true);
                    row.RowDefinitions.Add(new RowDefinition{Height=GridLength.Auto});
                    row.RowDefinitions.Add(new RowDefinition{Height=GridLength.Auto});
                    var toggle=new Expander{Header=title,ToolTip=L("inspect"),Tag=i.Path,IsExpanded=open.Contains(i.Path),
                        VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(24,7,4,7)};
                    A11y(toggle,L("inspect")+" "+i.Path);Cell(row,0,toggle);
                    Cell(row,1,idx); Cell(row,2,wt);
                    var detail=Row(Star(),Star());
                    detail.Margin=new Thickness(18,2,18,6);
                    Grid.SetColumnSpan(detail,3); Grid.SetRow(detail,1); Cell(row,0,detail);
                    Action show=()=>{
                        if(toggle.IsExpanded && detail.Children.Count==0) {
                            Cell(detail,0,VersionView(i.StagedPreview,true));
                            Cell(detail,1,VersionView(plan.Taking?i.After:i.Before,false));
                        }
                        detail.Visibility=toggle.IsExpanded?Visibility.Visible:Visibility.Collapsed;
                    };
                    toggle.Expanded+=(s,e)=>show();toggle.Collapsed+=(s,e)=>show();show();
                }
                host.Children.Add(Line(row));
            }
        }
    }
    internal static class Program {
        [STAThread] static void Main() {
            var path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "LXStashPoppy","language");
            new Application().Run(new Desk(path));
        }
    }
}
