using System;
using System.IO;
using System.Reflection;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using R = System.Drawing.Rectangle;

[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyFileVersion("0.1.1.0")]
[assembly: AssemblyInformationalVersion("0.1.1")]
[assembly: AssemblyProduct("LXCursorFrame")]
[assembly: AssemblyTitle("LXCursorFrame")]
[assembly: AssemblyCopyright("Copyright (c) 2026 xytlx")]

namespace Frame {
    public interface ISession {
        void Pick(Action<R?> done);
        void Wait(R box,int seconds,Action<bool> done);
        Shot Snap(R area);
        string Destination(Window owner);
    }

    internal sealed class Words {
        readonly Dictionary<string,Dictionary<string,string>> messages;
        readonly string path;
        public bool Chinese {get; private set;}
        public Words(string path) {
            this.path=path;
            using(var reader=new StreamReader(Resource("messages.json")))
                messages=new JavaScriptSerializer().Deserialize<Dictionary<string,Dictionary<string,string>>>(reader.ReadToEnd());
            try {Chinese=File.ReadAllText(path)=="zh-CN";} catch {Chinese=false;}
        }
        public static Stream Resource(string name) {return typeof(Words).Assembly.GetManifestResourceStream(name);}
        public string this[string key] {get {return messages[Chinese?"zh-CN":"en"][key];}}
        public bool Set(bool chinese) {
            Chinese=chinese;
            try {
                Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path)));
                File.WriteAllText(path,Chinese?"zh-CN":"en");
                return true;
            } catch {return false;}
        }
    }

    public sealed class Studio : Window {
        public readonly Grid Body;
        readonly Words words;
        readonly ISession host;
        public bool Chinese {get {return words.Chinese;}}
        public Shot Current {get; private set;}
        R region;
        int delay=3;
        bool zoom,busy;
        string status="ready";

        [STAThread]
        public static void Main() {
            var app=new Application {ShutdownMode=ShutdownMode.OnMainWindowClose};
            string basePath=Environment.GetEnvironmentVariable("LOCALAPPDATA");
            var path=String.IsNullOrEmpty(basePath)?null:Path.Combine(basePath,"LXCursorFrame","language.txt");
            app.Run(new Studio(path,null));
        }
        public Studio(string path,ISession session) {
            words=new Words(path); host=session??new Session(key=>words[key],Compositor.Desktop);
            WindowStartupLocation=WindowStartupLocation.CenterScreen;
            Width=Math.Min(920,SystemParameters.WorkArea.Width);
            Height=Math.Min(620,SystemParameters.WorkArea.Height);
            MinWidth=644; MinHeight=410;
            Background=new SolidColorBrush(Color.FromRgb(27,33,40));
            using(var input=Words.Resource("Main.xaml")) Body=(Grid)XamlReader.Load(input);
            Content=Body;
            using(var file=Words.Resource("frame.ico")) {
                var ico=new IconBitmapDecoder(file,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad);
                Icon=ico.Frames[ico.Frames.Count-1]; Get<Image>("Brand").Source=Icon;
            }
            Get<Button>("En").Click+=delegate {LanguageChoice(false);};
            Get<Button>("Zh").Click+=delegate {LanguageChoice(true);};
            foreach(int item in new[]{3,5,10}) {
                int value=item;
                Get<Button>("Sec"+item).Click+=delegate {delay=value; Refresh();};
            }
            Get<Button>("Select").Click+=delegate {Start(false);};
            Get<Button>("Repeat").Click+=delegate {Start(true);};
            Get<Button>("Save").Click+=delegate {Save();};
            Get<Button>("Drop").Click+=delegate {
                Current=null; zoom=false; status="discarded"; Refresh(); Get<Button>("Select").Focus();
            };
            Get<Button>("Zoom").Click+=delegate {zoom=!zoom; ApplyZoom();};
            Body.SizeChanged+=delegate {
                Get<TextBlock>("Status").MaxWidth=Math.Max(160,Body.ActualWidth-66);
                if(zoom) ApplyZoom();
            };
            Get<Grid>("Guide").SizeChanged+=delegate(object sender,SizeChangedEventArgs args) {
                double h=args.NewSize.Height;
                Get<Viewbox>("Drawing").Height=Math.Min(126,Math.Max(0,h-126));
                Get<TextBlock>("Empty").FontSize=h<210?20:24;
            };
            PreviewKeyDown+=delegate(object sender,KeyEventArgs args) {
                if(args.Key==Key.S && Keyboard.Modifiers==ModifierKeys.Control && Current!=null) {
                    args.Handled=true; Save();
                }
            };
            Refresh();
        }
        T Get<T>(string name) where T:FrameworkElement {return (T)Body.FindName(name);}
        void LanguageChoice(bool chinese) {
            if(!words.Set(chinese)) status="pref";
            else if(status=="pref") status=Current==null?"ready":"again";
            Refresh();
        }
        void Label(string id,string key) {Get<TextBlock>(id).Text=words[key];}
        void ButtonLabel(string id,string key,bool selected=false,string help=null) {
            var button=Get<Button>(id);
            if(id=="Select" || id=="Save") Label(id+"Text",key); else button.Content=words[key];
            button.Tag=selected?"selected":null;
            AutomationProperties.SetName(button,words[key]+(selected?", "+words["active"]:""));
            button.ToolTip=help==null?null:words[help];
            AutomationProperties.SetHelpText(button,help==null?"":words[help]);
        }
        void Refresh() {
            Body.Language=XmlLanguage.GetLanguage(Chinese?"zh-CN":"en");
            Title="LXCursorFrame   ·   "+words["title"];
            Label("TitleLabel","title");
            ButtonLabel("En","english",!Chinese); ButtonLabel("Zh","chinese",Chinese);
            AutomationProperties.SetName(Get<StackPanel>("Languages"),words["language"]);
            bool preview=Current!=null;
            Label("PanelTitle",preview?"preview":"view");
            Label("Indicator",!preview?"local":Current.HasPointer?"taken":"missing");
            Label("Empty","empty"); Label("Sub","sub"); Label("More","more"); Label("Delay","delay");
            foreach(int item in new[]{3,5,10}) ButtonLabel("Sec"+item,"Sec"+item,delay==item);
            ButtonLabel("Select","Select",false,"hint"); ButtonLabel("Save","Save",false,"savehelp");
            ButtonLabel("Repeat","Repeat",false,"retry"); ButtonLabel("Drop","Drop",false,"drophelp");
            foreach(string name in new[]{"Repeat","Drop","Save","Zoom","Viewport"})
                Get<FrameworkElement>(name).Visibility=preview?Visibility.Visible:Visibility.Collapsed;
            foreach(string name in new[]{"Select","Guide"})
                Get<FrameworkElement>(name).Visibility=preview?Visibility.Collapsed:Visibility.Visible;
            var image=Get<Image>("Picture");
            image.Source=preview?Current.Image:null;
            AutomationProperties.SetName(image,words["preview"]);
            Get<TextBlock>("SizeLabel").Text=preview?region.Width+" × "+region.Height+" px":"";
            ApplyZoom();
            Label("Status",status);
            bool warn=Array.IndexOf(new[]{"failed","badsize","saveerror","exists","pref","off"},status)>=0;
            var color=new SolidColorBrush(warn?Color.FromRgb(204,220,250):Color.FromRgb(191,205,218));
            Get<TextBlock>("Status").Foreground=color;
            Get<System.Windows.Shapes.Path>("Dot").Fill=warn?color:(Brush)Body.Resources["Cyan"];
        }
        void ApplyZoom() {
            ButtonLabel("Zoom",zoom?"fit":"Zoom");
            var scroll=Get<ScrollViewer>("Viewport");
            var image=Get<Image>("Picture");
            bool actual=zoom && Current!=null;
            var source=PresentationSource.FromVisual(this);
            var scale=source==null?Matrix.Identity:source.CompositionTarget.TransformToDevice;
            image.Width=actual?Current.Image.PixelWidth/scale.M11:Double.NaN;
            image.Height=actual?Current.Image.PixelHeight/scale.M22:Double.NaN;
            RenderOptions.SetBitmapScalingMode(image,actual?BitmapScalingMode.NearestNeighbor:BitmapScalingMode.HighQuality);
            scroll.HorizontalScrollBarVisibility=scroll.VerticalScrollBarVisibility=
                actual?ScrollBarVisibility.Auto:ScrollBarVisibility.Disabled;
        }
        void Start(bool repeat) {
            if(busy) return;
            busy=true;
            try {
                Hide();
                if(repeat) Selected(region); else host.Pick(Selected);
            } catch {Return("failed");}
        }
        void Selected(R? result) {
            if(!result.HasValue) {Return("cancelled"); return;}
            R next=result.Value;
            if(!Area.Valid(next)) {Return("badsize"); return;}
            try {
                host.Wait(next,delay,delegate(bool elapsed) {
                    if(!elapsed) {Return("cancelled");return;}
                    try {
                        Shot shot=host.Snap(next);
                        Current=shot; region=next; zoom=false;
                        Return(shot.HasPointer?"again":"off");
                    } catch {Return("failed");}
                });
            } catch {Return("failed");}
        }
        void Return(string key) {
            busy=false; status=key;
            Refresh(); Show(); Activate(); Get<Button>(Current==null?"Select":"Save").Focus();
        }
        void Save() {
            if(Current==null || busy) return;
            try {
                string file=host.Destination(this);
                if(String.IsNullOrEmpty(file)) status="savecancel";
                else if(!String.Equals(Path.GetExtension(file),".png",StringComparison.OrdinalIgnoreCase)) status="saveerror";
                else if(File.Exists(file)) status="exists";
                else {Export.Write(Current.Image,file); status="saved";}
            } catch {status="saveerror";}
            Refresh();
        }
    }
}
