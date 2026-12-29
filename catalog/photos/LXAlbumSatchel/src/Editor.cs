using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Automation;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Reflection;
using Microsoft.Win32;

[assembly: AssemblyTitle("LXAlbumSatchel")]
[assembly: AssemblyProduct("LXAlbumSatchel")]
[assembly: AssemblyCopyright("Copyright 2026 xytlx")]
[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyInformationalVersion("0.1.1")]

namespace LXAlbumSatchel
{
    static class Program
    {
        [STAThread]
        static void Main()
        {
            var app=new Application();
            var dir=Environment.GetEnvironmentVariable("LOCALAPPDATA");
            var editor=new Editor(String.IsNullOrEmpty(dir) ? null : Path.Combine(dir,"LXAlbumSatchel","language.txt"));
            var bounds=SystemParameters.WorkArea;
            var window=new Window {
                Title="LXAlbumSatchel", Content=editor.Root, Icon=Editor.Icon,
                MinWidth=660,MinHeight=415,Width=Math.Min(bounds.Width,1176),
                Height=Math.Min(bounds.Height,796),WindowStartupLocation=WindowStartupLocation.CenterScreen
            };
            window.Closing+=(s,e)=> { if(editor.Writing) e.Cancel=true; };
            app.Run(window);
        }
    }

    public sealed class Editor
    {
        public FrameworkElement Root { get; private set; }
        public bool Chinese { get; private set; }
        public bool Busy { get; private set; }
        public bool Writing { get; private set; }
        public Func<string[]> Pick;
        public Func<string> Save;

        public static BitmapSource Icon
        {
            get {
                using (var s=Assets.Read("app.ico"))
                    return new IconBitmapDecoder(s,BitmapCreateOptions.None,BitmapCacheOption.OnLoad).Frames.Last();
            }
        }

        readonly ObservableCollection<Photo> photos=new ObservableCollection<Photo>();
        readonly string preference;
        readonly ListBox film;
        readonly TextBox title, caption, budget;
        Package package;
        Photo removed;
        int oldIndex, skipped, processed, queued;
        bool compact, editing, noStorage;
        volatile bool stop;
        string state="ready";

        T Get<T>(string name) where T:class { return (T)Root.FindName(name); }
        Button Btn(string name) { return Get<Button>(name); }
        TextBlock Label(string name) { return Get<TextBlock>(name); }
        string L(string en,string zh) { return Chinese ? zh : en; }
        static Brush Ink(string hex) { return (Brush)new BrushConverter().ConvertFromString(hex); }
        static Visibility Visible(bool b) { return b ? Visibility.Visible : Visibility.Collapsed; }
        void Name(string id,string value)
        {
            var item=Get<FrameworkElement>(id);
            AutomationProperties.SetName(item,value);
            item.ToolTip=value;
        }

        public Editor(string settings)
        {
            preference=settings;
            try { Chinese=File.ReadAllText(settings).Trim()=="zh-CN"; } catch { Chinese=false; }
            Root=(FrameworkElement)XamlReader.Parse(Assets.Text("Editor.xaml"));
            Get<Image>("Logo").Source=Icon;
            title=Get<TextBox>("AlbumTitle");
            caption=Get<TextBox>("Caption");
            budget=Get<TextBox>("Budget");
            film=Get<ListBox>("Film");
            film.ItemsSource=photos;
            film.SelectionChanged+=(s,e)=> { if (!editing) Selected(); };
            title.TextChanged+=(s,e)=>Changed();
            caption.TextChanged+=(s,e)=>{
                if (!editing && film.SelectedItem!=null)
                {
                    ((Photo)film.SelectedItem).Caption=caption.Text;
                    Changed();
                }
            };
            budget.TextChanged+=(s,e)=>Changed();
            Btn("En").Click+=(s,e)=>SetLanguage(false);
            Btn("Zh").Click+=(s,e)=>SetLanguage(true);
            Btn("Earlier").Click+=(s,e)=>Move(-1);
            Btn("Later").Click+=(s,e)=>Move(1);
            Btn("Remove").Click+=(s,e)=>Remove();
            Btn("Undo").Click+=(s,e)=>Undo();
            Btn("Export").Click+=(s,e)=>Export();
            Pick=ChooseFiles;
            Save=Destination;
            Btn("Add").Click+=(s,e)=>{
                if (Busy) { stop=true; return; }
                try { Import(Pick()); } catch { state="picker"; Refresh(); }
            };
            Root.AllowDrop=true;
            Root.DragOver+=(s,e)=>{
                e.Effects=!Busy && e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy : DragDropEffects.None;
                e.Handled=true;
            };
            Root.Drop+=(s,e)=>{
                if(!Busy && e.Data.GetDataPresent(DataFormats.FileDrop)) Import(e.Data.GetData(DataFormats.FileDrop) as string[]);
            };
            Root.SizeChanged+=(s,e)=>Layout();
            Get<Border>("Meter").Loaded+=(s,e)=>Refresh();
            ((Grid)Get<Border>("Meter").Parent).SizeChanged+=(s,e)=>Refresh();
            Layout();
            Selected();
        }

