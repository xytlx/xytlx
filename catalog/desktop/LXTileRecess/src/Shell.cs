using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;
using Path=System.IO.Path;

namespace Tile {
    public sealed partial class Shell : Window {
        readonly Grid root;
        readonly string folder;
        readonly Desktop desk=new Desktop();
        readonly DispatcherTimer timer=new DispatcherTimer();
        readonly List<Item> entries=new List<Item>();
        public readonly Session Session;
        public readonly Words Lang;
        public readonly Button English,Chinese,Go,End;
        public readonly StackPanel Rows;
        int ticks;
        bool exiting,allowExit,updating;
        string notice="",mapKey,rendered;
        readonly string[] accents={"#6FF4D6","#92B9FF","#C8AEFF","#FFD397","#FFAFC4","#9CE5FF"};

        public Shell(string folder) {
            this.folder=folder;
            Lang=new Words(folder);
            Session=new Session(desk,Path.Combine(folder,"session"));
            Title="LXTileRecess";FontFamily=new FontFamily("Segoe UI, Microsoft YaHei UI");
            Foreground=Ink("#F1F6FF");FontSize=14;Background=Ink("#0B1425");
            Width=Math.Min(1060,SystemParameters.WorkArea.Width);
            Height=Math.Min(700,SystemParameters.WorkArea.Height);
            MinHeight=495;MinWidth=800;
            WindowStartupLocation=WindowStartupLocation.CenterScreen;
            var a=typeof(Shell).Assembly;
            using(var stream=a.GetManifestResourceStream("theme"))root=(Grid)XamlReader.Load(stream);
            Content=root;
            InputMethod.SetIsInputMethodEnabled(root,false);
            using(var stream=a.GetManifestResourceStream("icon")){
                var frames=new IconBitmapDecoder(stream,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad).Frames;
                Icon=frames.OrderByDescending(x=>x.PixelWidth).First();
                Get<Image>("Brand").Source=Icon;
            }
            English=Btn("English");Chinese=Btn("Chinese");Go=Btn("Go");End=Btn("End");
            Rows=Get<StackPanel>("Rows");
            English.Click+=delegate{Switch("en");};
            Chinese.Click+=delegate{Switch("zh-CN");};
            Btn("Help").Click+=delegate{MessageBox.Show(this,T("guide"),T("help"));};
            Btn("Refresh").Click+=delegate{notice="";Tick(true);};
            Btn("ExportButton").Click+=delegate{
                try{
                    var dialog=new Microsoft.Win32.SaveFileDialog{FileName="LXTileRecess-layout.txt",
                        DefaultExt=".txt",Filter="TXT (*.txt)|*.txt",Title=T("plan"),AddExtension=true};
                    if(dialog.ShowDialog(this)==true)Export(dialog.FileName);
                }catch{notice="failed";Draw();}
            };
            Btn("Discard").Click+=delegate{
                if(Confirm("confirm")){Session.Discard();notice="";Tick(true);}
            };
            Go.Click+=delegate{notice="";Session.Start();Tick(false);};
            End.Click+=delegate{Stop();};
            PreviewKeyDown+=delegate(object sender,KeyEventArgs e){
                if(e.Key==Key.Escape && End.IsVisible && End.IsEnabled){e.Handled=true;Stop();}
                if(e.Key==Key.F5){e.Handled=true;Tick(true);}
            };
            Closing+=delegate(object sender,System.ComponentModel.CancelEventArgs e){
                if(allowExit || Session.Mode=="recover" || Session.Mode=="damaged")return;
                if(Session.Mode=="paused" && Session.Restoring){e.Cancel=!Confirm("exit");return;}
                if(Session.Mode=="preview"){foreach(var i in Session.Items)desk.Release(i);return;}
                e.Cancel=true;exiting=true;Session.Stop();Draw();
            };
            Closed+=delegate{timer.Stop();};
            timer.Interval=TimeSpan.FromMilliseconds(140);
            timer.Tick+=delegate{Tick(++ticks%8==0);};
            Loaded+=delegate{Tick(true);timer.Start();};
            Get<ScrollViewer>("Scroll").SizeChanged+=delegate{mapKey=null;};
        }

