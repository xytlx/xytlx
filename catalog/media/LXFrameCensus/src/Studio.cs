using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyFileVersion("0.1.1.0")]
[assembly: AssemblyProduct("LXFrameCensus")]
[assembly: AssemblyTitle("LXFrameCensus")]
[assembly: AssemblyCopyright("Copyright (c) 2026 xytlx")]

namespace LXFrameCensus
{
    static class Program
    {
        [STAThread]
        public static void Main()
        {
            var app=new Application();
            var prefs=Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA")??"", "LXFrameCensus","language.txt");
            var area=SystemParameters.WorkArea;
            var studio=new Studio(Path.IsPathRooted(prefs) ? prefs : "");
            var window=new Window {
                Title="LXFrameCensus", Icon=Art.Icon(), Background=Art.Ink("#131A21"),
                MinWidth=630,MinHeight=389,Width=Math.Min(area.Width,1216),Height=Math.Min(area.Height,840),
                WindowStartupLocation=WindowStartupLocation.CenterScreen, Content=studio
            };
            window.Closed+=delegate {studio.Cancel();};
            app.Run(window);
        }
    }

    sealed class Edit
    {
        public Report Report;
        public string[] Draft={"","","1","24"};
        public string[] Saved={"","","1","24"};
        public bool Dirty {get {return !Saved.SequenceEqual(Draft);}}
        public long Position;
        public int Page;
        public double Scroll;
    }
}
namespace LXFrameCensus
{
    public sealed partial class Studio : UserControl
    {

        public readonly Dictionary<string,Button> Actions=new Dictionary<string,Button>();
        public readonly TextBox[] Fields=new TextBox[4];
        public TextBlock Status;
        public ListBox Shots;
        public Func<string[]> PickFiles;
        public Func<string> PickFolder, PickOutput;
        public bool Chinese { get; private set; }
        public bool Busy { get {return pending!=null;} }
        public Report Active { get {return Current.Report;} }
        public long Position {get {return Current.Position;}}

        readonly string prefs;
        readonly List<Edit> entries=new List<Edit>();
        List<string> skipped=new List<string>();
        int selected;
        Edit Current { get {return entries[selected];} }
        bool LoadedBatch {get {return entries.Count>0;}}
        CancellationTokenSource pending;
        bool compact, rebuilding, unsavedLanguage;
        string message="", savedName="";
        ScrollViewer detail;
        Grid main;
        StackPanel strip, ledger;
        TextBlock pageLabel;
        Button back,forward;
        static readonly Brush Paper=Art.Ink("#F1F5FA"), Muted=Art.Ink("#B4C3CF"), Mint=Art.Ink("#74E7C9"),
            Coral=Art.Ink("#CAA4F7"), Amber=Art.Ink("#C8D9FA"), Base=Art.Ink("#131A21"), PanelInk=Art.Ink("#19222B"),
            Hair=Art.Ink("#33414D"), Night=Art.Ink("#0B1117");
        static readonly CultureInfo Inv=CultureInfo.InvariantCulture;
        static readonly FontFamily Mono=new FontFamily("Consolas, Microsoft YaHei UI");

        string L(string en,string zh) {return Chinese ? zh : en;}
        static Thickness Gap(double left=0,double top=0,double right=0,double bottom=0)
        {return new Thickness(left,top,right,bottom);}

        static TextBlock Text(string label,double size=14,Brush color=null,bool bold=false)
        {
            return new TextBlock {Text=label, FontSize=size, Foreground=color??Paper, FontWeight=bold ? FontWeights.SemiBold:FontWeights.Normal,
                VerticalAlignment=VerticalAlignment.Center, TextTrimming=TextTrimming.CharacterEllipsis};
        }

        static TextBlock Wrap(string label,double size=14,Brush color=null)
        {
            var t=Text(label,size,color);
            t.TextWrapping=TextWrapping.Wrap;
            t.TextTrimming=TextTrimming.None;
            return t;
        }

        static StackPanel Row() {return new StackPanel {Orientation=Orientation.Horizontal};}
        static void Pin(DockPanel parent,UIElement child,Dock side)
        {
            DockPanel.SetDock(child,side);
            parent.Children.Add(child);
        }

        static Border PanelBox(UIElement element,Brush bg,Thickness padding,Thickness line)
        {return new Border { Child=element, Background=bg, Padding=padding, BorderBrush=Hair, BorderThickness=line };}

