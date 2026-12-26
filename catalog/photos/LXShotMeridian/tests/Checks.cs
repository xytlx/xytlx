using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Globalization;
using System.Threading;
using System.Windows.Automation;
using System.Windows.Input;
using System.Runtime.InteropServices;
using System.Windows.Threading;
using D=System.Drawing;
using LXShotMeridian;

static class Checks
{
    static int count;
    static string root, screens;
    static void Check(bool ok, string what)
    {
        if (!ok) throw new Exception(what);
        count++;
    }
    static string PathFor(string name) { return Path.Combine(root, name); }
    static void Number(Stream s, int n, int length, bool little)
    {
        for (int i=0; i<length; i++) s.WriteByte((byte)(n >> ((little ? i : length-1-i)*8)));
    }
    // A real JPEG, with an independently constructed two-directory EXIF block.
    static string Make(string name, string time, string offset, bool little=true)
    {
        string path = PathFor(name);
        using (var image = new D.Bitmap(360, 210))
        using (var jpeg = new MemoryStream())
        using (var f = File.Create(path))
        {
            // Synthetic scene for testing visual pairing. A and B have different framing.
            using (var g=D.Graphics.FromImage(image)) {
                int x=name.Contains("_B") ? 18 : 0;
                using (var sky=new D.Drawing2D.LinearGradientBrush(new D.Rectangle(0,0,360,135),
                        D.Color.FromArgb(65,75,144),D.Color.FromArgb(255,179,128),90f)) g.FillRectangle(sky,0,0,360,135);
                g.FillEllipse(D.Brushes.PapayaWhip,235-x,64,52,52);
                g.FillPolygon(D.Brushes.SlateBlue,new[]{new D.Point(0,82),new D.Point(117-x,60),new D.Point(265,130),
                    new D.Point(360,70),new D.Point(360,138),new D.Point(0,138)});
                g.FillRectangle(D.Brushes.SteelBlue,0,130,360,80);
                for (int y=138;y<205;y+=7) g.DrawLine(D.Pens.Bisque,240-x+y%23,y,277-x-y%17,y);
                if (name.StartsWith("Pier")) {
                    g.FillRectangle(D.Brushes.MidnightBlue,0,153,176+x,8);
                    for(int j=15;j<175+x;j+=36) g.FillRectangle(D.Brushes.MidnightBlue,j,141,5,40);
                } else g.FillPolygon(D.Brushes.AliceBlue,new[]{new D.Point(98,158),new D.Point(128,62),new D.Point(128,158)});
            }
            image.Save(jpeg, System.Drawing.Imaging.ImageFormat.Jpeg);
            byte[] bytes = jpeg.ToArray();
            f.Write(bytes, 0, 2);
            if (time != null) {
                Action<int> word = n => Number(f,n,2,little);
                Action<int> wide = n => Number(f,n,4,little);
                int data = offset==null ? 44 : 56;
                Number(f,0xffe1,2,false);
                Number(f,8+data+20+(offset==null ? 0 : 7),2,false);
                f.Write(Encoding.ASCII.GetBytes("Exif\0\0"),0,6);
                word(little ? 0x4949 : 0x4d4d); word(42); wide(8);
                word(1); word(0x8769); word(4); wide(1); wide(26); wide(0);
                word(offset==null ? 1 : 2);
                word(0x9003); word(2); wide(20); wide(data);
                if (offset!=null) { word(0x9011); word(2); wide(7); wide(data+20); }
                wide(0);
                f.Write(Encoding.ASCII.GetBytes(time+"\0"),0,20);
                if (offset!=null) f.Write(Encoding.ASCII.GetBytes(offset+"\0"),0,7);
            }
            f.Write(bytes,2,bytes.Length-2);
        }
        File.SetLastWriteTimeUtc(path,new DateTime(2026,1,5,12,0,0,DateTimeKind.Utc));
        using (var decoded = new System.Drawing.Bitmap(path)) Check(decoded.Width==360,"JPEG fixture");
        return path;
    }