        bool Confirm(string key){
            return MessageBox.Show(this,T(key),Title,MessageBoxButton.YesNo,MessageBoxImage.Question,
                MessageBoxResult.No)==MessageBoxResult.Yes;
        }
        void Stop(){notice="";Session.Stop();Tick(false);}
        string T(string key,params object[] args){return Lang.T(key,args);}
        TElement Get<TElement>(string name) where TElement:FrameworkElement{return (TElement)root.FindName(name);}
        Button Btn(string name){return Get<Button>(name);}
        void Label(string name,string value){Get<TextBlock>(name).Text=value;}
        static void Visible(UIElement e,bool show){e.Visibility=show?Visibility.Visible:Visibility.Collapsed;}
        static void NameOf(DependencyObject el,string name){AutomationProperties.SetName(el,name);}
        static readonly Dictionary<string,SolidColorBrush> palette=new Dictionary<string,SolidColorBrush>();
        static SolidColorBrush Ink(string hex){
            SolidColorBrush b;
            if(!palette.TryGetValue(hex,out b)){
                b=new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));b.Freeze();palette.Add(hex,b);
            }
            return b;
        }
        Brush Accent(int n){return Ink(accents[Math.Max(n,0)%accents.Length]);}
        void Switch(string code){
            Lang.Select(code);notice=Words.Save(folder,code)?"":"langFail";
            Draw();
        }
        int Number(Display display){return Session.Displays.IndexOf(display)+1;}
        public void Export(string path){
            var sb=new StringBuilder();
            sb.AppendLine(T("export"));
            foreach(var slot in Session.Plan()){
                var r=slot.Target;
                sb.AppendLine(string.Format("{0}  |  {1}  |  x={2}  y={3}  w={4}  h={5}",
                    T("screen",Number(slot.Screen)),T("zone",Session.Items.IndexOf(slot.Window)+1),
                    r.X,r.Y,r.Width,r.Height));
            }
            File.WriteAllText(path,sb.ToString(),new UTF8Encoding(true));
            notice="saved"; Draw();
        }
        void Tick(bool scan){
            if(updating)return;
            updating=true;
            try{
                int before=Session.Items.Count;
                Session.Pulse();
                if(Session.Items.Count!=before)scan=true;
                if(exiting && Session.Mode=="preview"){
                    allowExit=true;Close();return;
                }
                if(Session.Mode=="paused")exiting=false;
                if(scan){
                    var current=desk.List();
                    entries.RemoveAll(x=>!current.Any(i=>i.Same(x)));
                    foreach(var i in current.OrderBy(x=>x.Title,StringComparer.OrdinalIgnoreCase)){
                        int k=entries.FindIndex(x=>x.Same(i));
                        if(k<0)entries.Add(i);else entries[k]=i;
                    }
                }
                Draw();
            } finally {updating=false;}
        }
        static TextBlock Text(string text,double size,Brush brush,bool bold){
            return new TextBlock{Text=text,FontSize=size,Foreground=brush,
                TextTrimming=TextTrimming.CharacterEllipsis,FontWeight=bold?FontWeights.SemiBold:FontWeights.Normal};
        }
        void UpdateRows(){
            Visible(Get<TextBlock>("None"),entries.Count==0);
            for(int n=Rows.Children.Count-1;n>=0;n--){
                var old=(CheckBox)Rows.Children[n];
                if(!entries.Any(x=>x.Same((Item)old.Tag)))Rows.Children.RemoveAt(n);
            }
            for(int j=0;j<entries.Count;j++){
                var row=entries[j];
                CheckBox c;
                if(j<Rows.Children.Count)c=(CheckBox)Rows.Children[j];
                else{
                    var contents=new StackPanel();
                    contents.Children.Add(Text("",15,Ink("#F2F7FF"),true));
                    var description=Text("",13,Ink("#B3C6E0"),false);
                    description.Margin=new Thickness(0,5,0,0);
                    contents.Children.Add(description);
                    c=new CheckBox{Content=contents};
                    RoutedEventHandler selected=delegate{
                        if(updating)return;
                        var item=(Item)c.Tag;
                        var existing=Session.Items.FirstOrDefault(x=>x.Same(item));
                        if(c.IsChecked==true && existing==null)Session.Add(item);
                        if(c.IsChecked==false && existing!=null)Session.Remove(existing);
                        notice="";Tick(false);
                    };
                    c.Checked+=selected;
                    c.Unchecked+=selected;
                    Rows.Children.Add(c);
                }
                int k=Session.Items.FindIndex(x=>x.Same(row));
                var i=k<0?row:Session.Items[k];
                c.Tag=i;c.IsChecked=k>=0 && !i.Leaving;
                c.IsEnabled=Session.CanEdit && (k<0 || !i.Leaving);
                c.Foreground=Accent(k);c.Uid=k<0?"":(k+1).ToString("00");
                var lines=(StackPanel)c.Content;
                string d=Session.Displays.Count==0?"":T("screen",Number(Layout.Nearest(Session.Displays,i.Box)))+"    ·    ";
                d+=i.Mini?T("mini"):i.Box.Width+" × "+i.Box.Height;
                ((TextBlock)lines.Children[0]).Text=i.Title;
                ((TextBlock)lines.Children[1]).Text=d;
                c.ToolTip=i.Title+"\n"+d;
                NameOf(c,T("choose",i.Title)+"  "+d);
            }
        }
        void Draw(){
            string mode=Session.Mode;
            string signature=mode+Session.Reason+Lang.Code+notice+Session.AwaitingWake+Session.Key(Session.Displays)+
                string.Join("|",entries.Concat(Session.Items).Select(i=>i.H+" "+i.Title+" "+i.Box+i.Mini+i.Leaving+i.Touched));
            if(signature==rendered && mapKey!=null)return;
            rendered=signature;
            bool preview=mode=="preview",live=mode=="live",restore=mode=="restore",paused=mode=="paused";
            bool normal=preview||live;
            bool zh=Lang.Code=="zh-CN";
            root.Language=XmlLanguage.GetLanguage(Lang.Code);
            English.Background=Chinese.Background=Brushes.Transparent;
            (zh?Chinese:English).Background=Ink("#2B4569");
            (zh?Chinese:English).Foreground=Ink("#88F3DE");
            (zh?English:Chinese).Foreground=Ink("#BDCDE3");
            NameOf(Get<Border>("Languages"),T("selectLang"));
            Btn("Help").Content=T("help");
            Btn("Discard").Content=T("forget");
            Btn("Refresh").ToolTip=T("refresh")+"   F5";NameOf(Btn("Refresh"),T("refresh"));
            Label("WindowsLabel",T("windows"));Label("None",T("noWindows"));
            Label("PickHint",T(live?"livePick":preview?"pick":"recoverHint"));
            Label("Chosen",T("chosen",Session.Items.Count(i=>!i.Leaving)));
            Label("Heading",T(preview?"view":mode));
            Label("Smart",T("smart"));Label("Per",T("per"));
            Go.Content=T("go");End.Content=T(live?"stop":"retry");
            Visible(Go,preview);Visible(End,!preview && mode!="damaged");End.IsEnabled=!restore;
            Visible(Btn("Discard"),mode=="recover" || mode=="damaged" || (paused && Session.Restoring));
            Btn("ExportButton").Content=T("plan");Btn("ExportButton").ToolTip=T("exportHelp");
            var plan=Session.Plan();
            Go.IsEnabled=plan.Count>0;
            Btn("ExportButton").IsEnabled=normal && plan.Count>0;
            UpdateRows();
            bool empty=plan.Count==0;
            bool arranging=live && plan.Any(x=>!x.Window.Touched);
            Label("Status",T(preview?"ready":live?(arranging?"working":"running"):mode));
            Get<Ellipse>("Light").Fill=Ink(preview?"#92B9FF":live?"#65EDD2":"#FFBB95");
            string reason=Session.Reason;
            if(preview && Session.AwaitingWake>0)reason="asleep";
            if(normal && notice!="")reason=notice;
            if(reason=="")reason=preview?"idle":live?"esc":restore?"pending":paused?"retryMessage":mode+"Hint";
            Label("Detail",T(reason));
            Visible(Get<StackPanel>("Empty"),empty || !normal);
            Visible(Get<ScrollViewer>("Scroll"),!empty && normal);
            bool waiting=Session.Items.Count>0;
            Label("EmptyTitle",T(normal?(waiting?"waiting":"blank"):mode));
            Label("EmptyHint",T(normal?(waiting?"wake":"hint"):paused?"retryMessage":reason));
            if(normal && !empty)DrawMaps(plan);
            else mapKey="";
        }
    }
}
