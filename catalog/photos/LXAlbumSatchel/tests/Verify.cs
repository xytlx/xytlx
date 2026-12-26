using System;
using System.IO;
using System.Text;
using System.IO.Compression;
using System.Linq;
using System.Diagnostics;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using System.Windows.Media.Imaging;
using System.Threading;
using System.Globalization;
using D = System.Drawing;
using LXAlbumSatchel;

class Verify
{
    static string proof;
    static void Check(bool good, string label)
    {
        if (!good) throw new Exception(label);
    }

    static T Part<T>(Editor ed,string key) where T:class { return (T)ed.Root.FindName(key); }
    static void Click(Editor ed,string key)
    {
        var button=Part<Button>(ed,key);
        Check(button.IsEnabled && button.Visibility==Visibility.Visible,"unavailable "+key);
        button.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        var clock=Stopwatch.StartNew();
        do {
            Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(delegate{}));
            if(clock.Elapsed.TotalSeconds>120) throw new Exception("timeout");
            if(ed.Busy) Thread.Sleep(6);
        } while(ed.Busy);
    }
    static void Render(Editor ed,string name,int w,int h)
    {
        var view=ed.Root;
        view.Width=w; view.Height=h;
        view.Measure(new Size(w,h)); view.Arrange(new Rect(0,0,w,h)); view.UpdateLayout();
        var shot=new RenderTargetBitmap(w,h,96,96,System.Windows.Media.PixelFormats.Pbgra32);
        shot.Render(view);
        if (name=="busy")
        {
            var sample=new byte[4];
            var origin=Part<ListBox>(ed,"Film").TranslatePoint(new Point(8,10),view);
            shot.CopyPixels(new Int32Rect((int)origin.X,(int)origin.Y,1,1),sample,4,0);
            Check(sample[1]<105,"film background lost contrast while importing");
        }
        foreach(string key in new[]{"Add","En","Zh","Export","AlbumTitle","Budget"})
        {
            var part=Part<FrameworkElement>(ed,key);
            Point p=part.TranslatePoint(new Point(0,0),view);
            Check(part.ActualWidth>1 && p.X>=-1 && p.X+part.ActualWidth<=w+1 && p.Y>=-1 && p.Y+part.ActualHeight<=h+1,key+" clipped");
        }
        if(proof!="-")
        {
            var enc=new PngBitmapEncoder();
            enc.Frames.Add(BitmapFrame.Create(shot));
            using(var s=File.Create(Path.Combine(proof,name+".png"))) enc.Save(s);
        }
    }

    static void CheckSource(string path,int n)
    {
        byte[] data=File.ReadAllBytes(path);
        bool png=path.EndsWith(".png");
        int t=png?41:12;
        Check(BitConverter.ToUInt16(data,t+18)==n%8+1,"source orientation");
        int gps=t+BitConverter.ToInt32(data,t+30);
        Check(BitConverter.ToUInt16(data,gps)==4,"GPS field count");
        int[] degrees={12,34,56,78,9,10};
        for (int i=0;i<4;i++)
        {
            int p=gps+2+i*12;
            Check(BitConverter.ToUInt16(data,p)==i+1,"GPS field order");
            if (i%2==0) Check(data[p+8]==(i==0?'N':'E'),"hemisphere");
            else
            {
                int q=t+BitConverter.ToInt32(data,p+8);
                for(int k=0;k<3;k++)
                    Check(BitConverter.ToInt32(data,q+8*k)==degrees[(i/2)*3+k] &&
                        BitConverter.ToInt32(data,q+8*k+4)==1,"source coordinate");
            }
        }
        if (png)
        {
            using(var stream=new MemoryStream(data))
            {
                var d=new PngBitmapDecoder(stream,BitmapCreateOptions.None,BitmapCacheOption.OnLoad);
                Check(d.Frames.Count==1,"source PNG");
            }
        }
    }

    static void VerifyZip(string file,string title)
    {
        using(var zip=ZipFile.OpenRead(file))
        {
            Check(zip.Entries.Count==202,"inventory");
            string index, inventory;
            using(var sr=new StreamReader(zip.GetEntry("index.html").Open())) index=sr.ReadToEnd();
            using(var sr=new StreamReader(zip.GetEntry("sizes.txt").Open())) inventory=sr.ReadToEnd();
            Check(!index.Contains("<b>") && index.Contains("&lt;b&gt;") && index.Contains(title),"escape");
            Check(!index.Contains("Evening.") && !index.Contains("file:") && !index.Contains("http"),"local viewer");
            Check(inventory.Contains(zip.Entries.Sum(e=>e.Length).ToString("D12")+"  Total"),"unpacked total");
            D.Color[] colors={D.Color.DarkSlateGray,D.Color.BurlyWood,D.Color.SlateBlue,D.Color.LightSeaGreen};
            for(int i=0;i<100;i++)
            foreach(string dir in new[]{"photos","thumbs"})
            {
                string key=dir+"/"+(i+1).ToString("0000")+".jpg";
                var entry=zip.GetEntry(key);
                Check(entry!=null && index.Contains(key) && inventory.Contains(entry.Length+"  "+key),"links "+key);
                using(var s=new MemoryStream())
                {
                    using(var stream=entry.Open()) stream.CopyTo(s);
                    string raw=Encoding.ASCII.GetString(s.ToArray());
                    Check(!raw.Contains("Exif") && !raw.Contains("LOCATION") && !raw.Contains("xmp"),"privacy");
                    s.Position=0;
                    using(var img=new D.Bitmap(s))
                    {
                        Check(img.Width>img.Height && !img.PropertyIdList.Contains(274),"rotation");
                        Check(Math.Max(img.Width,img.Height)==(dir=="thumbs"?320:i==99?1920:864),"resize");
                        for(int j=0;j<4;j++)
                        {
                            var c=img.GetPixel(j==0||j==3?3:img.Width-4,j<2?3:img.Height-4);
                            var expected=colors[j];
                            Check(Math.Abs(c.R-expected.R)+Math.Abs(c.G-expected.G)+Math.Abs(c.B-expected.B)<110,"corner "+key+" "+j);
                        }
                    }
                }
            }
        }
    }

    [STAThread]
    static int Main(string[] args)
    {
        try {
            Thread.CurrentThread.CurrentCulture=Thread.CurrentThread.CurrentUICulture=new CultureInfo("zh-CN");
            SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext());
            proof=args[1];
            string dir=args[0], pref=Path.Combine(dir,"pref"), source=Path.Combine(dir,"输入 files");
            string[] paths=Enumerable.Range(0,100).Select(n=>Fixtures.Make(source,n)).ToArray();
            for (int i=0;i<paths.Length;i++) CheckSource(paths[i],i);
            var ed=new Editor(pref);
            Check(!ed.Chinese && !File.Exists(pref),"English first");
            Render(ed,"en",1160,750);
            Render(ed,"small-en",700,445);
            string bad=Path.Combine(dir,"bad.jpg");
            File.WriteAllText(bad,"broken");
            ed.Pick=()=>new[]{bad};
            Click(ed,"Add");
            Check(!Part<Button>(ed,"Export").IsEnabled,"invalid recovery");
            ed.Pick=()=>paths;
            var add=Part<Button>(ed,"Add");
            add.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            Check(ed.Busy,"import progress");
            Render(ed,"busy",700,445);
            Click(ed,"Add");
            Check(Part<ListBox>(ed,"Film").Items.Count==0,"cancel");
            var originals=paths.Select(f=>File.ReadAllBytes(f)).ToArray();
            Click(ed,"Add");
            Check(paths.Select((f,i)=>File.ReadAllBytes(f).SequenceEqual(originals[i])).All(ok=>ok),"originals");
            Directory.Delete(source,true);
            var list=Part<ListBox>(ed,"Film");
            Check(list.Items.Count==100,"100 imported");
            Click(ed,"Remove"); Check(list.Items.Count==99,"remove");
            Click(ed,"Undo"); Check(list.Items.Count==100,"undo");
            list.SelectedIndex=0;
            var before=list.SelectedItem;
            Click(ed,"Later"); Check(list.SelectedIndex==1 && list.SelectedItem==before,"reorder");
            Click(ed,"Earlier");
            var title=Part<TextBox>(ed,"AlbumTitle");
            title.Text="Quiet Waters · 水岸";
            list.SelectedIndex=99;
            Part<TextBox>(ed,"Caption").Text="Dusk <b> & dawn";
            list.SelectedIndex=0;
            Part<TextBox>(ed,"Caption").Text="A sail at sunset";
            Part<TextBox>(ed,"Budget").Text="5";
            Click(ed,"Zh");
            Check(Part<TextBox>(ed,"Caption").Text=="A sail at sunset" && Part<TextBox>(ed,"Budget").Text=="5","retained input");
            Check(ed.Chinese && new Editor(pref).Chinese && title.Text.Contains("水岸") && list.SelectedIndex==0,"zh state");
            Render(ed,"small-zh",700,445);
            list.SelectedIndex=1;
            Part<TextBox>(ed,"Budget").Text="5";
            Render(ed,"zh-normal",1160,750);
            Part<TextBox>(ed,"Budget").Text="2";
            Render(ed,"zh",1160,750);
            Click(ed,"En");
            Part<TextBox>(ed,"Budget").Text="5";
            Check(!new Editor(pref).Chinese,"English stored");
            string zip=Path.Combine(dir,"exhibit.zip");
            ed.Save=()=>null;
            Click(ed,"Export");
            Check(!File.Exists(zip),"cancel destination");
            ed.Save=()=>zip;
            Part<TextBox>(ed,"Budget").Text="junk";
            Check(!Part<Button>(ed,"Export").IsEnabled,"invalid budget");
            Part<TextBox>(ed,"Budget").Text="1";
            Check(!Part<Button>(ed,"Export").IsEnabled,"over budget");
            list.SelectedIndex=0;
            title.Text="Quiet Waters";
            Part<TextBox>(ed,"Budget").Text="5";
            Render(ed,"small-editor",700,445);
            ed.Save=()=>Path.Combine(dir,"nonexistent","missing.zip");
            Click(ed,"Export");
            Check(!File.Exists(zip) && Part<TextBlock>(ed,"Status").Text.Contains("Could not write"),"unwritable destination");
            ed.Save=()=>zip;
            File.WriteAllText(zip,"keep");
            Click(ed,"Export");
            Check(File.ReadAllText(zip)=="keep","no overwrite");
            File.Delete(zip);
            Click(ed,"Export");
            Render(ed,"small-saved",700,445);
            Render(ed,"action",1160,750);
            VerifyZip(zip,title.Text);
            if(proof!="-") File.Copy(zip,Path.Combine(proof,"example-album.zip"));
            File.WriteAllText(pref,"fr");
            var invalid=new Editor(pref);
            Check(!invalid.Chinese,"invalid preference");
            invalid.Pick=()=>new[]{Fixtures.Make(source,6)};
            Click(invalid,"Add");
            string single=Path.Combine(dir,"single.zip");
            invalid.Save=()=>single;
            Click(invalid,"Export");
            using(var z=ZipFile.OpenRead(single))
            using(var sr=new StreamReader(z.GetEntry("index.html").Open()))
                Check(sr.ReadToEnd().Contains("1 photograph"),"singular count");
            var blocked=new Editor(dir);
            Click(blocked,"Zh"); Check(blocked.Chinese,"blocked storage");
            Click(blocked,"En"); Check(!blocked.Chinese,"session fallback");
            Console.WriteLine("PASS x64, 100 generated photos, EXIF/GPS, eight orientations x two formats, 200 JPEG derivatives, paths, budget, recovery, bilingual offscreen GUI");
            return 0;
        }
        catch(Exception ex) { Console.Error.WriteLine(ex); return 1; }
    }
}