    static T Find<T>(Desk d,string name) where T:FrameworkElement {
        T value = (T)d.FindName(name);
        Check(value!=null && value.IsEnabled,"Unavailable "+name);
        return value;
    }
    static void Click(Desk d,string name) {
        var b=Find<Button>(d,name);
        b.BringIntoView(); d.UpdateLayout();
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        if(!d.IsEnabled) {
            Check(((Button)d.FindName(name)).Content.ToString().Contains("Reading") ||
                ((Button)d.FindName(name)).Content.ToString().Contains("读取"),"Progress while reading");
            var wait=System.Diagnostics.Stopwatch.StartNew();
            while(!d.IsEnabled && wait.ElapsedMilliseconds<10000) { Idle(); Thread.Sleep(5); }
            Check(d.IsEnabled,"Import finished");
        }
    }
    static void Render(Desk d, string name, int w=1100, int h=862) {
        d.Measure(new Size(w,h)); d.Arrange(new Rect(0,0,w,h)); d.UpdateLayout(); Idle(); d.UpdateLayout();
        var bmp = new RenderTargetBitmap(w,h,96,96,PixelFormats.Pbgra32);
        bmp.Render(d);
        var view=(ScrollViewer)d.Content;
        Check(view.ScrollableWidth<1,"Horizontal overflow");
        if (name=="action" || name=="zh") {
            var item=Find<Button>(d,"Export");
            var pos=item.TranslatePoint(new Point(item.ActualWidth/2,item.ActualHeight/2),d);
            byte[] pixel=new byte[4];
            bmp.CopyPixels(new Int32Rect((int)pos.X,(int)pos.Y,1,1),pixel,4,0);
            Check(pos.Y+item.ActualHeight/2<h && pixel[2]<200,"Export button visible in capture");
        }
        if (screens==null || name==null) return;
        var enc=new PngBitmapEncoder();
        enc.Frames.Add(BitmapFrame.Create(bmp));
        using(var f=File.Create(Path.Combine(screens,name+".png"))) enc.Save(f);
    }
    [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern IntPtr CreateDesktopW(string id,IntPtr device,IntPtr mode,uint flags,uint access,IntPtr attributes);
    [DllImport("user32.dll",SetLastError=true)]
    static extern bool SetThreadDesktop(IntPtr handle);
    [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr handle);

    static void Idle() {
        Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(delegate{}));
    }
    static void RealWindow(string pref,string a,string b) {
        var window=App.CreateWindow(pref);
        window.Width=698; window.Height=482;
        window.ShowActivated=true;
        window.Show(); Idle();
        try {
            var d=(Desk)window.Content;
            var start=Find<Button>(d,"Example");
            Check(start.Focus() && start.MoveFocus(new TraversalRequest(FocusNavigationDirection.Next)) &&
                Keyboard.FocusedElement==d.FindName("English"),"Keyboard Tab order");
            var scroll=(ScrollViewer)d.Content;
            d.Pick=i=>new[]{i==0 ? a : b};
            d.SaveAs=()=>PathFor("compact.txt");
            Check(window.IsVisible && window.Icon!=null && d.ActualWidth<=720 && d.ActualHeight<=500,"Private compact window");
            foreach(string name in new[]{"LoadA","LoadB","Align","Chinese","Export"}) {
                var button=Find<Button>(d,name);
                button.BringIntoView(); Idle();
                if(name=="Align") {
                    scroll.ScrollToVerticalOffset(285); Idle();
                    Render(d,null,(int)d.ActualWidth,(int)d.ActualHeight);
                }
                if(name=="Export") {
                    scroll.ScrollToEnd(); Idle();
                    Render(d,null,(int)d.ActualWidth,(int)d.ActualHeight);
                }
                var point=button.TranslatePoint(new Point(button.ActualWidth/2,button.ActualHeight/2),d);
                Check(point.Y>=0 && point.Y<d.ActualHeight && point.X>0 && point.X<d.ActualWidth &&
                    d.InputHitTest(point)!=null,"Scroll to "+name);
                Check(AutomationProperties.GetName(button).Length>0 && button.Focusable,"Focusable "+name);
                Click(d,name); Idle();
                if(name=="LoadB") {
                    var zone=Find<ComboBox>(d,"Display");
                    zone.BringIntoView(); Idle();
                    zone.IsDropDownOpen=true; Idle();
                    Check(zone.IsDropDownOpen && zone.Items.Count>50,"Native time zone menu");
                    var first=(ComboBoxItem)zone.ItemContainerGenerator.ContainerFromIndex(0);
                    Check(first!=null && first.ActualHeight>10,"Popup item geometry");
                    zone.IsDropDownOpen=false;
                    zone.SelectedIndex=zone.Items.Cast<string>().ToList().FindIndex(t=>t.Contains("Beijing"));
                    Idle();
                }
            }
            Check(File.ReadAllText(d.SaveAs()).Contains("08:04:00"),"Chinese UI exports chosen target");
            Check(scroll.ScrollableWidth<1 && scroll.ScrollableHeight>0,"Compact layout scrolls vertically");
            Check(window.Title.Contains("照片"),"Window title translation");
            Console.WriteLine("PASS private desktop "+d.ActualWidth+" x "+d.ActualHeight+" DIPs");
        } finally { window.Close(); }
    }
    static void Run() {
        SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext());
        var utc=TimeZoneInfo.Utc;
        var east=TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time");
        var cn=TimeZoneInfo.FindSystemTimeZoneById("China Standard Time");
        var nightA=Make("Pier_A.jpg","2025:05:18 02:04:00","+02:00");
        var nightB=Make("Pier_B.jpg","2025:05:17 19:56:30","-04:00",false);
        var odd=Make("Quarter.jpg","2024:02:29 00:01:02","+05:45",false);
        Check(Clock.Eval(Photo.Read(odd),null,0,utc).Utc.Value==new DateTime(2024,2,28,18,16,2,DateTimeKind.Utc),"Quarter-hour zone on leap day");
        var a=Make("Bridge_A.jpg","2025:05:18 00:04:00","+02:00");
        var b=Make("Bridge_B.jpg","2025:05:17 18:11:30","-04:00",false);
        var b2=Make("Harbor_B.jpg","2025:05:17 18:03:00","-04:00");
        var fold=Make("Fold.jpg","2025:11:02 01:30:00",null);
        var gap=Make("Gap.jpg","2025:03:09 02:30:00",null);
        var raw=Make("时钟.jpg","2025:05:18 06:00:00",null);
        var marked=Make("Marked.jpg","2025:11:02 01:30:00","-04:00");
        var none=Make("None.jpg",null,null);
        var bad=Make("Bad.jpg","2025:02:29 01:00:00","+00:00");
        var off=Make("Invalid.jpg","2025:04:05 01:00:00","+12:85");
        byte[] original=File.ReadAllBytes(a);
        var aa=Clock.Eval(Photo.Read(a),null,0,utc);
        var bb=Clock.Eval(Photo.Read(b),east,0,utc);
        Check(aa.Day==-1 && aa.Target.Value.ToString("HH:mm")=="22:04","Midnight, east");
        Check(bb.Utc.Value-aa.Utc.Value==TimeSpan.FromSeconds(450),"Big endian, west");
        Check(Clock.Eval(Photo.Read(a),null,0,cn).Target.Value.Hour==6,"Display conversion");
        Check(!Clock.Eval(Photo.Read(raw),null,0,utc).Utc.HasValue,"Unknown offset");
        Check(Clock.Eval(Photo.Read(raw),cn,0,utc).Day==-1,"Explicit source");
        Check(Clock.Eval(Photo.Read(gap),east,1,utc).Reason=="gap","Skipped hour");
        Check(Clock.Eval(Photo.Read(fold),east,0,utc).Reason=="fold","Repeated hour");
        Check(Clock.Eval(Photo.Read(fold),east,1,utc).Utc.Value.Hour==5,"First fold");
        Check(Clock.Eval(Photo.Read(fold),east,2,utc).Utc.Value.Hour==6,"Second fold");
        Check(Clock.Eval(Photo.Read(marked),east,2,east).Repeated,"Explicit offset disambiguates");
        Check(!Clock.Eval(Photo.Read(off),cn,0,utc).Utc.HasValue,"Invalid offset");
        Check(!Clock.Eval(Photo.Read(bad),null,0,utc).Utc.HasValue,"Invalid date");
        Check(!Clock.Eval(Photo.Read(none),cn,0,utc).Utc.HasValue,"No EXIF");
        var copy=PathFor("Copy.jpg"); File.Copy(a,copy,true);
        File.SetLastWriteTimeUtc(copy,new DateTime(2025,5,17,22,4,0,DateTimeKind.Utc));
        var cc=Clock.Eval(Photo.Read(copy),null,0,utc);
        Check(aa.Utc==cc.Utc && aa.ModifiedDiff && !cc.ModifiedDiff,"Modification independent");
        var broken=PathFor("Broken.jpg"); File.WriteAllBytes(broken,original.Take(36).ToArray());
        Check(!Clock.Eval(Photo.Read(broken),null,0,utc).Utc.HasValue,"Truncated");
        Console.WriteLine("PASS clock and original JPEG fixtures");
        var marked2=Make("Late.jpg","2025:11:02 01:30:00","-05:00");
        Check(Clock.Eval(Photo.Read(marked2),east,1,east).Utc.Value.Hour==6,"Embedded offset has priority");
        var pointer=PathFor("Pointer.jpg");
        var damaged=(byte[])original.Clone();
        for (int k=16;k<20;k++) damaged[k]=255;
        File.WriteAllBytes(pointer,damaged);
        Check(Photo.Read(pointer).Error=="broken","Impossible directory pointer");
        var pref=PathFor("language.txt");
        Thread.CurrentThread.CurrentUICulture=CultureInfo.GetCultureInfo("zh-CN");
        string output=PathFor("findings.txt");
        var d=new Desk(pref);
        d.Pick=i=>i==0 ? new[]{nightA,raw,a} : new[]{nightB,b2,fold,gap,b};
        d.SaveAs=()=>output;
        Render(d,"en");
        Check(!d.Zh && !File.Exists(pref),"English first");
        Click(d,"LoadA"); Click(d,"LoadB");
        Render(d,null);
        Click(d,"Align");
        Check(d.Shift==TimeSpan.FromSeconds(450),"Pair delta");
        Check(Find<Image>(d,"PhotoA").Source!=null && Find<Image>(d,"PhotoB").Source!=null,"Visual pairing");
        Render(d,"action",1100,862);
        Check(Find<TextBlock>(d,"Difference").Text.Contains("Different dates"),"Dates flagged on timeline");
        Find<ComboBox>(d,"FileB").SelectedIndex=1;
        Click(d,"Chinese");
        Check(d.Zh && new Desk(pref).Zh && d.Shift.HasValue && Find<ComboBox>(d,"FileB").SelectedIndex==1,"State and preference");
        Render(d,"zh",1100,862);
        Click(d,"Export");
        var body=File.ReadAllText(output);
        Check(body.Contains("跨日") && body.Contains("Harbor_B.jpg") && body.Contains("22:10:30") && body.Contains("时钟.jpg") && body.Contains("未知") && !body.Contains(root),"Report context");
        Click(d,"English");
        Check(!new Desk(pref).Zh,"Return to English");
        Click(d,"Export");
        Check(File.ReadAllText(output)==body,"No overwrite");
        d.SaveAs=()=>a; Click(d,"Export");
        Check(File.ReadAllBytes(a).SequenceEqual(original) && File.GetLastWriteTimeUtc(a)==new DateTime(2026,1,5,12,0,0,DateTimeKind.Utc),"Originals untouched");
        d.SaveAs=()=>PathFor("batch.txt");
        Find<ComboBox>(d,"FileB").SelectedIndex=2;
        var zoneB=Find<ComboBox>(d,"SourceB");
        zoneB.SelectedIndex=zoneB.Items.Cast<string>().ToList().FindIndex(t=>t.Contains("New York"));
        Render(d,null);
        Check(!d.Shift.HasValue && !((Button)d.FindName("Align")).IsEnabled,"Unresolved fold blocks alignment");
        Find<ComboBox>(d,"FoldB").SelectedIndex=2;
        Click(d,"Align");
        Click(d,"Chinese");
        Check(Find<ComboBox>(d,"FoldB").SelectedIndex==2 && d.Shift.HasValue,"Fold state on switch");
        Click(d,"Align");
        Find<ComboBox>(d,"FileB").SelectedIndex=3;
        Check(!((Button)d.FindName("Align")).IsEnabled,"Gap blocks alignment");
        Click(d,"English");
        Click(d,"Reset"); Render(d,null,680,452);
        Click(d,"LoadA"); Click(d,"LoadB"); Render(d,null,680,452);
        Click(d,"Align"); Click(d,"Export");
        Check(File.ReadAllText(d.SaveAs()).Contains("Harbor_B.jpg"),"Compact flow");
        Click(d,"Chinese"); Render(d,null,680,452);
        Click(d,"Reset"); Click(d,"Example");
        Click(d,"Align"); Check(d.Shift==TimeSpan.FromSeconds(450),"Example");
        Click(d,"Reset"); Click(d,"English");
        d.Pick=i=>new[]{broken};
        Click(d,"LoadA");
        Check(!((Button)d.FindName("Align")).IsEnabled,"Broken input");
        d.Pick=i=>new[]{nightA};
        Click(d,"LoadA");
        Check(Find<Image>(d,"PhotoA").Source!=null,"Recover with new JPEG");
        File.WriteAllText(pref,"invalid");
        Check(!new Desk(pref).Zh,"Invalid preference");
        string longName=new string('W',115)+"长文件名与标点（测试）.jpg";
        var longPath=PathFor(longName);
        File.Copy(nightA,longPath);
        d.Pick=i=>new[]{longPath};
        Click(d,"LoadA"); Render(d,null,660,433);
        Check(Find<ComboBox>(d,"FileA").ToolTip.ToString().Contains(longName),"Long name retained");
        d.Pick=i=>null;
        Click(d,"LoadA");
        Check(Find<ComboBox>(d,"FileA").SelectedItem.ToString().Contains(longName),"Cancel keeps selection");
        var locked=new Desk(Path.Combine(pref,"child"));
        Click(locked,"Chinese"); Check(locked.Zh,"Storage unavailable");
        RealWindow(PathFor("private.txt"),nightA,nightB);
        Console.WriteLine("PASS WPF, reports and language");
    }
    [STAThread] static int Main(string[] args) {
        root=AppDomain.CurrentDomain.BaseDirectory;
        screens=args.Length==0?null:args[0];
        var desktop=CreateDesktopW("ShotMeridian"+Guid.NewGuid().ToString("N"),IntPtr.Zero,IntPtr.Zero,0,0x1ff,IntPtr.Zero);
        if (desktop==IntPtr.Zero) { Console.Error.WriteLine("Private desktop unavailable"); return 1; }
        Exception failure=null;
        var thread=new Thread(delegate() {
            try {
                if (!SetThreadDesktop(desktop)) throw new Exception("Could not isolate desktop");
                Run();
            } catch(Exception e) { failure=e; }
        });
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        thread.Join();
        CloseDesktop(desktop);
        if (failure!=null) { Console.Error.WriteLine(failure); return 1; }
        Console.WriteLine("PASS ("+count+" checks)");
        return 0;
    }
}
