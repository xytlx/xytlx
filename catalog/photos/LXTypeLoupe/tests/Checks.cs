using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Diagnostics;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Windows.Automation;
using System.Windows.Controls.Primitives;
using D=System.Drawing;
using Loupe;

class Checks {
    static string engine;
    static readonly string[] mixed={"光学检测记录  Atlas  2026","样品编号  K1085  B02","批次  3058  East Lab","检测时间  09:15","采集位置  North  508"};
    static readonly string[] codes={"Archive  21085","K1085   5108   3062","Batch  8005   77","Unit   13805"};
    static readonly string[] light={"浅色标记  A032","标本  1058   Area  B","Station  7021","定位编号  3865"};
    static void Log(string s) { File.AppendAllText("report.txt",s+Environment.NewLine); }
    static void Check(bool yes,string msg) { if(!yes) throw new Exception(msg); }
    static void Sample(string file,string[] lines,bool pale) {
        using(var b=new D.Bitmap(900,lines.Length*80+80))
        using(var g=D.Graphics.FromImage(b))
        using(var font=new D.Font("Microsoft YaHei UI",40,D.FontStyle.Regular,D.GraphicsUnit.Pixel))
        using(var pen=new D.SolidBrush(pale?D.Color.FromArgb(201,209,217):D.Color.FromArgb(22,44,63))) {
            g.Clear(D.Color.White);
            g.TextRenderingHint=D.Text.TextRenderingHint.AntiAliasGridFit;
            for(int i=0;i<lines.Length;i++) g.DrawString(lines[i],font,pen,56,46+i*80);
            b.Save(file,D.Imaging.ImageFormat.Png);
        }
    }
    static string Normal(string s) {
        return System.Text.RegularExpressions.Regex.Replace(s.Trim().Replace("\r","")," +"," ");
    }
    // Minimum single-character edits, applied from right to left using the same WPF control.
    static List<Action<TextBox>> Script(string a,string b) {
        int i=a.Length,j=b.Length;
        var d=new int[i+1,j+1];
        for(int x=0;x<=i;x++) for(int y=0;y<=j;y++)
            d[x,y]=x==0?y:y==0?x:a[x-1]==b[y-1]?d[x-1,y-1]:
                1+Math.Min(d[x-1,y-1],Math.Min(d[x-1,y],d[x,y-1]));
        var actions=new List<Action<TextBox>>();
        while(i+j>0) {
            if(i>0 && j>0 && a[i-1]==b[j-1]) {i--;j--;continue;}
            bool sub=i>0 && j>0 && d[i,j]==d[i-1,j-1]+1;
            bool del=!sub && i>0 && d[i,j]==d[i-1,j]+1;
            int n=del||sub?1:0;
            i-=n; int index=i;
            string s=del?"":b[--j].ToString();
            actions.Add(t=>{t.Select(index,n);t.SelectedText=s;});
        }
        return actions;
    }
    class Trial {
        public string raw,ready,truth;
        public List<Action<TextBox>> a,b;
    }
    static long Replay(List<Trial> trials,TextBox box,bool app) {
        long ticks=0;
        foreach(var t in trials) {
            box.Text=app?t.ready:t.raw;
            var ops=app?t.b:t.a;
            long start=Stopwatch.GetTimestamp();
            foreach(var op in ops) op(box);
            ticks+=Stopwatch.GetTimestamp()-start;
            Check(box.Text==t.truth,"Edit replay didn't reach ground truth");
        }
        return ticks;
    }
    static void Bench() {
        var trials=new List<Trial>();
        foreach(var file in new[]{"mixed.png","codes.png","pale.png"}) {
            var img=Engine.Load(file);
            string lang=file=="codes.png"?"eng":"chi_sim+eng";
            string truth=Normal(string.Join("\n",file=="codes.png"?codes:file=="pale.png"?light:mixed));
            string raw=Normal(Engine.Run(engine,img,lang,false));
            var rows=Engine.Read(engine,img,new Int32Rect(0,0,img.PixelWidth,img.PixelHeight),lang);
            string ready=Normal(string.Join("\n",rows.Select(x=>x.Text)));
            Check(ready.Any(char.IsDigit) && (lang=="eng" || ready.Any(c=>c>=0x4e00 && c<=0x9fff)),"OCR content "+file);
            var t=new Trial {raw=raw,ready=ready,truth=truth,a=Script(raw,truth),b=Script(ready,truth)};
            Log(file+" direct "+t.a.Count+" vs prepared "+t.b.Count+" edits\n"+raw+"\n=>\n"+ready);
            trials.Add(t);
        }
        var edit=new TextBox { AcceptsReturn=true };
        var direct=new List<long>();var prep=new List<long>();
        for(int i=-6;i<31;i++) {
            bool first=i%2==0;
            long x=Replay(trials,edit,first),y=Replay(trials,edit,!first);
            if(i>=0) { direct.Add(first?y:x);prep.Add(first?x:y); }
        }
        direct.Sort();prep.Sort();
        double unit=1000000.0/Stopwatch.Frequency;
        Log(string.Format("WPF edit replay, median of 31 paired rounds in us: direct {0:F2}, prepared {1:F2}",unit*direct[15],unit*prep[15]));
        Check(trials.Sum(t=>t.b.Count)<trials.Sum(t=>t.a.Count) && prep[15]<direct[15],"STOP: no reduction on this setup");
    }
    static void Core() {
        foreach(string p in new[]{@"tesseract.exe",@".\tesseract.exe",@"C:relative\tesseract.exe",@"\\host\share\tesseract.exe",@"C:\bad\other.exe"})
            Check(!Engine.Local(p),"unsafe engine path accepted");
        var r=Engine.Box(new Point(120.6,60),new Point(-20,5),2,50,90);
        Check(r==new Int32Rect(0,2,50,28),"reverse clip");
        string tsv="5\t1\t1\t1\t1\t1\t10\t15\t25\t20\t97.1\tK10\n5\t1\t1\t1\t1\t2\t43\t15\t34\t20\t60.0\tB05\n";
        var row=Engine.Parse(tsv,new Int32Rect(20,50,200,100)).Single();
        Check(row.Text=="K10 B05" && row.Bounds==new Int32Rect(30,65,67,20),"TSV mapping");
        Check(Engine.Parse("junk\n5\t1\t1\t1\t1\t3\t99999999\t2\t22\t22\t92\tBAD",r).Count==0,"out of bounds");
        Check(Engine.Choices('1').Contains("I") && Engine.Choices('O').Contains("0"),"lookalikes");
        File.WriteAllText("bad.png","broken");
        bool rejected=false; try {Engine.Load("bad.png");}catch{rejected=true;}
        Check(rejected,"invalid image");
        var empty=Directory.CreateDirectory("no-models").FullName;
        string stub=Path.Combine(empty,"tesseract.exe");
        File.WriteAllText(stub,"data only");
        Check(Engine.Validate(stub,"eng")=="noEnglish" && Engine.Validate(stub,"chi_sim")=="noChinese","model prompts");
        File.Delete(stub);
        using(var pic=new D.Bitmap(210,75)) {
            pic.Save("check.jpg",D.Imaging.ImageFormat.Jpeg);
            pic.Save("check.bmp",D.Imaging.ImageFormat.Bmp);
            Check(Engine.Load("check.jpg").PixelWidth==210 && Engine.Load("check.bmp").PixelHeight==75,"JPEG and BMP");
        }
        Sample("mixed.png",mixed,false); Sample("codes.png",codes,false);Sample("pale.png",light,true);
        Log("PASS geometry, TSV, path, image, ambiguity");
        if(engine!="") {
            Check(Engine.Validate(engine,"chi_sim+eng")=="","explicit engine");
            Check(Engine.Validate(engine,"xxx")!="","missing language");
            Bench();
        } else Log("SKIP external engine and timing (pass -OcrExe)");
    }
    static void Pump() {
        Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(delegate{}));
    }
    static void Tap(Studio w,string name) {
        var b=w.Get<Button>(name);
        Check(b.IsVisible && b.IsEnabled,"button unavailable "+name);
        b.RaiseEvent(new RoutedEventArgs(ButtonBase.ClickEvent)); Pump();
    }
    static void Inspect(DependencyObject root) {
        for(int i=0;i<VisualTreeHelper.GetChildrenCount(root);i++) {
            var child=VisualTreeHelper.GetChild(root,i);
            var el=child as FrameworkElement;
            if(el==null || !el.IsVisible) continue;
            var button=el as Button;
            if(button!=null) {
                Check(AutomationProperties.GetName(button).Length>0,"unnamed "+el.Name);
                Check(button.ActualWidth>0 && button.ActualHeight>=24,"target size "+el.Name);
            }
            var label=el as TextBlock;
            if(label!=null && label.TextWrapping==TextWrapping.NoWrap && label.TextTrimming==TextTrimming.None
                && label.ActualWidth+1<label.DesiredSize.Width-label.Margin.Left-label.Margin.Right)
                throw new Exception("label clipped "+label.Text);
            Inspect(el);
        }
    }
    static void Shot(Studio w,string file,int width=1110,int height=670,double factor=1) {
        w.Width=width;w.Height=height;Pump();
        var root=(FrameworkElement)w.Content;
        root.UpdateLayout();Pump();
        Inspect(root);
        int x=(int)Math.Ceiling(root.ActualWidth*factor),y=(int)Math.Ceiling(root.ActualHeight*factor);
        var surface=new RenderTargetBitmap(x,y,96*factor,96*factor,PixelFormats.Pbgra32);
        surface.Render(root);
        var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(surface));
        using(var f=File.Create(file+".png")) png.Save(f);
        Log("View "+file+" "+x+" x "+y);
    }
    static void Wait(Studio w) {
        var limit=Stopwatch.StartNew();
        while(w.Busy && limit.ElapsedMilliseconds<65000){Thread.Sleep(12);Pump();}
        Check(!w.Busy,"timed out");
    }
    static void Gui() {
        string saved="";
        var w=new Studio("choice",s=>saved=s,()=>true);
        w.Show(); Pump();
        Check(!w.Chinese && !File.Exists("choice"),"fresh English");
        Check(FileVersionInfo.GetVersionInfo(typeof(Studio).Assembly.Location).ProductVersion=="0.1.0","product version");
        Shot(w,"en");
        w.Open(Path.GetFullPath("bad.png")); Check(w.Message=="badFile","broken image");
        var original=File.ReadAllBytes("mixed.png");
        w.Open(Path.GetFullPath("mixed.png")); Pump();
        var mode=w.Get<ComboBox>("Mode");
        mode.IsDropDownOpen=true;Pump();
        Check(mode.IsDropDownOpen && mode.Items.Count==3,"mode selector");
        mode.SelectedIndex=1; mode.IsDropDownOpen=false;Pump();
        Tap(w,"More"); Check(w.Scale>0,"zoom");
        Tap(w,"Fit");
        w.SelectArea(Engine.Box(new Point(12.5,9),new Point(427.5,219),0.5,900,480));
        Check(w.Get<Button>("Setup").ToolTip.ToString()=="Set up OCR","configuration guide");
        Check(w.SetEngine("tesseract.exe")==false,"reject relative path");
        w.Recognize(); Check(w.Message=="noEngine","missing engine prompt");
        Shot(w,"error",720,500,2);
        Check(w.Get<Button>("Setup").Content is StackPanel,"keep OCR setup label in small view");
        w.Editor(0).Text="校对 010 O"; w.Editor(0).Select(1,2);
        Tap(w,"Chinese"); Check(w.Chinese && w.Editor(0).Text=="校对 010 O" && w.Editor(0).SelectionLength==2,"Chinese state");
        Shot(w,"manual",720,500,2);
        Check(mode.SelectedIndex==1 && (string)((ComboBoxItem)mode.SelectedItem).Content=="英语","OCR language preserved");
        mode.SelectedIndex=0;
        Tap(w,"Copy");Check(saved=="校对 010 O","copy delegate");
        Tap(w,"English");Check(!w.Chinese && w.Editor(0).Text==saved,"English state");
        w.Save(Path.GetFullPath("output.txt"));Check(File.ReadAllText("output.txt")==saved,"export");
        if(engine!="") {
            Check(w.SetEngine(engine),"engine selection");
            w.Recognize();Tap(w,"Read");Wait(w);
            Check(w.Message=="cancelled" && w.Output()==saved,"cancel and preserve text");
            w.Recognize(); Check(w.Busy,"asynchronous OCR");
            Shot(w,"busy",720,500,2);
            Wait(w);Check(w.Message=="done","real OCR "+w.Message);
            Check(w.Editor(0).Text.Contains("Atlas"),"actual mixed output");
            w.Editor(1).Focus(); Pump();
            Tap(w,"NextMark");
            Check(w.Editor(1).SelectionLength==1,"marked selection");
            for(int n=0;n<10 && w.Editor(1).SelectedText!="O";n++) Tap(w,"NextMark");
            Shot(w,"action");
            Shot(w,"small-en",720,500,2);
            if(!w.Editor(1).Text.EndsWith("BO2")) w.Editor(1).Text="样品编号 K1085 BO2";
            w.Editor(1).Select(w.Editor(1).Text.LastIndexOf('O'),1);
            Pump();Tap(w,"Alt0");Check(w.Editor(1).Text.EndsWith("B02"),"context correction");
            Tap(w,"Copy");string proof=saved;
            Check(proof.Contains("B02") && proof.Contains("Atlas"),"corrected copy");
            w.SelectArea(new Int32Rect(28,30,800,190)); w.Recognize();Wait(w);
            Check(w.Message=="done" && !w.Output().Contains("North"),"second crop");
            Tap(w,"Prev");Check(w.Output()==proof && w.Area.X==25,"return to region");
            Tap(w,"Chinese");w.Editor(3).Focus();Pump();
            Shot(w,"zh");Shot(w,"small-zh",720,500,2);
            Tap(w,"Prev");Check(w.Output()=="校对 010 O","manual retained");
            Tap(w,"Next");Check(w.Output()==proof,"stable reselect");
            var rect=new Int32Rect(36,170,773,125);
            w.SelectArea(rect); Tap(w,"AddManual");
            Check(w.Output()=="" && w.Area==rect,"new manual area");
            w.Editor(0).Text="manual A";Tap(w,"Prev");Tap(w,"Prev");
            Check(w.Output()==proof,"manual did not overwrite previous edits");
            w.Get<CheckBox>("AllText").IsChecked=true;
            w.Save(Path.GetFullPath("joined.txt"));
            Check(File.ReadAllText("joined.txt").Contains(proof) && w.Output().Contains("校对 010 O"),"all export");
        } else {
            Tap(w,"Chinese"); Shot(w,"zh"); Shot(w,"small-zh",720,500,2);
            Tap(w,"English");Shot(w,"small-en",720,500,2);Tap(w,"Chinese");
        }
        w.Save(Path.GetFullPath("bad.png")); Check(w.Message=="saveFailed","refuse non-TXT");
        Check(original.SequenceEqual(File.ReadAllBytes("mixed.png")),"original changed");
        w.Close(); Pump();
        var again=new Studio("choice",s=>{});Check(again.Chinese,"persisted");again.Close();
        File.WriteAllText("choice","zz");
        var invalid=new Studio("choice",s=>{});Check(!invalid.Chinese,"fallback");invalid.Close();
        var denied=new Studio(".",s=>{});denied.Show();Pump();Tap(denied,"Chinese");
        Check(denied.Chinese,"inaccessible preferences");denied.Close();
        Log("PASS bilingual private WPF GUI, restart, layout, manual recovery and output");
    }
    [STAThread] static int Main() {
        try {
            engine=File.ReadAllText("engine.txt");
            Thread.CurrentThread.CurrentUICulture=new System.Globalization.CultureInfo("zh-CN");
            new Application { ShutdownMode=ShutdownMode.OnExplicitShutdown };
            Core();
            SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext());
            Gui();
            Log("PASS private desktop");
            return 0;
        } catch(Exception ex) {Log("FAIL "+ex.GetType().Name+" "+ex.Message+"\n"+ex.StackTrace);return 1;}
    }
}
