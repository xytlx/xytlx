using System;
using System.ComponentModel;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Microsoft.Win32;

[assembly: System.Reflection.AssemblyVersion("0.1.0.0")]
[assembly: System.Reflection.AssemblyFileVersion("0.1.0.0")]
[assembly: System.Reflection.AssemblyInformationalVersion("0.1.0")]
[assembly: System.Reflection.AssemblyProduct("LXGapFerry")]
[assembly: System.Reflection.AssemblyTitle("LXGapFerry")]
namespace Ferry
{
    public sealed class DisplayRow : INotifyPropertyChanged
    {
        readonly Row item;
        readonly Desk desk;
        public DisplayRow(Row row,Desk owner) { item = row; desk = owner; }
        public string Name { get { return item.Path; } }
        public string Size { get { return Desk.Units(item.Size); } }
        public string Result { get { return desk.Text(item.Added ? "copied" : item.Kind); } }
        public string Action { get { return desk.Text(item.Added ? "verified" : item.Kind == "missing" ?
            (desk.Plan != null && desk.Plan.State == "stopped" ? "skip" : "copy") : item.Kind == "different" ? "skip" : "keep"); } }
        public string Tint { get { return item.Added ? "#D8F6E7" : item.Kind == "missing" ? "#DCF3FC" :
            item.Kind == "different" ? "#FFF0D7" : "#EBF0F2"; } }
        public string Ink { get { return item.Added ? "#005441" : item.Kind == "missing" ? "#105978" :
            item.Kind == "different" ? "#844400" : "#37535F"; } }
        public string Spoken { get { return Name + "   " + Size + "   " + Result + "   " + Action; } }
        public string Detail { get { return Name + "\n" + desk.Text("source") + "   " + (item.SourceHash ?? "—") +
            "\n" + desk.Text("target") + "   " + (item.BackupHash ?? "—"); } }
        public event PropertyChangedEventHandler PropertyChanged;
        internal void Refresh()
        {
            if (PropertyChanged != null) PropertyChanged(this,new PropertyChangedEventArgs(""));
        }
    }