        void Layout()
        {
            compact=Root.ActualHeight<625 || Root.ActualWidth<930;
            bool narrow=Root.ActualWidth<860;
            Get<ColumnDefinition>("Side").Width=new GridLength(narrow?268:334);
            Get<RowDefinition>("FilmRow").Height=new GridLength(compact?80:119);
            Get<DockPanel>("Bar").Margin=compact?new Thickness(13,6,13,6):new Thickness(22,15,22,15);
            Get<StackPanel>("Panel").Margin=compact?new Thickness(14,8,14,8):new Thickness(25,20,25,20);
            Get<StackPanel>("Intro").Margin=compact?new Thickness(19,16,0,0):new Thickness(42,44,0,0);
            Label("DropTitle").FontSize=compact?23:36;
            Label("DropHint").FontSize=compact?14:16;
            Label("Details").Visibility=Visible(!compact);
            Label("Tip").Visibility=Visible(!compact);
            Label("CaptionLabel").Margin=new Thickness(0,compact?5:14,0,4);
            Get<Border>("Rule").Margin=new Thickness(0,compact?7:21,0,compact?7:21);
            Label("Total").Margin=compact?new Thickness(0,3,0,3):new Thickness(0,10,0,7);
            Label("Total").FontSize=compact?16:19;
            Label("Format").Margin=new Thickness(0,compact?7:22,0,0);
            Label("Privacy").Margin=new Thickness(0,compact?3:6,0,0);
            Btn("Export").Margin=new Thickness(0,compact?8:20,0,0);
            Btn("Export").Height=compact?36:45;
            Label("EarlierText").Visibility=Label("LaterText").Visibility=Visible(!narrow);
            Translate();
        }

        void SetLanguage(bool zh)
        {
            Chinese=zh;
            try
            {
                string parent=Path.GetDirectoryName(preference);
                Directory.CreateDirectory(parent);
                File.WriteAllText(preference,zh?"zh-CN":"en");
                noStorage=false;
            }
            catch { noStorage=true; }
            Translate();
        }

        void Translate()
        {
            Root.Language=XmlLanguage.GetLanguage(Chinese?"zh-CN":"en");
            foreach (string key in new[]{"En","Zh"})
            {
                bool active=(key=="Zh")==Chinese;
                var b=Btn(key);
                b.Background=Ink(active?"#D5E9DD":"#F5F8FB");
                b.BorderBrush=Ink(active?"#1D665B":"#A0ADA6");
                b.FontWeight=active?FontWeights.Bold:FontWeights.Normal;
                Name(key,b.Content.ToString()+(active?L(" (selected)","（已选）"):""));
            }
            Label("DropTitle").Text=L("Drop photos here","拖入照片");
            Label("DropHint").Text=L("JPEG or PNG  ·  Local files only","JPEG 或 PNG  ·  仅处理本地文件");
            Label("EmptyFilm").Text=L("Select a photo here to change its order.","添加后，在此选中照片调整顺序。");
            Label("Details").Text=L("Album details","相册设置");
            Label("TitleLabel").Text=L("Album title","相册标题");
            Label("CaptionLabel").Text=L("Selected photo title","所选照片标题");
            Label("LimitLabel").Text=L("Size limit","容量上限");
            Label("EarlierText").Text=L("Earlier","前移");
            Label("LaterText").Text=L("Later","后移");
            Btn("Remove").Content=L("Remove","移除");
            Btn("Undo").Content=L("Undo","撤销");
            Name("Earlier",L("Move photo earlier","将照片前移"));
            Name("Later",L("Move photo later","将照片后移"));
            Name("Undo",L("Undo last removal","撤销上次移除"));
            Name("Remove",L("Remove from album only","仅从相册中移除"));
            Name("Film",L("Photo order","照片顺序"));
            Name("AlbumTitle",Label("TitleLabel").Text);
            Name("Caption",Label("CaptionLabel").Text);
            Name("Budget",L("Unpacked size limit in MiB","解压后容量上限，单位 MiB"));
            Label("Format").Text=L("Offline HTML + JPEG copies","离线网页与 JPEG 副本");
            Label("Privacy").Text=L("Source metadata including GPS removed. No originals or filenames.",
                "移除定位及其他原始元数据。不含原图和原文件名。");
            Label("ExportText").Text=L("Export album ZIP","导出相册 ZIP");
            Name("Export",Label("ExportText").Text);
            Label("Tip").Text=L("Extract every file together, then open index.html in your browser.",
                "完整解压后，用浏览器打开 index.html。");
            Refresh();
        }

