using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Obj = System.Collections.Generic.Dictionary<string,object>;
using Forms = System.Windows.Forms;

[assembly: AssemblyTitle("LXPinLupine")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyCopyright("Copyright (c) 2026 xytlx")]

namespace PinLupine {
    static class Assets {
        internal static Stream Get(string name) {
            return typeof(Assets).Assembly.GetManifestResourceStream(name);
        }
        internal static string Text(string name) {
            using (var reader = new StreamReader(Get(name))) return reader.ReadToEnd();
        }
        internal static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 8388608 };
        internal static string Value(this Obj d, string key) {
            return d.ContainsKey(key) ? Convert.ToString(d[key]) : "";
        }
        internal static object[] List(this Obj d, string key) {
            return d.ContainsKey(key) ? d[key] as object[] ?? new object[0] : new object[0];
        }
    }

    sealed class Resolver : IDisposable {
        Process child;
        readonly Encoding utf8 = new UTF8Encoding(false);
        public static string FindUv() {
            string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            foreach (string dir in Environment.GetEnvironmentVariable("PATH").Split(';')
                    .Concat(new [] { Path.Combine(home, ".local", "bin"), Path.Combine(home, ".cargo", "bin") })) {
                try {
                    string folder = dir.Trim(' ', '"');
                    if (folder.Length < 3 || folder[1] != ':' || folder[2] != '\\' && folder[2] != '/') continue;
                    string file = Path.Combine(folder, "uv.exe");
                    if (File.Exists(file)) return Path.GetFullPath(file);
                } catch (ArgumentException) {}
            }
            return "";
        }
        static ProcessStartInfo Command(string file, string args) {
            var info = new ProcessStartInfo(file, args) {
                WorkingDirectory = Path.GetTempPath(), RedirectStandardOutput = true,
                RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true,
                StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
            };
            foreach (string key in info.EnvironmentVariables.Keys.Cast<string>().ToArray())
                if (key.StartsWith("UV_", StringComparison.OrdinalIgnoreCase) && key != "UV_CACHE_DIR")
                    info.EnvironmentVariables.Remove(key);
            return info;
        }
        public Obj Send(string uv, object request, bool restart) {
            if (restart) {
                Dispose();
                if (!File.Exists(uv)) return Error("uv", "");
                string python;
                using (var find = Process.Start(Command(uv, "python find --offline --no-python-downloads --no-config --no-project \">=3.11\""))) {
                    var output = find.StandardOutput.ReadToEndAsync();
                    var errors = find.StandardError.ReadToEndAsync();
                    if (!find.WaitForExit(15000)) { find.Kill(); return Error("timeout", ""); }
                    python = output.Result.Trim();
                    if (find.ExitCode != 0 || !File.Exists(python)) return Error("python", errors.Result);
                }
                byte[] script = utf8.GetBytes(Assets.Text("worker.py"));
                var si = Command(python, "-I -S -B -X utf8 -c \"import sys;exec(sys.stdin.buffer.read(" + script.Length + "))\"");
                si.RedirectStandardInput = true;
                child = Process.Start(si);
                child.BeginErrorReadLine();
                child.StandardInput.BaseStream.Write(script, 0, script.Length);
            }
            if (child == null || child.HasExited) return Error("stopped", "");
            byte[] bytes = utf8.GetBytes(Assets.Json.Serialize(request) + "\n");
            child.StandardInput.BaseStream.Write(bytes, 0, bytes.Length);
            child.StandardInput.BaseStream.Flush();
            var result = child.StandardOutput.ReadLine();
            return result == null ? Error("stopped", "") : (Obj)Assets.Json.DeserializeObject(result);
        }
        internal static Obj Error(string code, string detail) {
            return new Obj { {"code",code}, {"detail",detail}, {"error",true} };
        }
        public void Dispose() {
            if (child == null) return;
            try { child.StandardInput.Close(); } catch (IOException) {}
            child.Dispose();
            child = null;
        }
    }

    sealed class InputRow {
        public Obj Data;
        public CheckBox Pick;
        public TextBox Target;
        public TextBlock Caption, Hint;
        public Border Line;
    }

    public sealed class Desktop {
        readonly Window win;
        readonly Resolver resolver = new Resolver();
        readonly Obj languages = Assets.Json.Deserialize<Obj>(Assets.Text("messages.json"));
        readonly List<InputRow> inputs = new List<InputRow>();
        readonly string home = Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA")
               ?? Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LXPinLupine");
        string uv, folder = "", wheels = "", lang, state = "ready", recovery = "", store = "";
        Obj result = new Obj();
        bool busy, loaded, verified;
        int focus;
        Obj Words { get { return (Obj)languages[lang]; } }
        string T(string key) { return Words.ContainsKey(key) ? Words.Value(key) : key; }
        T Get<T>(string name) where T:FrameworkElement { return (T)win.FindName(name); }
        Button B(string name) { return Get<Button>(name); }
        TextBlock L(string name) { return Get<TextBlock>(name); }
        Brush Color(string key) { return (Brush)win.FindResource(key); }
        static Brush Paint(string hex) { return (Brush)new BrushConverter().ConvertFromString(hex); }
        static void Show(UIElement e, bool on) { e.Visibility = on ? Visibility.Visible : Visibility.Collapsed; }
        static void Id(FrameworkElement e, string id) { AutomationProperties.SetAutomationId(e,id); }
        string Read(string file) {
            try { return File.ReadAllText(Path.Combine(home, file)).Trim(); } catch { return ""; }
        }
        void Save(string file, string value) {
            try { Directory.CreateDirectory(home); File.WriteAllText(Path.Combine(home,file), value); } catch {}
        }

        public Desktop(string[] args) {
            using (var stream = Assets.Get("Main.xaml")) win = (Window)XamlReader.Load(stream);
            var image = BitmapFrame.Create(Assets.Get("icon.png"), BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
            win.Icon = image;
            Get<Image>("Logo").Source = Get<Image>("CenterLogo").Source = image;
            win.Width = Math.Min(SystemParameters.WorkArea.Width - 20, win.Width);
            win.Height = Math.Min(SystemParameters.WorkArea.Height - 20, win.Height);
            uv = Read("uv.txt");
            if (!File.Exists(uv) || !String.Equals(Path.GetFileName(uv), "uv.exe", StringComparison.OrdinalIgnoreCase))
                uv = Resolver.FindUv();
            B("En").Click += delegate { Translate("en", true); };
            B("Zh").Click += delegate { Translate("zh-CN", true); };
            B("Open").Click += delegate { SelectProject(); };
            B("Choose").Click += delegate { SelectProject(); };
            B("Uv").Click += delegate { Locate(); };
            B("PickWheels").Click += delegate { SelectWheels(); };
            B("Wheels").Click += delegate { SelectWheels(); };
            B("Cache").Click += async delegate { wheels = ""; await Load(); };
            B("Preview").Click += async delegate { await Preview(false); };
            B("Online").Click += async delegate { if (Ask("askOnline","")) await Preview(true); };
            B("Export").Click += delegate { Export(false); };
            B("Original").Click += delegate { Export(true); };
            B("Apply").Click += async delegate { await Change("apply", "askApply"); };
            B("Restore").Click += async delegate { await Change("restore", "askRestore"); };
            win.Closing += delegate(object sender, System.ComponentModel.CancelEventArgs e) {
                if (busy && state=="saving") e.Cancel=true;
            };
            win.Closed += delegate { if (!busy) resolver.Dispose(); };
            win.PreviewKeyDown += delegate(object sender, KeyEventArgs e) {
                if (!busy && Keyboard.Modifiers==ModifierKeys.Control && e.Key==Key.O) {
                    e.Handled = true; SelectProject();
                }
            };
            Translate(Read("language.txt")=="zh-CN" ? "zh-CN" : "en", false);
            win.ContentRendered += async delegate {
                if (args.Length == 0) return;
                string dir = File.Exists(args[0]) ? Path.GetDirectoryName(Path.GetFullPath(args[0])) : args[0];
                if (!Directory.Exists(dir)) return;
                folder = Path.GetFullPath(dir);
                if (args.Length == 3 && args[1]=="--wheels" && Directory.Exists(args[2]))
                    wheels = Path.GetFullPath(args[2]);
                await Load();
            };
        }
        public Window Window { get { return win; } }
        [STAThread]
        public static void Main(string[] args) {
            var app = new Application();
            app.Run(new Desktop(args).Window);
        }
        void Translate(string language, bool save) {
            lang = language;
            if (save) Save("language.txt", lang);
            foreach (var entry in Words) win.Resources[entry.Key] = entry.Value;
            win.Language = XmlLanguage.GetLanguage(lang);
            foreach (var name in new[]{"En","Zh"}) {
                bool on = (lang=="en") == (name=="En");
                B(name).Background = on ? Brushes.White : Brushes.Transparent;
                B(name).Foreground = Color(on ? "blue" : "muted");
                B(name).BorderBrush = on ? Color("line") : Brushes.Transparent;
            }
            foreach (var input in inputs) Caption(input);
            double a = Get<ScrollViewer>("DiffScroll").VerticalOffset;
            double b = Get<ScrollViewer>("InfoScroll").VerticalOffset;
            Render();
            Get<ScrollViewer>("DiffScroll").ScrollToVerticalOffset(a);
            Get<ScrollViewer>("InfoScroll").ScrollToVerticalOffset(b);
        }

        bool Ask(string prompt, string path) {
            var dialog = new Window { Owner=win, Title="LXPinLupine", Width=480,
                ResizeMode=ResizeMode.NoResize, WindowStartupLocation=WindowStartupLocation.CenterOwner,
                SizeToContent=SizeToContent.Height, ShowInTaskbar=false, FontFamily=win.FontFamily,
                Foreground=Color("ink"), FontSize=15, Background=Brushes.White };
            var panel = new StackPanel{Margin=new Thickness(24)};
            panel.Children.Add(Text(T(prompt), "ink", 16, true));
            if (path.Length>0) panel.Children.Add(Text(path, "muted"));
            var buttons = new StackPanel{Orientation=Orientation.Horizontal,
                HorizontalAlignment=HorizontalAlignment.Right, Margin=new Thickness(0,16,0,0)};
            var cancel = new Button{Content=T("cancel"), IsCancel=true, Style=(Style)win.FindResource(typeof(Button))};
            var yes = new Button{Content=T("confirm"), Margin=new Thickness(10,0,0,0),
                                 Style=(Style)win.FindResource("primary")};
            Id(cancel,"Cancel"); Id(yes,"Confirm");
            yes.Click += delegate { dialog.DialogResult=true; };
            buttons.Children.Add(cancel); buttons.Children.Add(yes); panel.Children.Add(buttons);
            dialog.Content=panel;
            return dialog.ShowDialog()==true;
        }
        async void Locate() {
            var picker = new Microsoft.Win32.OpenFileDialog { Title=T("uvPath"), Filter="uv.exe|uv.exe" };
            if (picker.ShowDialog(win)!=true || !String.Equals(Path.GetFileName(picker.FileName),"uv.exe",
                    StringComparison.OrdinalIgnoreCase)) return;
            uv=picker.FileName;
            Save("uv.txt",uv);
            if (folder.Length>0) await Load();
            else Refresh();
        }
        async void SelectProject() {
            var picker = new Microsoft.Win32.OpenFileDialog { Title=T("choose"), Filter="pyproject.toml|pyproject.toml" };
            if (picker.ShowDialog(win)!=true) return;
            var dir = Path.GetDirectoryName(picker.FileName);
            if (folder!=dir) wheels="";
            folder=dir;
            await Load();
        }
        string DirectoryDialog(string key) {
            using (var dlg = new Forms.FolderBrowserDialog { Description=T(key), ShowNewFolderButton=key=="destination" }) {
                return dlg.ShowDialog()==Forms.DialogResult.OK ? dlg.SelectedPath : "";
            }
        }
        async void SelectWheels() {
            string dir = DirectoryDialog("folder");
            if (dir.Length==0) return;
            wheels = dir;
            await Load();
        }
        async Task<Obj> Request(object request, string status, bool reset=false) {
            state=status; busy=true; Refresh();
            try { return await Task.Run(() => resolver.Send(uv, request, reset)); }
            catch (Exception ex) { return Resolver.Error("stopped",ex.Message); }
            finally { busy=false; }
        }
        async Task Load(string done="") {
            loaded=false; verified=false; recovery=""; result=new Obj();
            inputs.Clear(); Get<StackPanel>("Deps").Children.Clear();
            var r = await Request(new { action="open", folder, wheels, uv, state=Path.Combine(home,"backups") }, "reading", true);
            result=r;
            loaded=!r.ContainsKey("error");
            state=r.Value("code");
            if (loaded) {
                L("Project").Text=r.Value("project"); L("Project").ToolTip=folder;
                store=r.Value("store"); recovery=r.Value("recovery");
                foreach (Obj item in r.List("items")) AddInput(item);
                if (recovery!="") state=recovery;
                if (done!="") state=done;
                Get<ScrollViewer>("DepScroll").ScrollToTop();
            }
            Render();
        }
        async Task Preview(bool online) {
            usingNetwork=online; var changes = new Dictionary<string,string>();
            for (int i=0; i<inputs.Count; i++)
                if (inputs[i].Pick.IsChecked==true) changes.Add(i.ToString(),inputs[i].Target.Text);
            verified=false; result=new Obj(); Render();
            result=await Request(new { action="preview", changes, online }, "busyLabel");
            state=result.Value("code");
            verified=state=="verified";
            focus=0;
            Render();
            Get<ScrollViewer>("DiffScroll").ScrollToTop();
            Get<ScrollViewer>("InfoScroll").ScrollToTop();
        }
        async Task Change(string operation, string prompt) {
            if (!Ask(prompt,folder)) return;
            var r=await Request(new {action=operation, confirmed=true}, "saving");
            if (!r.ContainsKey("error")) { await Load(r.Value("code")); return; }
            verified=false; result=r; state=r.Value("code"); Render();
        }
        async void Export(bool original) {
            string dir=DirectoryDialog("destination");
            if (dir=="" || !Ask("askExport", dir)) return;
            var r=await Request(new {action="export", folder=dir, confirmed=true, original}, "saving");
            state=r.Value("code");
            if (r.ContainsKey("error")) { result=r; verified=false; }
            Render();
        }

        TextBlock Text(string value, string color="ink", double size=14, bool bold=false) {
            return new TextBlock { Text=value, Foreground=Color(color), TextWrapping=TextWrapping.Wrap,
                FontSize=size, FontWeight=bold ? FontWeights.SemiBold : FontWeights.Normal,
                Margin=new Thickness(0,4,0,5), VerticalAlignment=VerticalAlignment.Center };
        }
        static Grid Columns(params double[] widths) {
            var grid=new Grid();
            foreach (double size in widths) grid.ColumnDefinitions.Add(new ColumnDefinition {
                Width=new GridLength(Math.Abs(size),size<0 ? GridUnitType.Pixel : GridUnitType.Star) });
            return grid;
        }
        static void Place(Grid grid, UIElement element, int col) {
            Grid.SetColumn(element,col); grid.Children.Add(element);
        }
        void AddInput(Obj data) {
            int index=inputs.Count;
            var row=new InputRow {Data=data};
            var grid=Columns(-29,1,-100);
            row.Pick=new CheckBox {VerticalAlignment=VerticalAlignment.Center, Cursor=Cursors.Hand,
                                   LayoutTransform=new ScaleTransform(1.2,1.2)};
            Id(row.Pick,"pick"+index);
            Place(grid,row.Pick,0);
            var label=new StackPanel {Margin=new Thickness(0,0,6,0), Cursor=Cursors.Hand};
            var name=Text(data.Value("label"),"ink",15,true); name.Margin=new Thickness(0);
            row.Caption=Text("","muted",13); row.Caption.Margin=new Thickness(0,3,0,0);
            label.Children.Add(name); label.Children.Add(row.Caption);
            if (data.Value("marker").Length>0) {
                var m=Text(data.Value("marker"),"purple",13); m.Margin=new Thickness(0,3,0,0);
                label.Children.Add(m);
            }
            label.MouseLeftButtonUp += delegate { row.Pick.IsChecked=row.Pick.IsChecked!=true; };
            Place(grid,label,1);
            var editor=new Grid {VerticalAlignment=VerticalAlignment.Center};
            row.Target=new TextBox {Background=Brushes.Transparent,BorderThickness=new Thickness(0),
                VerticalContentAlignment=VerticalAlignment.Center, FontFamily=new FontFamily("Consolas"),
                MaxLength=150, Padding=new Thickness(6,6,4,6), Foreground=Color("ink"), MinHeight=34};
            Id(row.Target,"target"+index);
            row.Hint=Text("","muted"); row.Hint.Margin=new Thickness(10,0,0,0); row.Hint.IsHitTestVisible=false;
            var box=new Border { CornerRadius=new CornerRadius(6), BorderBrush=Color("line"), Background=Brushes.White,
                                 BorderThickness=new Thickness(1), Child=editor,VerticalAlignment=VerticalAlignment.Center };
            editor.Children.Add(row.Target); editor.Children.Add(row.Hint);
            Place(grid,box,2);
            row.Line=new Border {Child=grid, Padding=new Thickness(18,8,16,8), BorderBrush=Color("line"),
                                 BorderThickness=new Thickness(0,0,0,1)};
            inputs.Add(row); Caption(row);
            row.Target.GotKeyboardFocus += delegate {box.BorderBrush=Color("blue");};
            row.Target.LostKeyboardFocus += delegate {box.BorderBrush=Color("line");};
            row.Target.TextChanged += delegate {
                Show(row.Hint,row.Target.Text=="");
                if (row.Pick.IsChecked!=true) row.Pick.IsChecked=true;
                else Edited();
            };
            row.Pick.Checked += delegate {row.Line.Background=Paint("#EDF4FF"); Edited();};
            row.Pick.Unchecked += delegate {row.Line.Background=Brushes.White; Edited();};
            Get<StackPanel>("Deps").Children.Add(row.Line);
        }
        void Caption(InputRow row) {
            var data=row.Data;
            row.Hint.Text=T("auto"); row.Target.ToolTip=T("targetHelp");
            string scope=T(data.Value("kind"))+(data.Value("group")=="" ? "" : " / "+data.Value("group"));
            string spec=data.Value("spec");
            row.Caption.Text=scope+(spec=="" ? "" : "   "+spec);
            row.Line.ToolTip=T("locked")+"   "+data.Value("locked");
            string label=data.Value("label")+" "+row.Caption.Text+" "+data.Value("marker");
            AutomationProperties.SetName(row.Pick,label);
            AutomationProperties.SetName(row.Target,T("targetTitle")+" "+label);
            AutomationProperties.SetHelpText(row.Target,T("targetHelp"));
        }
        void Edited() {
            state="ready"; verified=false; result=new Obj(); Render();
        }
        void Refresh() {
            int count=inputs.Count(x=>x.Pick.IsChecked==true);
            bool can=loaded && !busy && recovery!="pending" && count>0 && count<=64;
            Show(Get<StackPanel>("Start"), !loaded);
            foreach (string id in new[]{"Tools","Sheet","Footer"}) Show(Get<FrameworkElement>(id),loaded);
            foreach (string id in new[]{"Choose","Open","Wheels","PickWheels","Cache","Uv"}) B(id).IsEnabled=!busy;
            Get<StackPanel>("Deps").IsEnabled=!busy && recovery!="pending";
            Show(B("Cache"),wheels!=""); Show(B("Online"),wheels=="");
            B("Preview").IsEnabled=can; B("Online").IsEnabled=can;
            B("Export").IsEnabled=B("Apply").IsEnabled=verified && !busy;
            B("Apply").Style=(Style)win.FindResource(verified ? (object)"primary" : typeof(Button));
            B("Preview").Style=(Style)win.FindResource(!verified ? (object)"primary" : typeof(Button));
            Show(B("Original"),recovery!="");
            Show(B("Restore"),recovery=="applied" || recovery=="pending");
            B("Original").IsEnabled=B("Restore").IsEnabled=!busy;
            B("Original").ToolTip=T("recovery")+"   "+store;
            B("Uv").Content=uv=="" ? T("uvPath") : "uv.exe";
            B("Uv").ToolTip=uv=="" ? T("uvPath") : uv;
            AutomationProperties.SetName(B("Uv"),T("uvPath"));
            L("Mode").Text=(busy && state=="busyLabel" && usingNetwork ? "PyPI" :
                T("offline")+"   ·   "+(wheels=="" ? T("cacheLabel") : new DirectoryInfo(wheels).Name));
            L("Mode").ToolTip=wheels;
            L("DepTitle").Text=T("deps")+"   "+inputs.Count;
            string status=state=="ready" && count>0 ? T("selected")+"   "+count : T(state);
            if (count>64) status=T("selection");
            bool error=result.ContainsKey("error") || state=="pending" || state=="edited";
            L("Status").Foreground=Color(error ? "purple" : verified || state=="applied" || state=="restored" ? "teal" : "ink");
            L("Status").Text=(verified || state=="restored" || state=="applied" ? "✓  " : error ? "!  " : "")+status;
            Show(Get<ProgressBar>("Progress"),busy);
            if (!loaded) {
                bool failed=result.ContainsKey("error");
                L("StartTitle").Text=failed || busy ? T(state) : T("startTitle");
                string message=result.Value("detail");
                L("StartError").Text=message.Length>370 ? message.Substring(0,370)+"…" : message;
                Show(B("PickWheels"),state=="wheelSource");
            }
        }
        bool usingNetwork;
        void Render() {
            Refresh();
            StackPanel diff=Get<StackPanel>("Diff"), info=Get<StackPanel>("Info");
            diff.Children.Clear(); info.Children.Clear();
            L("InfoTitle").Text=T("trace");
            Show(Get<Border>("TableLabels"),!result.ContainsKey("error"));
            var rows=result.List("rows");
            if (rows.Length==0) {
                if (result.ContainsKey("error") && loaded) {
                    L("InfoTitle").Text=T("detail");
                    var heading=Text(T(state),"purple",18,true);
                    heading.Margin=new Thickness(20,24,20,12); diff.Children.Add(heading);
                    if (result.List("missing").Length>0) {
                        var missing=Text(T("missing")+"    "+String.Join(", ",result.List("missing")),"ink",15,true);
                        missing.Margin=new Thickness(20,4,20,8); diff.Children.Add(missing);
                    }
                    if (result.List("suspects").Length>0) {
                        var group=new StackPanel {Margin=new Thickness(20,0,20,0)};
                        group.Children.Add(Text(T("suspect"),"muted",14,true));
                        foreach (int ix in result.List("indices")) {
                            var input=inputs[ix];
                            string proposal=input.Target.Text=="" ? T("auto") : input.Target.Text;
                            group.Children.Add(Text(input.Data.Value("label")+"    "+input.Data.Value("spec")+"   →   "+proposal,"ink",16,true));
                        }
                        var checks=Text(T("attempts")+"   "+result.Value("attempts"), "muted");
                        checks.Margin=new Thickness(0,16,0,0); group.Children.Add(checks);
                        diff.Children.Add(group);
                    }
                    var log=new TextBox { Text=result.Value("detail"), BorderThickness=new Thickness(0),
                        Background=Brushes.Transparent, IsReadOnly=true, TextWrapping=TextWrapping.Wrap,
                        FontFamily=new FontFamily("Consolas, Microsoft YaHei UI"), FontSize=14, Foreground=Color("ink") };
                    AutomationProperties.SetName(log,T("detail"));
                    info.Children.Add(log);
                    if (result.Value("full")!="" && result.Value("full")!=result.Value("detail")) {
                        var expand=new Expander { Header=T("full"),Margin=new Thickness(0,16,0,0),
                            Content=Text(result.Value("full"),"muted") };
                        info.Children.Add(expand);
                    }
                } else {
                    var message=Text(T(state=="pending" || state=="edited" ? state : "waiting"),"muted",16);
                    message.HorizontalAlignment=HorizontalAlignment.Center; message.Margin=new Thickness(24,46,24,0);
                    diff.Children.Add(message);
                    info.Children.Add(Text(T("noSelection"),"muted"));
                }
                return;
            }
            foreach (bool direct in new[]{true,false}) {
                int amount=rows.Cast<Obj>().Count(x=>(bool)x["direct"]==direct);
                if (amount==0) continue;
                var header=Text(T(direct ? "direct" : "related")+"   "+amount,direct ? "blue" : "teal",14,true);
                header.Margin=new Thickness(16,14,8,6); diff.Children.Add(header);
                for (int i=0; i<rows.Length;i++) {
                    Obj row=(Obj)rows[i];
                    if ((bool)row["direct"]!=direct) continue;
                    var grid=Columns(41,28,10,27);
                    var pkg=Text(row.Value("name"),"ink",15,true);
                    pkg.Margin=new Thickness(0,3,6,4); Place(grid,pkg,0);
                    string old=row.Value("before"), now=row.Value("after");
                    var previous=Text(old=="" ? "—" : old,"muted");
                    var next=Text(now=="" ? "—" : now, now=="" ? "purple" : "teal",14,true);
                    previous.FontFamily=next.FontFamily=new FontFamily("Consolas");
                    Place(grid,previous,1); Place(grid,Text("→","muted",16),2); Place(grid,next,3);
                    var btn=new Button {Content=grid, Padding=new Thickness(15,4,15,4),
                        HorizontalContentAlignment=HorizontalAlignment.Stretch, BorderBrush=Brushes.Transparent,
                        Background=i==focus ? Paint("#E5EEFF") : Brushes.White};
                    int ix=i; Id(btn,"change"+ix);
                    AutomationProperties.SetName(btn,row.Value("name")+" "+old+" → "+now);
                    btn.Click += delegate {
                        focus=ix;
                        double offset=Get<ScrollViewer>("DiffScroll").VerticalOffset;
                        Render(); Get<ScrollViewer>("DiffScroll").ScrollToVerticalOffset(offset);
                        Get<ScrollViewer>("InfoScroll").ScrollToTop();
                        foreach (Button b in diff.Children.OfType<Button>())
                            if (AutomationProperties.GetAutomationId(b)=="change"+ix) b.Focus();
                    };
                    diff.Children.Add(btn);
                }
            }
            Obj chosen=(Obj)rows[focus];
            var chain=chosen.List("path");
            for (int i=0;i<chain.Length;i++) {
                bool last=i==chain.Length-1;
                var node=Columns(-32,1);
                var label=Text(chain[i].ToString(),last ? "blue" : "ink",16,true);
                var dot=new Border { Width=12, Height=12, CornerRadius=new CornerRadius(6),
                    BorderBrush=Color(last ? "blue" : "teal"), BorderThickness=new Thickness(3),
                    Background=last ? Color("blue") : Brushes.White,HorizontalAlignment=HorizontalAlignment.Left,
                    Margin=new Thickness(3,0,0,0) };
                Place(node,dot,0); Place(node,label,1); info.Children.Add(node);
                if (!last) info.Children.Add(new Border {Width=2,Height=19, Background=Paint("#B8CCEB"),
                    Margin=new Thickness(8,0,0,0), HorizontalAlignment=HorizontalAlignment.Left});
            }
            if (chain.Length==0) info.Children.Add(Text(chosen.Value("name"),"ink",16,true));
            var before=chosen.Value("before"); var after=chosen.Value("after");
            info.Children.Add(Text(before=="" ? T("add")+"   "+after : after=="" ? T("remove")+"   "+before :
                                    before+"   →   "+after,"teal",16,true));
            foreach (var section in new[]{"edits","added","removed"}) {
                var list=chosen.List(section);
                if (list.Length==0) continue;
                var h=Text(T(section=="edits" ? "constraints" : section=="added" ? "add" : "remove"), "muted",14,true);
                h.Margin=new Thickness(0,20,0,6); info.Children.Add(h);
                foreach (var line in list) info.Children.Add(Text(line.ToString()));
            }
        }
    }
}