    public sealed class Desk
    {
        public Grid View { get; private set; }
        public bool Zh { get; private set; }
        public bool Busy { get { return cancel != null; } }
        public bool Confirming { get; private set; }
        public Backup Plan { get; private set; }
        public string Message { get; private set; }
        public ImageSource Logo { get; private set; }
        readonly Action<string> store;
        readonly Func<bool,string> choose;
        readonly Func<string> save;
        readonly string[] tabs = { "All","Miss","Same","Diff","Extra" };
        readonly string[] keys = { "all","missing","same","different","extra" };
        string left, right;
        int filter;
        bool error;
        CancellationTokenSource cancel;
        DisplayRow[] shown = new DisplayRow[0];
        public Desk(Func<string> read,Action<string> write,Func<bool,string> chooseFolder,Func<string> saveFile)
        {
            try { Zh = read() == "zh-CN"; } catch { Zh = false; }
            store = write; choose = chooseFolder; save = saveFile;
            using (var stream = Labels.Resource("View.xaml")) View = (Grid)XamlReader.Load(stream);
            using (var icon = Labels.Resource("mark.ico"))
                Logo = BitmapFrame.Create(icon,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad);
            Get<Image>("Logo").Source = Logo;
            View.SizeChanged += (s,e) => Resize(e.NewSize.Width < 850 || e.NewSize.Height < 585);
            Button("En").Click += (s,e) => Switch(false);
            Button("Zh").Click += (s,e) => Switch(true);
            Button("Source").Click += (s,e) => Pick(true);
            Button("Target").Click += (s,e) => Pick(false);
            Button("Primary").PreviewMouseLeftButtonDown += (s,e) => {
                if (Confirming && e.ClickCount > 1) e.Handled = true;
            };
            Button("Primary").Click += (s,e) => MainAction();
            Button("Back").Click += (s,e) => {
                if (Confirming) { Confirming = false; Message = "planned"; Render(); }
                else Run(false);
            };
            Button("Export").Click += (s,e) => Export();
            for (int i = 0; i < tabs.Length; i++) {
                int selected = i;
                Button(tabs[i]).Click += (s,e) => { filter = selected; Bind(); Render(); };
            }
            Message = "chooseBoth";
            Render();
        }
        internal string Text(string key) { return Labels.Get(key,Zh); }
        T Get<T>(string name) where T : FrameworkElement { return (T)View.FindName(name); }
        Button Button(string name) { return Get<Button>(name); }
        void Label(string name,string value) { Get<TextBlock>(name).Text = value; }
        static Brush Paint(string color) { return (Brush)new BrushConverter().ConvertFromString(color); }
        void Visible(string name,bool visible) { Get<FrameworkElement>(name).Visibility = visible ? Visibility.Visible : Visibility.Collapsed; }
        void Caption(string name,string value)
        {
            var b = Button(name);
            if (name == "Export") Label("ExportText",value);
            else b.Content = value;
            AutomationProperties.SetName(b,value);
        }
        void Highlight(string name,bool active)
        {
            Button(name).Background = Paint(active ? "#D8F2EC" : "#00FFFFFF");
            Button(name).Foreground = Paint(active ? "#035A50" : "#405966");
            Button(name).FontWeight = active ? FontWeights.Bold : FontWeights.SemiBold;
        }
        void Resize(bool small)
        {
            Get<Border>("Header").Padding = small ? new Thickness(14,5,14,5) : new Thickness(24,12,24,12);
            Get<Image>("Logo").Width = Get<Image>("Logo").Height = small ? 31 : 38;
            var pair = Get<Grid>("Pair");
            pair.Margin = small ? new Thickness(14,9,14,9) : new Thickness(24,20,24,16);
            pair.Height = small ? 105 : 162;
            foreach (var side in new [] { "Source","Target" }) {
                var art = Get<Viewbox>(side+"Art");
                art.Width = small ? 62 : 96;
                art.Margin = new Thickness(0,0,small ? 9 : 15,0);
                var title = Get<TextBlock>(side+"Name");
                title.FontSize = small ? 17 : 23;
                title.Margin = new Thickness(0,small ? 0 : 2,0,small ? 5 : 12);
                Button(side).Padding = new Thickness(13,small ? 3 : 5,13,small ? 3 : 5);
            }
            Get<Border>("Sheet").Margin = small ? new Thickness(14,0,14,8) : new Thickness(24,0,24,16);
            Get<DockPanel>("Toolbar").Margin = small ? new Thickness(6,4,6,4) : new Thickness(12,10,12,10);
            foreach (var name in tabs.Concat(new[]{"Export"})) {
                Button(name).Padding = small ? new Thickness(6,3,6,3) : new Thickness(11,6,11,6);
                Button(name).FontSize = small ? 13 : 14;
            }
            Get<Border>("Footer").Padding = small ? new Thickness(14,7,14,7) : new Thickness(24,14,24,14);
            Get<TextBlock>("EmptyTitle").FontSize = small ? 16 : 19;
            Get<TextBlock>("EmptySub").FontSize = small ? 13 : 14;
            Visible("EmptyArt",!small);
        }

        void Switch(bool zh)
        {
            Zh = zh;
            try { if (store != null) store(zh ? "zh-CN" : "en"); } catch { /* session-only */ }
            Render();
            foreach (var row in shown) row.Refresh();
        }

        void Pick(bool first)
        {
            try {
                string selected = choose(first);
                if (String.IsNullOrEmpty(selected)) return;
                if (first) left = selected; else right = selected;
                Plan = null; filter = 0; error = false;
                Message = left == null || right == null ? "chooseBoth" : "ready";
                Bind();
            } catch (PathTooLongException) { Message = "tooLong"; error = true; }
            catch { Message = "unavailable"; error = true; }
            Render();
        }