        void Selected()
        {
            editing=true;
            var item=film.SelectedItem as Photo;
            caption.Text=item==null?"":item.Caption;
            Get<Image>("Preview").Source=item==null?null:Photo.Display(item.Screen,0);
            Get<Grid>("Welcome").Visibility=Visible(item==null);
            Get<DockPanel>("FileBar").Visibility=Visible(item!=null);
            Label("FileLabel").Text=item==null?"":item.Name;
            Label("FileLabel").ToolTip=Label("FileLabel").Text;
            Label("Pixels").Text=item==null?"":item.Width+" × "+item.Height;
            if (item!=null) film.ScrollIntoView(item);
            editing=false;
            Refresh();
        }

        void Reselect(int index)
        {
            for (int i=0;i<photos.Count;i++) photos[i].Renumber(i+1);
            film.SelectedIndex=index;
            editing=false;
            Selected();
            Changed();
        }

        void Move(int step)
        {
            int i=film.SelectedIndex;
            if (i<0 || i+step<0 || i+step>=photos.Count) return;
            editing=true;
            photos.Move(i,i+step);
            Reselect(i+step);
        }

        void Remove()
        {
            oldIndex=film.SelectedIndex;
            if (oldIndex<0) return;
            removed=photos[oldIndex];
            editing=true;
            photos.RemoveAt(oldIndex);
            Reselect(Math.Min(oldIndex,photos.Count-1));
        }

        void Undo()
        {
            if (removed==null) return;
            editing=true;
            photos.Insert(oldIndex,removed);
            removed=null;
            Reselect(oldIndex);
        }

        void Changed()
        {
            state="ready";
            package=photos.Count>0?new Package(photos,title.Text):null;
            Refresh();
        }

        string[] ChooseFiles()
        {
            var dlg=new OpenFileDialog { Title=L("Add photos","添加照片"),Multiselect=true,
                Filter="JPEG + PNG|*.jpg;*.jpeg;*.png;*.jfif",AddExtension=false,RestoreDirectory=true };
            return dlg.ShowDialog()==true?dlg.FileNames:null;
        }

        string Destination()
        {
            var dlg=new SaveFileDialog { Title=L("Choose a new ZIP file","选择新 ZIP 文件"),
                FileName="Album.zip",Filter="ZIP|*.zip",DefaultExt=".zip",
                OverwritePrompt=false,RestoreDirectory=true };
            return dlg.ShowDialog()==true?dlg.FileName:null;
        }

        async void Import(string[] paths)
        {
            if (Busy || paths==null || paths.Length==0) return;
            Busy=true;
            stop=false;
            processed=skipped=0;
            queued=paths.Length;
            state="load";
            Refresh();
            int original=photos.Count;
            long used=package==null?0:package.Screen+package.Thumbs;
            var batch=new List<Photo>();
            try
            {
                foreach (string path in paths)
                {
                    if (stop) break;
                    if (original+batch.Count>=500) { skipped+=queued-processed; break; }
                    try
                    {
                        var p=await Task.Run(()=>Photo.Read(path));
                        int bytes=p.Thumb.Length+p.Screen.Length;
                        if (used+bytes>384L*1024*1024) { skipped+=queued-processed; break; }
                        used+=bytes;
                        batch.Add(p);
                    }
                    catch (Exception) { skipped++; }
                    processed++;
                    Refresh();
                }
                if (!stop && batch.Count>0)
                {
                    editing=true;
                    removed=null;
                    foreach (var p in batch) photos.Add(p);
                    Reselect(original);
                }
                state=stop?"stopped":skipped>0?"skipped":"ready";
            }
            finally { Busy=false; Refresh(); }
        }

