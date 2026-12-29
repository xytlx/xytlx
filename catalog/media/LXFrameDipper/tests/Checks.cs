using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Threading;
using System.Linq;
using LX;

class Checks {
    static int passed;
    public static void Check(bool ok, string name) {
        if (!ok) throw new Exception(name);
        Console.WriteLine("PASS " + name); passed++;
    }
    public static byte[] Flat(int w,int h,byte v) {
        var data=new byte[w*h*4];
        for(int i=0;i<data.Length;i+=4) {
            data[i]=v; data[i+1]=v; data[i+2]=v; data[i+3]=255;
        }
        return data;
    }
    static void Contract(string dir) {
        foreach(double scale in new[]{1.0,1.25,1.5,2.0}) {
            var r=Geometry.Pixels(120,80,20,12,scale,-1920,-90);
            Check(r==new Rectangle(-1920+(int)(20*scale),-90+(int)(12*scale),(int)(100*scale),(int)(68*scale)),"pixel bounds @"+scale);
        }
        Check(Geometry.Pixels(5.1,1.4,2,3.1,1.5,0,0)==new Rectangle(3,2,5,3),"outward mask edges");
        Check(Clip.Capacity(1920,1080)==48 && Clip.Capacity(96,64)==600 && Clip.Capacity(3000,2000)==0,"bounded capture");
        string pref=Path.Combine(dir,"pref");
        Check(!Words.Read(pref),"first run English");
        File.WriteAllText(pref,"zh");
        Check(!Words.Read(pref),"unknown locale fallback");
        Check(Words.Write(pref,true)&&Words.Read(pref)&&Words.Write(pref,false)&&!Words.Read(pref),"remember both languages");
        Check(!Words.Write(dir,true)&&!Words.Read(dir),"storage failure");
        var clip=new Clip(96,64,10);
        int sampled=0;
        Func<byte[]> capture=()=>Flat(96,64,(byte)(++sampled*50));
        clip.Tick(0,capture);
        Check(sampled==0,"idle guard");
        clip.Start(100);
        clip.Tick(3099,capture);
        Check(sampled==0,"three seconds with no frames");
        clip.Tick(3100,capture); clip.Tick(3140,capture); clip.Tick(3220,capture);
        clip.Pause(3320); clip.Tick(8000,capture);
        Check(sampled==2,"pause blocks pixels");
        clip.Resume(9320); clip.Tick(9320,capture); clip.Tick(9460,capture);
        clip.Stop(9620); clip.Tick(9800,capture);
        Check(sampled==4 && clip.Frames.Select(f=>f.Ms).SequenceEqual(new[]{120,100,140,160}),"exclude pause and close last frame");
        var masks=new[]{new Rectangle(10,10,30,20)};
        string path=Path.Combine(dir,"timing.gif");
        Gif.Save(path,clip,1,3,2,masks,CancellationToken.None,null);
        using(var im=Image.FromFile(path)) {
            Check(im.GetFrameCount(FrameDimension.Time)==3 && im.Width==96 && im.Height==64,"inclusive trim");
            var d=im.GetPropertyItem(0x5100).Value;
            Check(BitConverter.ToInt32(d,0)==5 && BitConverter.ToInt32(d,4)==7 && BitConverter.ToInt32(d,8)==8,"GIF delays at double speed");
            Check(BitConverter.ToUInt16(im.GetPropertyItem(0x5101).Value,0)==0,"loop forever");
            for(int j=0;j<3;j++) {
                im.SelectActiveFrame(FrameDimension.Time,j);
                var bmp=(Bitmap)im;
                Check(bmp.GetPixel(10,10).ToArgb()==Color.Black.ToArgb() && bmp.GetPixel(39,29).ToArgb()==Color.Black.ToArgb() &&
                    bmp.GetPixel(40,29).R==100+50*j,"opaque inside and unchanged outside frame "+j);
            }
        }
        Check(clip.Frames[1].Pixels[(10*96+10)*4]==100,"source intact");
        var original=File.ReadAllBytes(path);
        var token=new CancellationTokenSource();
        try { Gif.Save(path,clip,0,3,1,masks,token.Token,n=>token.Cancel()); throw new Exception("cancel missed"); }
        catch(OperationCanceledException) {}
        Check(original.SequenceEqual(File.ReadAllBytes(path)) && Directory.GetFiles(dir).Length==2,"cancel keeps file and removes stage");
        clip.Clear();
        Check(clip.Frames.Count==0,"discard raw frames");
        var full=new Clip(32,32,10);
        full.Start(0);
        for(int i=0;i<610;i++)full.Tick(3000+i*100,()=>Flat(32,32,255));
        Check(full.Frames.Count==600 && !full.Live,"hard frame stop");
        full.Clear();
        var cadence=new Clip(32,32,15);
        cadence.Start(0);
        for(int t=3000;t<8000;t+=16)cadence.Tick(t,()=>Flat(32,32,20));
        Console.WriteLine("15 fps / 5 s / 16 ms callbacks -> "+cadence.Frames.Count);
        Check(cadence.Frames.Count==75,"sampling stays aligned without cumulative drift");
        cadence.Clear();
    }
    [STAThread]
    public static int Main(string[] args) {
        try {
            string dir=Path.GetFullPath(args[0]);
            Directory.CreateDirectory(dir);
            if(Directory.GetFileSystemEntries(dir).Length>0) throw new Exception("Use an empty test folder.");
            Contract(dir); WindowsFlow.Isolated(dir);
            Console.WriteLine(passed+" checks");
            return 0;
        } catch(Exception e) { Console.Error.WriteLine(e); return 1; }
    }
}
