using System;
using System.Collections.Generic;
using System.Globalization;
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
using Microsoft.Win32;
[assembly:AssemblyVersion("0.1.0.0")]
[assembly:AssemblyFileVersion("0.1.0.0")]
[assembly:AssemblyProduct("LXEventKalmia")]
[assembly:AssemblyCopyright("Copyright 2026 xytlx")]

namespace Kalmia {
    public partial class Desktop {
        public readonly Window View;
        public bool Zh {get;private set;}
        public Events Book {get;private set;}
        public int Selected {get;private set;}
        Photos Data {get{return Book.Data;}}
        readonly string pref;
        readonly Dictionary<string,string[]> strings=new Dictionary<string,string[]>();
        CancellationTokenSource scan;
        bool updating,closed;
        long checkpoint;
        bool dirty {get{return Book!=null && Book.Revision!=checkpoint;}}
        int progress;
        string message="";
        object[] values;
        List<string> skipped=new List<string>();
        TextBox title,minutes;
        ComboBox year;
        ScrollViewer sheet;
        Canvas page;

        [STAThread] static void Main(){
            var app=new Application();
            var desktop=new Desktop(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LXEventKalmia","language.txt"));
            app.Run(desktop.View);
        }
        Stream Resource(string name){return typeof(Desktop).Assembly.GetManifestResourceStream(name);}
        T Get<T>(string name) where T:FrameworkElement{return (T)View.FindName(name);}
        Button B(string name){return Get<Button>(name);}
        TextBlock Label(string name){return Get<TextBlock>(name);}
        string T(string key,params object[] args){
            if(key=="")return "";
            return string.Format(CultureInfo.InvariantCulture,strings[key][Zh?2:1],args);
        }
        static void A11y(DependencyObject control,string name){AutomationProperties.SetName(control,name);}
        void Set(string id,bool value){Get<FrameworkElement>(id).Visibility=value?Visibility.Visible:Visibility.Collapsed;}
        void On(string id,Action action){B(id).Click+=(s,e)=>action();}
        public Desktop(string languageFile){
            pref=languageFile;Zh=Preferences.Chinese(pref);
            using(var reader=new StreamReader(Resource("Messages.tsv"))){
                string line;
                while((line=reader.ReadLine())!=null){
                    var cells=line.Replace("\\n","\n").Split('|');strings.Add(cells[0],cells);
                }
            }
            using(var stream=Resource("Window.xaml"))View=(Window)XamlReader.Load(stream);
            using(var icon=System.Drawing.Icon.ExtractAssociatedIcon(typeof(Desktop).Assembly.Location)){
                var img=System.Windows.Interop.Imaging.CreateBitmapSourceFromHIcon(icon.Handle,Int32Rect.Empty,BitmapSizeOptions.FromEmptyOptions());
                img.Freeze();View.Icon=img;Get<Image>("IconImage").Source=img;using(var mark=Resource("Mark.png"))Get<Image>("Mark").Source=BitmapFrame.Create(mark,BitmapCreateOptions.None,BitmapCacheOption.OnLoad);
            }
            title=Get<TextBox>("TitleBox");minutes=Get<TextBox>("Minutes");year=Get<ComboBox>("Year");
            sheet=Get<ScrollViewer>("Sheet");page=Get<Canvas>("Page");
            On("Language",()=>{
                Zh=!Zh;Translate();
                if(!Preferences.Store(pref,Zh))Notice("Prefs");
            });
            On("Folder",Choose);On("Choose",Choose);On("Open",Open);
            On("Save",()=>Write(false));On("Export",()=>Write(true));
            On("Help",()=>MessageBox.Show(View,T("HelpText"),T("Help")));
            On("Cancel",()=>{if(scan!=null)scan.Cancel();});
            On("Skipped",()=>MessageBox.Show(View,T("BadList")+"\n\n"+string.Join("\n",skipped.Take(18))+(skipped.Count>18?"\n…":""),T("Bad",skipped.Count)));
            On("Regroup",Regroup);
            On("Undo",()=>{if(CheckDraft())Edit(()=>Book.Undo());});
            On("Split",()=>{if(CheckDraft())Edit(()=>Book.Split(Selected));});
            On("Merge",()=>{
                if(CheckDraft() && (Book.Name(Selected)=="" || Confirm(T("MergeWarn"))))Edit(()=>Book.Merge(Selected));
            });
            On("Rename",ApplyTitle);
            On("Undated",()=>Select(Data.Dated));
            On("Zoom",Zoom);
            title.KeyDown+=(s,e)=>{
                if(e.Key==Key.Enter){ApplyTitle();e.Handled=true;}
                if(e.Key==Key.Escape){title.Text=Book.Name(Selected);Notice("");e.Handled=true;}
            };
            title.TextChanged+=(s,e)=>{if(!updating)Buttons();};
            minutes.KeyDown+=(s,e)=>{if(e.Key==Key.Enter){Regroup();e.Handled=true;}};
            year.SelectionChanged+=(s,e)=>{
                if(updating || year.SelectedItem==null)return;
                int y=(int)year.SelectedItem;
                if(!CheckDraft()){DrawCalendar();return;}
                Select(Data.Items.FindIndex(p=>p.When.HasValue && p.When.Value.Year==y));
            };
            sheet.ScrollChanged+=(s,e)=>{if(!updating && Book!=null)Paint();};
            sheet.SizeChanged+=(s,e)=>{if(!updating && Book!=null)Layout(true);};
            View.PreviewKeyDown+=Keys;
            View.AllowDrop=true;
            View.Drop+=(s,e)=>{
                var paths=e.Data.GetData(DataFormats.FileDrop) as string[];
                if(scan==null && paths!=null && paths.Length==1 && AcceptLoss())Start(paths[0],null);
            };
            View.Closing+=(s,e)=>{
                if(!AcceptLoss()){e.Cancel=true;return;}
                closed=true;if(scan!=null)scan.Cancel();
            };
            Translate();
        }
        bool Draft {get{return Book!=null && title.Text!=Book.Name(Selected);}}
        bool CheckDraft(){
            if(!Draft)return true;
            Notice("Draft");title.Focus();return false;
        }
        bool Confirm(string messageText){
            var answer=MessageBox.Show(View,messageText,"LXEventKalmia",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No);
            return answer==MessageBoxResult.Yes;
        }
        bool AcceptLoss(){return (!dirty && !Draft) || Confirm(T("Lost"));}
        void Translate(){
            View.Language=XmlLanguage.GetLanguage(Zh?"zh-CN":"en");
            foreach(string id in "Folder Open Save Export Help Cancel Rename Split Merge Undo Regroup".Split(' '))B(id).Content=T(id);
            foreach(string id in "Empty Formats Gap TitleLabel".Split(' '))Label(id).Text=T(id);
            B("Choose").Content=T("Folder");
            B("Language").Content=Zh?"English":"简体中文";
            A11y(B("Language"),Zh?"简体中文 → English":"English → 简体中文");
            A11y(title,T("TitleLabel"));A11y(minutes,T("Gap"));A11y(year,T("Year"));A11y(sheet,T("Sheet"));
            A11y(B("Zoom"),T("Zoom"));B("Zoom").ToolTip=T("Zoom");minutes.ToolTip=T("GapTip");
            Label("Progress").Text=T("Scanning",progress);
            if(Book!=null){Describe(false);DrawCalendar();Paint();}
            Buttons();Notice(message,values);
        }
        void Buttons(){
            bool ready=scan==null,loaded=Book!=null && ready;
            B("Folder").IsEnabled=B("Open").IsEnabled=ready;
            B("Export").IsEnabled=B("Save").IsEnabled=loaded;
            B("Skipped").Content=T("Bad",skipped.Count);Set("Skipped",skipped.Count!=0 && ready);
            Label("State").Text=Book==null?"":T(dirty || Draft?"Dirty":"ReadOnly");
            Get<Grid>("Work").IsEnabled=ready;
            Get<Grid>("EmptyView").IsEnabled=ready;
            if(Book==null)return;
            int k=Book.Index(Selected);
            B("Split").IsEnabled=k>=0 && Book.Groups[k]!=Selected;
            B("Merge").IsEnabled=k>0;
            B("Undo").IsEnabled=Book.CanUndo;
            B("Regroup").IsEnabled=minutes.IsEnabled=Data.Dated>0;
            B("Rename").IsEnabled=Draft;
            Label("Totals").Text=T("Groups",Data.Items.Count,Book.Groups.Count);
        }
        void Notice(string key,params object[] args){
            message=key;values=args;
            var status=Label("Status");status.Text=T(key,args);
            status.ToolTip=status.Text==""?null:status.Text;
            status.Foreground=Brush(key=="Saved" || key=="Exported"?"#006249":"#422880");
        }
        void Choose(){
            using(var picker=new System.Windows.Forms.FolderBrowserDialog()){
                picker.Description=T("Formats");picker.ShowNewFolderButton=false;
                if(picker.ShowDialog()==System.Windows.Forms.DialogResult.OK && AcceptLoss())Start(picker.SelectedPath,null);
            }
        }
        void Open(){
            var picker=new OpenFileDialog{Title=T("Open"),Filter="LXEventKalmia (*.kalmia)|*.kalmia"};
            if(picker.ShowDialog(View)!=true)return;
            try{
                var root=Events.RootOf(picker.FileName);
                if(Confirm(T("Confirm",root)) && AcceptLoss())Start(root,picker.FileName);
            }catch(Exception){Notice("BadProject");}
        }
        void Write(bool export){
            if(!CheckDraft())return;
            string ext=export?".csv":".kalmia";
            var picker=new SaveFileDialog{Title=T(export?"Share":"Private"),Filter=export?"CSV (*.csv)|*.csv":"LXEventKalmia (*.kalmia)|*.kalmia",
                FileName="Events"+ext,DefaultExt=ext,AddExtension=true,OverwritePrompt=true};
            if(picker.ShowDialog(View)!=true)return;
            try{
                if(export)Book.Export(picker.FileName,Zh);
                else {Book.Save(picker.FileName);checkpoint=Book.Revision;Buttons();}
                Notice(export?"Exported":"Saved",picker.FileName);
            }catch(Exception){Notice("WriteError");}
        }
        public async void Start(string folder,string file){
            if(scan!=null)return;
            scan=new CancellationTokenSource();var token=scan.Token;
            progress=0;Notice("");Buttons();Set("Busy",true);Label("Progress").Text=T("Scanning",0);
            B("Cancel").Focus();
            Events next=null;
            try {
                next=await Task.Run(()=>{
                    var photos=Photos.Scan(folder,token,n=>{
                        if(n%100==0)View.Dispatcher.BeginInvoke(new Action(()=>{
                            if(!token.IsCancellationRequested && scan!=null && scan.Token==token){
                                progress=n;Label("Progress").Text=T("Scanning",n);
                            }
                        }));
                    });
                    return file==null?new Events(photos,60):Events.Open(file,photos);
                });
                token.ThrowIfCancellationRequested();
            }catch(OperationCanceledException){next=null;Notice("Canceled");}
            catch(Exception){next=null;Notice(file==null?"ScanError":"BadProject");}
            finally{scan.Dispose();scan=null;Set("Busy",false);}
            if(closed)return;
            if(next!=null && next.Data.Items.Count==0){
                if(Book==null)skipped=next.Data.Bad;
                Notice("NoPhotos");
            }else if(next!=null){
                updating=true;
                Book=next;skipped=Data.Bad;Selected=0;checkpoint=Book.Revision;ClearImages();
                minutes.Text=Book.Gap.ToString();
                Label("Album").Text=new DirectoryInfo(Data.Root).Name;
                Label("Album").ToolTip=Data.Root;
                year.ItemsSource=Data.Items.Take(Data.Dated).Select(p=>p.When.Value.Year).Distinct().ToArray();
                year.IsEnabled=year.Items.Count!=0;
                Set("Work",true);Set("EmptyView",false);View.UpdateLayout();
                Describe(true);DrawCalendar();updating=false;
                Layout(true);sheet.Focus();
            }
            Buttons();
        }
        void Regroup(){
            if(!CheckDraft())return;
            int gap;
            if(!int.TryParse(minutes.Text,NumberStyles.None,CultureInfo.InvariantCulture,out gap) || gap<1 || gap>525600){
                Notice("GapError");minutes.Focus();return;
            }
            if(Confirm(T("Prompt")))Edit(()=>Book.Regroup(gap));
        }
        void ApplyTitle(){
            if(!Draft)return;
            if(title.Text.Any(char.IsControl)){Notice("NameError");return;}
            Edit(()=>Book.Rename(Selected,title.Text));
        }
        void Edit(Action change){
            change();Notice("");minutes.Text=Book.Gap.ToString();
            Describe(true);Buttons();Layout(false);Reveal(false);
        }
        string EventName(int k){
            if(k<0)return T("Undated");
            string custom=Book.Name(Book.Groups[k]);return custom==""?T("Name",k+1):custom;
        }
        void Describe(bool reset){
            var p=Data.Items[Selected];int k=Book.Index(Selected);
            if(reset)title.Text=Book.Name(Selected);
            Label("Filename").Text=Path.GetFileName(p.Key);Label("Filename").ToolTip=p.Key;
            Label("Taken").Text=p.When.HasValue?p.When.Value.ToString("yyyy-MM-dd   HH:mm:ss",CultureInfo.InvariantCulture):T("NoDate");
            Label("Source").Text=p.When.HasValue?"EXIF  ·  "+T("Time")+"  ·  "+(p.Offset==""?T("NoZone"):"UTC"+p.Offset):"";
            Label("Current").Text=EventName(k);Label("Current").ToolTip=EventName(k);
            int start=k<0?Data.Dated:Book.Groups[k],end=k<0?Data.Items.Count:Book.End(k);
            Label("Position").Text=(Selected-start+1)+" / "+(end-start);
            Set("Editing",k>=0);
            ShowImage();
        }
        public void Select(int index){
            if(index<0 || index>=Data.Items.Count || !CheckDraft())return;
            Selected=index;Notice("");Describe(true);Buttons();DrawCalendar();
            Reveal(false);Paint();sheet.Focus();
        }
        void Keys(object sender,KeyEventArgs e){
            if(scan!=null){if(e.Key==Key.Escape)scan.Cancel();return;}
            if(Book==null)return;
            if(Keyboard.Modifiers==ModifierKeys.Control && e.Key==Key.S){Write(false);e.Handled=true;return;}
            if(e.OriginalSource is TextBox || year.IsKeyboardFocusWithin)return;
            if(Keyboard.Modifiers==ModifierKeys.Control && e.Key==Key.Z && Book.CanUndo){
                if(CheckDraft())Edit(()=>Book.Undo());e.Handled=true;return;
            }
            if(!sheet.IsKeyboardFocusWithin)return;
            int i=Selected;
            switch(e.Key){
                case Key.Left:i--;break;case Key.Right:i++;break;
                case Key.Down:i=Vertical(1);break;case Key.Up:i=Vertical(-1);break;
                case Key.Home:i=0;break;case Key.End:i=Data.Items.Count-1;break;
                case Key.Enter:Zoom();e.Handled=true;return;
                default:return;
            }
            Select(i);e.Handled=true;
        }
    }
}