        async void Export()
        {
            if (Busy || !Btn("Export").IsEnabled) return;
            try
            {
                string path=Save();
                if (String.IsNullOrEmpty(path)) return;
                if (File.Exists(path)) { state="exists"; Refresh(); return; }
                Busy=Writing=true;
                state="write";
                Refresh();
                Package data=package;
                await Task.Run(()=>data.Write(path));
                state="saved";
            }
            catch (Exception) { state="failed"; }
            finally { Busy=Writing=false; Refresh(); }
        }

        static string MiB(long bytes) { return (bytes/1048576.0).ToString("0.00",System.Globalization.CultureInfo.InvariantCulture); }

        void Refresh()
        {
            int count=photos.Count, index=film.SelectedIndex;
            bool selected=index>=0, active=!Busy;
            Label("AddText").Text=Busy && !Writing ? L("Cancel","取消") : L("Add photos","添加照片");
            Name("Add",Label("AddText").Text);
            Btn("Add").IsEnabled=!Writing;
            Btn("Earlier").IsEnabled=active && index>0;
            Btn("Later").IsEnabled=active && selected && index<count-1;
            Btn("Remove").IsEnabled=caption.IsEnabled=active && selected;
            Btn("Undo").IsEnabled=active && removed!=null;
            title.IsEnabled=budget.IsEnabled=film.IsEnabled=active;
            Label("EmptyFilm").Visibility=Visible(count==0);
            Label("Position").Text=(compact?"":L("Filmstrip   ","照片顺序   "))+(index+1)+" / "+count;
            int limit;
            bool valid=Int32.TryParse(budget.Text,out limit) && limit>=1 && limit<=9999;
            long bytes=package==null?0:package.Bytes;
            double fraction=valid?bytes/(limit*1048576.0):0;
            Btn("Export").IsEnabled=active && count>0 && valid && fraction<=1;
            Label("Total").Text=MiB(bytes)+L(" MiB unpacked"," MiB 解压后");
            Label("Total").ToolTip=bytes+L(" bytes"," 字节");
            var meter=Get<Border>("Meter");
            meter.Width=((Grid)meter.Parent).ActualWidth*Math.Min(1,fraction);
            meter.Background=Ink(fraction>1?"#7A31CD":"#176861");
            Label("Breakdown").Text=String.Format(L("Photos {0} MiB  ·  Thumbs {1} MiB","适屏图 {0} MiB  ·  缩略图 {1} MiB"),
                MiB(package==null?0:package.Screen),MiB(package==null?0:package.Thumbs));
            string note;
            bool warning=false;
            if (state=="load") note=L("Preparing photos  ","正在处理照片  ")+processed+" / "+queued;
            else if (state=="write") note=L("Writing album…","正在写入相册…");
            else if (!valid) { note=L("Enter a limit from 1 to 9999 MiB.","容量上限请输入 1 至 9999 MiB。"); warning=true; }
            else if (fraction>1) { note=L("Over the limit. Raise it or remove photos.","已超过上限。请提高上限或移除部分照片。"); warning=true; }
            else switch(state)
            {
                case "picker": note=L("Could not select files. Try dropping them here.","无法选择文件。请尝试将照片拖入窗口。"); warning=true; break;
                case "failed": note=L("Could not write the ZIP. Choose a writable folder and a new ZIP name.","写入失败。请换用可写文件夹和新的 ZIP 文件名。"); warning=true; break;
                case "exists": note=L("That file already exists. Export again with a new name.","文件已存在。请重新导出并使用新文件名。"); warning=true; break;
                case "saved": note=L("Album saved. Extract all files together and open index.html.","相册已保存。请完整解压，然后打开 index.html。"); break;
                case "stopped": note=L("Import cancelled. Your selection is unchanged.","导入已取消。已保留原有选择。"); break;
                default: note=count==0 ? L("Add JPEG or PNG files to build an offline album.","添加 JPEG 或 PNG，制作离线相册。")
                    : L("Check photos and titles for visible locations before sharing.","分享前请检查画面和标题中是否含有地点信息。"); break;
            }
            if (state=="skipped")
            {
                note=String.Format(L("Skipped {0}. Check file access, format and size limits.","已跳过 {0} 个文件，请检查格式、大小与读取权限。"),skipped)
                    +(warning?" "+note:"");
                warning=true;
            }
            if (noStorage) note+=L(" Language is temporary."," 语言偏好仅本次有效。");
            Label("Status").Text=note;
            Label("Status").Foreground=Ink(warning?"#6D24BF":"#1F514B");
        }
    }
}
