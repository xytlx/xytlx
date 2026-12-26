using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Globalization;
using System.Diagnostics;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Controls;
using System.Windows.Threading;
using System.Windows.Automation;
using System.Collections.Generic;
using D = System.Drawing;
using LXFrameCensus;

class Checks
{
    static void Expect(bool ok, string reason)
    {
        if (!ok) throw new Exception(reason);
    }

    static void Log(string line) { File.AppendAllText("result.txt", line + Environment.NewLine); }

    [STAThread]
    static int Main()
    {
        try
        {
            foreach (var key in new[]{"LOCALAPPDATA","APPDATA","TEMP","TMP","USERPROFILE"})
                Environment.SetEnvironmentVariable(key, Directory.CreateDirectory("scratch/" + key).FullName);
            Thread.CurrentThread.CurrentUICulture = new CultureInfo("zh-CN");
            Thread.CurrentThread.CurrentCulture = new CultureInfo("de-DE");
            Expect(Environment.Is64BitProcess, "x64 process");
            Series();
            Edges();
            var app = new Application { ShutdownMode=ShutdownMode.OnExplicitShutdown };
            // This harness pumps a Dispatcher without entering Application.Run.
            SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext());
            app.DispatcherUnhandledException+=delegate(object sender,DispatcherUnhandledExceptionEventArgs e) { Log(e.Exception.ToString()); };
            Gui();
            app.Shutdown();
            using (var process = Process.Start(new ProcessStartInfo(Path.GetFullPath("LXFrameCensus.exe")) {UseShellExecute=false}))
            {
                try
                {
                    for (int i=0; i<200 && process.MainWindowHandle==IntPtr.Zero; i++) { Thread.Sleep(50); process.Refresh(); }
                    Expect(process.MainWindowTitle.Contains("LXFrameCensus"), "standalone EXE window");
                    process.CloseMainWindow();
                    Expect(process.WaitForExit(5000) && process.ExitCode==0, "standalone EXE exit");
                }
                finally { if (!process.HasExited) process.Kill(); }
            }
            Log("PASS private desktop launch and exit");
            return 0;
        }
        catch (Exception e) { Log(e.ToString()); return 1; }
    }

    // Original vector landscapes generated only in the test directory.
    static string Still(string name, int t, int w=192, int h=108)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(name));
        using (var image = new D.Bitmap(w,h))
        using (var g = D.Graphics.FromImage(image))
        {
            g.SmoothingMode = D.Drawing2D.SmoothingMode.AntiAlias;
            g.ScaleTransform(w/192f,h/108f);
            using (var sky = new D.Drawing2D.LinearGradientBrush(new D.Rectangle(0,0,192,108),
                D.Color.FromArgb(63,68,145), D.Color.FromArgb(255,165,110), 90f))
                g.FillRectangle(sky,0,0,192,108);
            g.FillEllipse(D.Brushes.PeachPuff,39+t*7,34-t,29,29);
            for (int j=0;j<3;j++)
            {
                var points = new List<D.Point>();
                points.Add(new D.Point(0,108));
                for (int i=0; i<=24; i++) {
                    double x=i*0.43+t*0.05*(j+1)+j;
                    points.Add(new D.Point(i*8,(int)(60+16*j+11*Math.Sin(x)+5*Math.Cos(x*2.6))));
                }
                points.Add(new D.Point(192,108));
                using (var b = new D.SolidBrush(D.Color.FromArgb(107-j*44,69-j*20,115-j*30))) g.FillPolygon(b,points.ToArray());
            }
            image.Save(name, name.EndsWith(".png",StringComparison.OrdinalIgnoreCase) ?
                D.Imaging.ImageFormat.Png : D.Imaging.ImageFormat.Jpeg);
        }
        return Path.GetFullPath(name);
    }

    static void Series()
    {
        var answers = new Dictionary<string,long[]>();
        for (int i=0;i<30;i++)
        {
            var prefix = "scene" + (i/3).ToString("00") + "_v0" + (i%3+1);
            int start=100*i, step=1+i%4;
            var holes = new[]{1+i%3,5,6};
            answers.Add(prefix,holes.Select(k=>(long)(start+k*step)).ToArray());
            for (int k=0;k<10;k++)
            {
                if (holes.Contains(k)) continue;
                Still("batch/"+prefix+"."+(start+k*step).ToString("D"+(1+k%6))+
                    new[]{".png",".JPG",".jpeg"}[k%3],k, k==7?144:192);
            }
            Still("batch/"+prefix+"."+(start+4*step).ToString("D7")+".png",4);
        }
        var paths=Directory.GetFiles("batch");
        var originals=paths.ToDictionary(p=>p,p=>File.ReadAllBytes(p));
        var group=Scan.Read(paths.Reverse());
        Expect(group.Shots.Count==30,"30 independent shots");
        foreach (var shot in group.Shots)
        {
            var want=answers[shot.Name];
            int i=(int)shot.Min/100;
            long step=1+i%4;
            var r=Report.Build(shot,null,null,step,25);
            var missing=r.Issues.Where(x=>x.Kind=="gap").SelectMany(x=>
                Enumerable.Range(0,(int)((x.End-x.Start)/step+1)).Select(k=>x.Start+k*step)).ToArray();
            Expect(missing.SequenceEqual(want) && r.Missing==3,shot.Name+" exact gaps");
            Expect(r.Expected==10 && Math.Abs(r.Seconds-0.4)<0.000001, "step-aware duration");
            Expect(r.Issues.Single(x=>x.Kind=="duplicate").Start==shot.Min+4*step,"duplicate number");
            Expect(r.Issues.Single(x=>x.Kind=="size").Start==shot.Min+7*step,"mismatch");
            Expect(Report.Build(shot,null,shot.Max+step,step,24).Missing==4,"only known upper edge");
        }
        Expect(originals.All(x=>x.Value.SequenceEqual(File.ReadAllBytes(x.Key))),"source bytes unchanged");
        Log("PASS 30 mixed sequences / 240 files, stride 1-4, versions, uneven padding, exact gaps, duplicates, dimensions, duration, unchanged bytes");
    }

    static void Edges()
    {
        var files=new[]{Still("edge/a_003_v2.png",1),Still("edge/a_007_v2.jpg",2,128),
            Still("edge/a_003_v3.jpeg",3),Still("edge/004.png",4),Still("edge/未命名.png",5),
            Still("edge/logo_v002.png",6),Still("edge/=TASK_2.png",7),Still("edge/=TASK_6.png",8)};
        File.WriteAllText("edge/a_005_v2.png","not an image");
        var b=Scan.Read(Directory.GetFiles("edge").Concat(files));
        Expect(b.Shots.Count==4 && b.Skipped.Count==2,"versions, digits only, ignored and repeated paths");
        var a=b.Shots.Single(x=>x.Name.Contains("v2"));
        var r=Report.Build(a,1,9,2,23.976);
        Expect(r.Missing==2 && r.Issues.Count(x=>x.Kind=="unreadable")==1,"bad image distinct from gap");
        Expect(r.Issues.Any(x=>x.Kind=="mixed") && !r.Issues.Any(x=>x.Kind=="size"),"no arbitrary tie winner");
        Expect(Report.Build(a,4,8,2,24).Issues.Any(x=>x.Kind=="outside"),"outside");
        Expect(Report.Build(a,3,8,3,24).Issues.Any(x=>x.Kind=="offstep"),"off-step");
        var lone=b.Shots.First(x=>x.Min==4);
        Expect(Report.Build(lone,null,null,1,24).Missing==0,"unknown ends");
        Expect(Report.Build(lone,0,null,2,24).Missing==2,"explicit low end");
        Expect(Report.Build(lone,0,999999999,1,24).Missing==999999999,"sparse large range");
        foreach(var bad in new Action[]{()=>Report.Build(a,9,2,1,24),()=>Report.Build(a,null,null,0,24),
            ()=>Report.Build(a,null,null,1,double.NaN),()=>Report.Build(a,-1,null,1,24)})
        {
            bool rejected=false;
            try {bad();} catch(ArgumentException){rejected=true;}
            Expect(rejected,"invalid parameters");
        }
        var injection=Report.Build(b.Shots.Single(x=>x.Name=="=TASK"),null,null,2,24);
        Report.Save("jobs.tsv",new[]{r,injection},false);
        var lines=File.ReadAllLines("jobs.tsv");
        Expect(lines[0].Contains("Shot") && lines.Any(x=>x.StartsWith("'=TASK\t4\t4\t2\t")), "safe export");
        Expect(!lines.Any(x=>x.Contains(Environment.CurrentDirectory)),"no source path in report");
        bool refused=false;
        try { Report.Save("jobs.tsv",new[]{r},true); } catch(IOException){refused=true;}
        Expect(refused && File.ReadAllLines("jobs.tsv").SequenceEqual(lines), "no overwrite");
        Log("PASS bounds, singletons, suffix versions, sparse ranges, ties, invalid, unreadable, formula-safe TSV and overwrite protection");
    }
    static void Pump()
    {
        Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(()=>{}));
    }

    static void Click(Studio s,string id)
    {
        var b=s.Actions[id];
        Expect(b.IsEnabled && b.IsVisible && !String.IsNullOrWhiteSpace(AutomationProperties.GetName(b)),id+" enabled and accessible");
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Pump();
    }

    static void Await(Studio studio)
    {
        for (int i=0;i<600 && studio.Busy;i++) { Pump(); Thread.Sleep(10); }
        Pump();
        Expect(!studio.Busy,"scan completed");
    }

    static void Capture(Studio s,string file,double scale)
    {
        s.UpdateLayout();
        Pump();
        var bmp = new RenderTargetBitmap((int)(s.ActualWidth*scale),(int)(s.ActualHeight*scale),96*scale,96*scale,PixelFormats.Pbgra32);
        bmp.Render(s);
        var png=new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(bmp));
        using (var outFile=File.Create(file+".png")) png.Save(outFile);
        foreach(var b in s.Actions.Values.Where(b=>b.IsVisible))
        {
            var p=b.TranslatePoint(new Point(),s);
            Expect(p.X>=-1 && p.X+b.ActualWidth<=s.ActualWidth+1,"button width "+b.Content);
            var label=b.Content as string;
            if (label!=null)
            {
                var text=new TextBlock { FontFamily=b.FontFamily, FontSize=b.FontSize, FontWeight=b.FontWeight, Text=label };
                text.Measure(new Size(500,500));
                Expect(text.DesiredSize.Width<=b.ActualWidth+1, "truncated "+label);
            }
        }
    }

    static IEnumerable<T> Elements<T>(DependencyObject root) where T : DependencyObject
    {
        for(int i=0;i<VisualTreeHelper.GetChildrenCount(root);i++)
        {
            var child=VisualTreeHelper.GetChild(root,i);
            if(child is T) yield return (T)child;
            foreach(var value in Elements<T>(child)) yield return value;
        }
    }

    static void Gui()
    {
        for (int j=0;j<5;j++)
        {
            string prefix=new[]{"Aurora_v03","Breakwater_v02","Cove_v01","Dunes_v04","EastPier_v01"}[j];
            for (int k=0;k<16;k++)
            {
                if ((j==0 && (k==2 || k==6 || k==7)) || (j==2 && k==4)) continue;
                Still("stills/"+prefix+"."+(1001+k).ToString()+(j==2?".jpeg":".png"),k, j==0 && k==5 ? 144:192);
            }
        }
        Still("stills/Aurora_v03.1004.jpg",3);
        var prefs=Path.GetFullPath("scratch/language");
        var s=new Studio(prefs);
        var window=new Window { Content=s, Width=1200, Height=800, WindowStyle=WindowStyle.None, ResizeMode=ResizeMode.NoResize, ShowInTaskbar=false };
        window.Show();
        Pump();
        Expect(!s.Chinese && !File.Exists(prefs),"first run English and no automatic save");
        Capture(s,"en",1);
        s.PickFiles=()=>new[]{Path.GetFullPath("edge/未命名.png")};
        Click(s,"files");
        Await(s);
        Expect(s.Status.Text.Contains("number"),"empty recovery: "+s.Status.Text);
        s.PickFolder=()=>Path.GetFullPath("stills");
        Click(s,"folder");
        Await(s);
        Expect(s.Shots.Items.Count==5 && s.Active.Missing==3,"multi-shot import");
        Capture(s,"action",1);
        Expect(Elements<TextBlock>(s).Any(t=>t.Text.Contains("1 duplicate number ") && t.Text.Contains("1 size mismatch")),"English issue counts");
        Expect(Elements<Image>(s).Count(x=>x.Source is BitmapImage)==5,"five real previews and two empty slots");
        Expect(s.Fields[0].Focus() && s.Fields[0].MoveFocus(new TraversalRequest(FocusNavigationDirection.Next))
            && s.Fields[1].IsKeyboardFocused,"keyboard field navigation");
        var lastGap=Elements<Button>(s).First(x=>AutomationProperties.GetName(x).Contains("1007–1008"));
        lastGap.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Pump();
        Expect(s.Position>0,"jump to gap");
        Click(s,"prev");
        Click(s,"next");
        Expect(s.Position>0,"filmstrip advances");
        s.Fields[0].Text="0999";
        var pos=s.Position;
        Click(s,"zh");
        Expect(s.Chinese && s.Fields[0].Text=="0999" && s.Position==pos && !s.Actions["export"].IsEnabled,"preserve draft");
        Expect(new Studio(prefs).Chinese,"remember Chinese");
        Click(s,"apply");
        Expect(s.Active.Missing==5,"apply first");
        s.Shots.SelectedIndex=2;
        Pump();
        Expect(s.Active.Missing==1,"selected second faulty shot");
        Capture(s,"zh",1);
        Click(s,"en");
        Expect(!new Studio(prefs).Chinese && s.Shots.SelectedIndex==2,"English saved, selection retained");
        window.Width=720; window.Height=500; Pump();
        s.Shots.SelectedIndex=0;
        Pump();
        Expect(s.Fields[0].Text=="0999","saved per shot");
        s.Fields[2].Text="0";
        Click(s,"apply");
        Expect(!s.Actions["export"].IsEnabled && s.Status.Text.Contains("step"),"invalid draft blocked");
        Click(s,"reset");
        Expect(s.Active.Missing==3,"reset");
        s.Fields[1].Text="1017";
        s.Fields[3].Text="23.976";
        Click(s,"apply");
        Expect(s.Active.Missing==4,"explicit last");
        s.PickOutput=()=>Path.GetFullPath("jobs.tsv");
        Click(s,"export");
        Expect(s.Status.Text.Contains("different"),"recover from name collision");
        s.PickOutput=()=>Path.GetFullPath("english.tsv");
        Click(s,"export");
        Expect(File.ReadAllText("english.tsv").Contains("Cove_v01"),"all shots exported");
        Capture(s,"compact",2);
        Click(s,"zh");
        s.PickOutput=()=>Path.GetFullPath("chinese.tsv");
        Click(s,"export");
        Expect(File.ReadAllText("chinese.tsv").Contains("镜头") && s.Fields[3].Text=="23.976","localized TSV");
        Capture(s,"compact-zh",2);
        Click(s,"en");
        string longName="远景"+new string('X',105)+"_v06";
        var p1=Still("other/"+longName+"_0001.png",1);
        var p2=Still("other/"+longName+"_0051.jpg",2);
        s.PickFiles=()=>new[]{p1,Path.GetFullPath("stills/Aurora_v03.1001.png")};
        Click(s,"files"); Await(s);
        Expect(s.Shots.Items.Count==5 && s.Status.Text.Contains("one folder"),"failed import retains previous work");
        s.PickFiles=()=>new[]{p1,p2};
        Click(s,"files"); Await(s);
        Expect(s.Shots.Items.Count==1 && s.Active.Missing==49 && s.Active.Shot.Name==longName,"compact import, Unicode name");
        s.Fields[2].Text="5"; Click(s,"apply");
        Expect(s.Active.Missing==9 && s.Active.Step==5,"compact apply step");
        Click(s,"zh");
        s.PickOutput=()=>Path.GetFullPath("step.tsv");
        Click(s,"export");
        Expect(File.ReadAllText("step.tsv").Contains(longName+"\t0006\t0046\t5\t重渲"),"stepped repair range");
        s.Fields[0].Text="99999";
        Click(s,"apply");
        Expect(!s.Actions["export"].IsEnabled,"reversed bounds");
        Click(s,"reset");
        s.PickFolder=()=>Path.GetFullPath("batch");
        var startScan=s.Actions["folder"];
        startScan.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Expect(s.Busy,"busy indicator");
        Click(s,"cancel");
        Await(s);
        Expect(s.Active.Shot.Name==longName && s.Status.Text.Contains("取消"),"cancel keeps results");
        File.WriteAllText(prefs,"fr");
        Expect(!new Studio(prefs).Chinese,"invalid preference");
        var transient=new Studio(Path.GetFullPath("scratch"));
        window.Content=transient; Pump();
        Click(transient,"zh");
        Expect(transient.Chinese && !new Studio(Path.GetFullPath("scratch")).Chinese,"no storage");
        window.Close();
        Log("PASS real WPF controls, keyboard navigation, compact stepped export, cancellation, 1200x800 and 720x500 at 2x, English and Chinese, storage, draft retention, paging, recovery, two exports");
    }
}
