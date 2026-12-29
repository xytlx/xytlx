using System;
using System.Drawing;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Web.Script.Serialization;

namespace LX {
    public static class Geometry {
        // Half-open pixel edges. Expand fractional edges so a mask never rounds inward.
        public static Rectangle Pixels(double x,double y,double u,double v,double scale,int left,int top) {
            return Rectangle.FromLTRB(left+(int)Math.Floor(Math.Min(x,u)*scale),
                top+(int)Math.Floor(Math.Min(y,v)*scale),
                left+(int)Math.Ceiling(Math.Max(x,u)*scale),
                top+(int)Math.Ceiling(Math.Max(y,v)*scale));
        }
    }

    public sealed class Words {
        readonly Dictionary<string,Dictionary<string,string>> text;
        readonly string path;
        public bool Chinese { get; private set; }
        public Words(string file) {
            path=file;
            Chinese=Read(path);
            text=new JavaScriptSerializer().Deserialize<Dictionary<string,Dictionary<string,string>>>(Resource("Strings.json"));
        }
        public string this[string key] { get { return text[Chinese?"zh-CN":"en"][key]; } }
        public static string Resource(string name) {
            using(var reader=new StreamReader(typeof(Words).Assembly.GetManifestResourceStream(name)))
                return reader.ReadToEnd();
        }
        public bool Toggle() { Chinese=!Chinese; return Write(path,Chinese); }
        public static bool Read(string file) {
            try { return new FileInfo(file).Length<32 && File.ReadAllText(file)=="zh-CN"; }
            catch(Exception) { return false; }
        }
        public static bool Write(string file,bool chinese) {
            try {
                Directory.CreateDirectory(Path.GetDirectoryName(file));
                File.WriteAllText(file,chinese?"zh-CN":"en"); return true;
            } catch(Exception) { return false; }
        }
    }

    public sealed class Frame {
        public readonly byte[] Pixels;
        public int Ms;
        public Frame(byte[] pixels,int duration) { Pixels=pixels; Ms=duration; }
        public byte[] Covered(int width,Rectangle[] masks) {
            byte[] copy=(byte[])Pixels.Clone();
            foreach(var r in masks)
                for(int y=r.Top;y<r.Bottom;y++)Array.Clear(copy,4*(y*width+r.Left),r.Width*4);
            return copy;
        }
    }

    public enum Mode { Ready, Countdown, Recording, Paused, Done }

    public sealed class Clip {
        public readonly List<Frame> Frames=new List<Frame>();
        public readonly int Width,Height,Limit,Rate;
        public Mode State {get;private set;}
        public bool Live {get {return State==Mode.Countdown || State==Mode.Recording || State==Mode.Paused;}}
        public bool Full {get {return Frames.Count==Limit;}}
        long start,last=-1,next;
        public long Remaining(long now) {return Math.Max(0,start-now);}
        public static int Capacity(int w,int h) {
            long area=(long)w*h;
            if(w<16 || h<16 || w>8192 || h>8192 || area>2073600) return 0;
            return (int)Math.Min(600,384L*1024*1024/(4*area));
        }
        public Clip(int w,int h,int fps) {
            Limit=Capacity(w,h);
            if(Limit==0 || fps<1 || fps>25)throw new ArgumentOutOfRangeException();
            Width=w; Height=h; Rate=fps;
        }
        public void Start(long now) {
            if(State!=Mode.Ready)throw new InvalidOperationException();
            next=start=now+3000;
            State=Mode.Countdown;
        }
        void FinishFrame(long now) {
            if(last<0)return;
            Frames[Frames.Count-1].Ms=(int)Math.Min(300000,Math.Max(20,now-last));
            last=-1;
        }
        public void Tick(long now,Func<byte[]> read) {
            if(State==Mode.Countdown && now>=start)State=Mode.Recording;
            if(State!=Mode.Recording || now<next)return;
            byte[] pixels=read();
            if(pixels.Length!=Width*Height*4)throw new InvalidDataException();
            FinishFrame(now);
            Frames.Add(new Frame(pixels,1000/Rate));
            last=now;
            // Stay on the original time grid. Late ticks skip missed slots without a burst.
            long slot=(now-start)*Rate/1000+1;
            next=Math.Max(now+20,start+(slot*1000+Rate-1)/Rate);
            if(Full)State=Mode.Done;
        }
        public void Pause(long now) {
            if(State!=Mode.Recording)return;
            FinishFrame(now); State=Mode.Paused;
        }
        public void Resume(long now) {
            if(State!=Mode.Paused)return;
            next=start=now; State=Mode.Recording;
        }
        public void Stop(long now) { if(Live){FinishFrame(now); State=Mode.Done;} }
        public void Clear() {
            foreach(var f in Frames)Array.Clear(f.Pixels,0,f.Pixels.Length);
            Frames.Clear(); State=Mode.Done;
        }
        public int[] Delays(int lo,int hi,double speed) {
            var delays=new int[hi-lo+1];
            double total=0; int assigned=0;
            for(int i=lo;i<=hi;i++) {
                total+=Math.Max(2,Frames[i].Ms/(speed*10));
                delays[i-lo]=(int)Math.Round(total)-assigned;
                assigned+=delays[i-lo];
            }
            return delays;
        }
    }
}