        static Button Make(string label,Action click,bool primary=false)
        {
            var b=new Button { Content=label,VerticalAlignment=VerticalAlignment.Center,HorizontalContentAlignment=HorizontalAlignment.Center};
            AutomationProperties.SetName(b,label);
            b.Click+=delegate {click();};
            if(primary)
            {
                b.Background=Mint;
                b.Foreground=Night;
                b.BorderBrush=Mint;
            }
            return b;
        }

        Button Act(string id,string label,Action click,bool primary=false)
        {
            var b=Make(label,click,primary);
            Actions[id]=b;
            AutomationProperties.SetAutomationId(b,id);
            if (compact) b.Padding=new Thickness(9,6,9,6);
            return b;
        }

        public Studio(string preferences)
        {
            prefs=preferences;
            try {Chinese=File.ReadAllText(prefs)=="zh-CN";} catch(Exception){Chinese=false;}
            using(var style=Art.Resource("Style.xaml")) Resources=(ResourceDictionary)XamlReader.Load(style);
            Background=Base;
            Foreground=Paper;
            FontFamily=new FontFamily("Segoe UI, Microsoft YaHei UI");
            FontSize=14;
            TextOptions.SetTextFormattingMode(this,TextFormattingMode.Display);
            UseLayoutRounding=true;
            AllowDrop=true;
            PreviewDragOver+=delegate(object sender,DragEventArgs e) {
                e.Effects=!Busy && e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Copy:DragDropEffects.None;
                e.Handled=true;
            };
            Drop+=delegate(object sender,DragEventArgs e) {
                if (Busy || !e.Data.GetDataPresent(DataFormats.FileDrop)) return;
                var paths=(string[])e.Data.GetData(DataFormats.FileDrop);
                if(paths!=null && paths.Length>0) Begin(paths);
            };
            PickFiles=FilesDialog;
            PickFolder=FolderDialog;
            PickOutput=SaveDialog;
            SizeChanged+=delegate {
                bool narrow=ActualWidth<970 || ActualHeight<650;
                if (narrow!=compact) {compact=narrow; Refresh();}
            };
            Refresh();
        }

        string[] FilesDialog()
        {
            var d=new OpenFileDialog { Multiselect=true, CheckFileExists=true, RestoreDirectory=true,
                Title=L("Choose frames from one folder","从一个文件夹选择帧"),
                Filter=L("PNG and JPEG images","PNG 和 JPEG 图像")+"|*.png;*.jpg;*.jpeg" };
            return d.ShowDialog(Window.GetWindow(this))==true ? d.FileNames:null;
        }

        string FolderDialog()
        {
            using(var d=new System.Windows.Forms.FolderBrowserDialog {
                Description=L("Choose one folder of numbered frames. Subfolders are skipped.","选择一个包含编号帧的文件夹，不扫描子文件夹。"),
                ShowNewFolderButton=false })
                return d.ShowDialog()==System.Windows.Forms.DialogResult.OK ? d.SelectedPath:null;
        }

        string SaveDialog()
        {
            var d=new SaveFileDialog { DefaultExt=".tsv", Filter=L("Tab-separated text","制表符分隔文本")+"|*.tsv",
                FileName="rerender-"+DateTime.Now.ToString("yyyyMMdd-HHmmss",Inv)+".tsv",
                Title=L("Save all shots to a new TSV file","将所有镜头保存至新 TSV 文件"),
                RestoreDirectory=true,OverwritePrompt=false };
            return d.ShowDialog(Window.GetWindow(this))==true ? d.FileName:null;
        }

        void Choose(bool folder)
        {
            try
            {
                if(folder)
                {
                    string p=PickFolder();
                    if(!String.IsNullOrEmpty(p)) Begin(new[]{p});
                }
                else
                {
                    var files=PickFiles();
                    if(files!=null && files.Length>0) Begin(files);
                }
            }
            catch(Exception) {Notify("read");}
        }

        public void Cancel() {if(pending!=null) pending.Cancel();}