        void Export()
        {
            try {
                var path = save();
                if (String.IsNullOrEmpty(path)) return;
                Plan.Export(path,Zh);
                Message = "exported"; error = false;
            } catch (PathTooLongException) { Message = "logTooLong"; error = true; }
            catch { Message = "exportError"; error = true; }
            Render();
        }

        void MainAction()
        {
            if (Busy) { Stop(); return; }
            if (Confirming) { Run(true); return; }
            if (CanCopy) {
                Confirming = true; error = false; Message = "confirmHint";
                Render();
                Get<ScrollViewer>("Review").ScrollToTop();
                Button("Back").Focus();
                return;
            }
            Run(false);
        }

        bool CanCopy { get { return Plan != null && Plan.State == "preview" && Plan.Missing > 0; } }

        public void Stop()
        {
            if (Busy) { cancel.Cancel(); Message = "stopping"; Render(); }
        }

        async void Run(bool copy)
        {
            Confirming = false; error = false;
            if (!copy) { Plan = null; filter = 0; }
            cancel = new CancellationTokenSource();
            var token = cancel.Token;
            Message = copy ? "copying" : "scanning";
            Render();
            try {
                if (copy) {
                    await Task.Run(() => Plan.Copy(token));
                    Message = "done";
                } else {
                    Plan = await Task.Run(() => Backup.Scan(left,right,token));
                    Message = Plan.Missing == 0 ? "none" : "planned";
                }
            } catch (OperationCanceledException) {
                Message = "cancelled";
            } catch (PathTooLongException) {
                Message = "tooLong";
                error = true;
            } catch (Exception ex) {
                string key = ex.Message;
                Message = new [] {"link","nested","path","changed","collision"}.Contains(key) ? key : "unavailable";
                error = true;
            } finally {
                cancel.Dispose(); cancel = null;
                Bind(); Render();
            }
        }

        void Bind()
        {
            var list = Get<ListBox>("Files");
            shown = Plan == null ? new DisplayRow[0] : Plan.Rows.Where(r => filter == 0 || r.Kind == keys[filter])
                .Select(r => new DisplayRow(r,this)).ToArray();
            list.ItemsSource = shown;
            if (shown.Length > 0) list.ScrollIntoView(shown[0]);
        }

        internal static string Units(long bytes)
        {
            double n = bytes;
            int i = 0;
            while (n >= 1024 && i < 5) { n /= 1024; i++; }
            return n.ToString("0.#",CultureInfo.InvariantCulture) + " " + new []{"B","KB","MB","GB","TB","PB"}[i];
        }

        void Folder(string side,string path,bool first)
        {
            Label(side+"Label",Text(first ? "read" : "add"));
            var title = Get<TextBlock>(side+"Name");
            if (path != null) Label(side+"Label",Text(first ? "source" : "target")+"  ·  "+Text(first ? "read" : "add"));
            title.Text = path == null ? Text(first ? "source" : "target") :
                (path.Length <= 3 ? path : Path.GetFileName(path.TrimEnd('\\')));
            title.ToolTip = path;
            Caption(side,Text(path == null ? "choose" : "change"));
            var b = Button(side);
            b.IsEnabled = !Busy && !Confirming;
            b.ToolTip = path ?? Text(first ? "from" : "to");
            AutomationProperties.SetName(b,Text(first ? "from" : "to") + " " + path);
        }