        async void Begin(string[] paths)
        {
            if(Busy) return;
            pending=new CancellationTokenSource();
            var token=pending.Token;
            Notify("");
            try
            {
                var batch=await Task.Run(()=> {
                    if(paths.Length==1 && Directory.Exists(paths[0]))
                        return Scan.Read(Directory.EnumerateFiles(paths[0]),token);
                    if(paths.Any(Directory.Exists)) throw new ArgumentException();
                    return Scan.Read(paths,token);
                },token);
                var fresh=await Task.Run(()=>batch.Shots.Select(shot=>{
                    token.ThrowIfCancellationRequested();
                    return new Edit { Report=Report.Build(shot,null,null,1,24) };
                }).ToList(),token);
                if (token.IsCancellationRequested) message="cancel";
                else if(fresh.Count==0) message="empty";
                else
                {
                    entries.Clear();
                    entries.AddRange(fresh);
                    skipped=batch.Skipped;
                    selected=0;
                    detail=null;
                    message="";
                }
            }
            catch(OperationCanceledException) {message="cancel";}
            catch(ArgumentException) {message="folder";}
            catch(Exception) {message="read";}
            finally
            {
                pending.Dispose();
                pending=null;
                Refresh();
            }
        }

        void Switch(bool zh)
        {
            Chinese=zh;
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(prefs));
                File.WriteAllText(prefs,zh?"zh-CN":"en");
                unsavedLanguage=false;
            }
            catch(Exception) {unsavedLanguage=true;}
            Refresh();
            Actions[zh?"zh":"en"].Focus();
        }

        void Export()
        {
            try
            {
                string path=PickOutput();
                if(String.IsNullOrEmpty(path)) return;
                Report.Save(path,entries.Select(e=>e.Report),Chinese);
                savedName=Path.GetFileName(path);
                Notify("saved");
            }
            catch(Exception) {Notify("write");}
        }

        void Notify(string key)
        {
            message=key;
            UpdateStatus();
        }

        void UpdateStatus()
        {
            bool dirty=entries.Any(e=>e.Dirty);
            bool repairs=entries.Any(e=>e.Report.Issues.Count>0);
            Actions["folder"].IsEnabled=Actions["files"].IsEnabled=!Busy;
            Actions["cancel"].Visibility=Busy ? Visibility.Visible:Visibility.Collapsed;
            if(LoadedBatch)
            {
                main.IsEnabled=!Busy;
                Actions["export"].IsEnabled=!Busy && !dirty && repairs;
            }
            string note;
            switch(message)
            {
                case "read":note=L("Could not read the selection. Check access and try again.","无法读取所选文件，请检查权限后重试。"); break;
                case "folder":note=L("Select files from just one folder at a time.","请每次只选同一文件夹中的文件。");break;
                case "empty":note=L("No numbered PNG or JPEG files found. Try another folder.","未找到带帧号的 PNG 或 JPEG，请换一个文件夹。");break;
                case "cancel":note=L("Scan cancelled. Previous results kept.","已取消扫描，原有结果已保留。");break;
                case "range":note=L("Use 0–999999999999. First must not exceed last.","帧号范围为 0–999999999999，首帧不能大于尾帧。");break;
                case "timing":note=L("Use a positive whole step and 0.001–1000 fps.","步长须为正整数，帧率须在 0.001 至 1000 之间。");break;
                case "saved":note=L("Saved all tasks to ","已保存全部任务至 ")+savedName;break;
                case "write":note=L("Choose a different .tsv name in a writable folder.","请在可写文件夹中选用新的 .tsv 文件名。");break;
                default:
                    if(!LoadedBatch) note=L("Offline   ·   Read-only   ·   One folder, no subfolders","离线只读检查   ·   每次一个文件夹   ·   不含子文件夹");
                    else if(dirty) note=L("Apply or reset changes to ","请应用或重置更改  ")+entries.First(e=>e.Dirty).Report.Shot.Name;
                    else if(!repairs) note=L("No issues in the checked ranges.","检查区间内未发现问题。");
                    else note=String.Format(L("Missing frames  {0}    ·    Shots checked  {1}    ·    TSV includes review items","共缺 {0} 帧，已检查 {1} 个镜头  ·  TSV 含复核项"),
                        entries.Sum(e=>e.Report.Missing),entries.Count);
                    break;
            }
            if(Busy) note=L("Reading image headers…","正在读取图像尺寸…");
            if(unsavedLanguage) note+=L("  ·  Language applies to this session only.","  ·  语言只在本次有效。");
            Status.Text=note;
            Status.ToolTip=note;
            Status.Foreground=Busy || message=="saved" ? Mint : (message!="" || dirty || unsavedLanguage ? Amber:Muted);
        }
    }
}