        void Render()
        {
            View.Language = XmlLanguage.GetLanguage(Zh ? "zh-CN" : "en-US");
            Caption("En","English"); Caption("Zh","简体中文");
            Highlight("En",!Zh); Highlight("Zh",Zh);
            Label("Tagline",Text("tag"));
            Folder("Source",left,true); Folder("Target",right,false);
            Visible("Review",Confirming); Visible("Toolbar",!Confirming); Visible("Table",!Confirming);
            bool show = Plan != null && !Busy;
            for (int i=0; i<tabs.Length; i++) {
                string key = keys[i];
                string name = i == 1 && show && Plan.State == "done" ? "copied" : key;
                string count = show ? "  "+Plan.Rows.Count(r => i==0 || r.Kind==key) : "";
                Caption(tabs[i],Text(name)+(show && Plan.Rows.Count >= 1000 ? "" : count));
                Button(tabs[i]).ToolTip = Text(name)+count;
                AutomationProperties.SetName(Button(tabs[i]),Text(name)+count);
                Highlight(tabs[i],filter==i);
                Button(tabs[i]).IsEnabled = show;
            }
            Caption("Export",Text("export"));
            Button("Export").ToolTip = Text("exportTip");
            Button("Export").IsEnabled = show;
            Label("HFile",Text("relative")); Label("HSize",Text("size"));
            Label("HResult",Text("result")); Label("HAction",Text("action"));
            AutomationProperties.SetName(Get<ListBox>("Files"),Text("reviewed"));
            Visible("Empty",!show || shown.Length==0); Visible("Files",show && shown.Length!=0);
            Label("EmptyTitle",Text(Busy ? Message : show ? "nothing" : "empty"));
            Label("EmptySub",Busy ? Text("working") : show ? "" : Text("intro"));
            if (Confirming) {
                Label("ReviewTitle",String.Format(Text("reviewTitle"),Plan.Missing,Units(Plan.Bytes)));
                Label("ReviewNote",Text("reviewInfo"));
                Label("ReviewFrom",Text("source")+"    "+left);
                Label("ReviewTo",Text("target")+"    "+right);
            }
            Caption("Primary",Text(Busy ? "stop" : Confirming ? "confirm" : CanCopy ? "review" : show ? "rescan" : "preview"));
            Button("Primary").IsEnabled = left != null && right != null && Message != "stopping";
            Button("Primary").Foreground = Paint(Button("Primary").IsEnabled ? "#FFFFFF" : "#46616B");
            Caption("Back",Text(Confirming ? "back" : "rescan"));
            Visible("Back",!Busy && (Confirming || CanCopy));
            Visible("Progress",Busy);
            var message = Text(Message);
            if (Message == "planned") message = String.Format(message,Plan.Missing,Units(Plan.Bytes));
            if (Message == "done" || Message == "cancelled") message = String.Format(message,Plan == null ? 0 : Plan.Copied);
            Label("Status",message);
            Get<TextBlock>("Status").Foreground = Paint(error ? "#993A16" : "#123B42");
            string hint = Text(Busy ? "working" : "safe");
            if (show && Plan.State=="preview" && Plan.Missing > 0 && Plan.Rows.Any(r => r.Kind == "different"))
                hint = String.Format(Text("diffCount"),Plan.Rows.Count(r => r.Kind == "different"));
            if (show && Plan.State=="stopped" && Message!="cancelled") hint = String.Format(Text("partial"),Plan.Copied);
            Label("Hint",hint);
            Get<TextBlock>("Hint").ToolTip = hint;
        }
    }

    internal static class App
    {
        const string Preferences = @"HKEY_CURRENT_USER\Software\LXGapFerry";
        [STAThread]
        static void Main(string[] args)
        {
            var app = new Application();
            var window = new Window { Title = "LXGapFerry", MinWidth=640, MinHeight=380,
                Width=Math.Min(1016,SystemParameters.WorkArea.Width), Height=Math.Min(752,SystemParameters.WorkArea.Height),
                WindowStartupLocation=WindowStartupLocation.CenterScreen };
            Desk desk = null;
            bool sessionOnly = args.Contains("--session-only");
            desk = new Desk(() => sessionOnly ? null : Registry.GetValue(Preferences,"Language",null) as string,
                lang => { if (!sessionOnly) Registry.SetValue(Preferences,"Language",lang); },
                first => Picker.Choose(window,desk.Text(first ? "from" : "to"),desk.Text("select"),true),
                () => Picker.Choose(window,desk.Text("log"),desk.Text("export"),false));
            window.Icon=desk.Logo;
            window.Content=desk.View;
            window.Closing += (s,e) => { if (desk.Busy) { e.Cancel=true; desk.Stop(); } };
            app.Run(window);
        }
    }
}
