using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Loupe
{
    public sealed class Line
    {
        public string Text;
        public Int32Rect Bounds;
        public double Confidence;
    }

    public static class Engine
    {
        public const int MaxCrop = 8000000;

        public static Int32Rect Box(Point a, Point b, double scale, int w, int h)
        {
            var r = new Rect(a,b);
            int x = (int)Math.Floor(Math.Max(0, Math.Min(w, r.Left / scale)));
            int y = (int)Math.Floor(Math.Max(0, Math.Min(h, r.Top / scale)));
            int right = (int)Math.Ceiling(Math.Max(0, Math.Min(w, r.Right / scale)));
            int bottom = (int)Math.Ceiling(Math.Max(0, Math.Min(h, r.Bottom / scale)));
            return new Int32Rect(x, y, right-x, bottom-y);
        }

        public static BitmapSource Load(string file)
        {
            using (var stream = File.OpenRead(file)) {
                if (stream.Length > 32 * 1024 * 1024) throw new InvalidDataException();
                var opts = BitmapCreateOptions.IgnoreColorProfile | BitmapCreateOptions.DelayCreation;
                var cache = BitmapCacheOption.None;
                int a=stream.ReadByte(), b=stream.ReadByte();
                stream.Position=0;
                BitmapDecoder decoder;
                if (a==137 && b==80) decoder=new PngBitmapDecoder(stream,opts,cache);
                else if (a==255 && b==216) decoder=new JpegBitmapDecoder(stream,opts,cache);
                else if (a==66 && b==77) decoder=new BmpBitmapDecoder(stream,opts,cache);
                else throw new InvalidDataException();
                BitmapFrame f=decoder.Frames[0];
                int w=f.PixelWidth, h=f.PixelHeight;
                if (w<1 || h<1 || w>12000 || h>12000 || (long)w*h>16000000)
                    throw new InvalidDataException();
                var src=new FormatConvertedBitmap(f,PixelFormats.Pbgra32,null,0);
                byte[] data=new byte[w*h*4];
                src.CopyPixels(data,w*4,0);
                // Composite transparent screenshots on white. Strip all original metadata.
                for (int i=0;i<data.Length;i+=4) {
                    int white=255-data[i+3];
                    for(int j=0;j<3;j++) data[i+j]=(byte)Math.Min(255,data[i+j]+white);
                    data[i+3]=255;
                }
                var clean=BitmapSource.Create(w,h,96,96,PixelFormats.Bgra32,null,data,w*4);
                clean.Freeze();
                return clean;
            }
        }

        static BitmapSource Enhance(BitmapSource crop)
        {
            var grey=new FormatConvertedBitmap(crop,PixelFormats.Gray8,null,0);
            int w=crop.PixelWidth,h=crop.PixelHeight;
            byte[] pixels=new byte[w*h];
            grey.CopyPixels(pixels,w,0);
            int lo=255,hi=0;
            foreach(byte p in pixels) { lo=Math.Min(lo,p); hi=Math.Max(hi,p); }
            if(hi-lo>2 && hi-lo<160) {
                for(int i=0;i<pixels.Length;i++) pixels[i]=(byte)((pixels[i]-lo)*255/(hi-lo));
                return BitmapSource.Create(w,h,96,96,PixelFormats.Gray8,null,pixels,w);
            }
            return crop;
        }

        public static string Choices(char c)
        {
            foreach(string family in new[]{"0Oo","1Il","5Ss","8B","2Z","6G","9g"})
                if(family.IndexOf(c)>=0) return family;
            return "";
        }

        public static bool FileIsLocal(string path)
        {
            try {
                if(string.IsNullOrEmpty(path) || path.Length<4 || path[1]!=':' || path[2]!='\\'
                    || path.IndexOf(':',2)>=0 || path!=Path.GetFullPath(path)) return false;
                var drive=new DriveInfo(path.Substring(0,3));
                if(drive.DriveType!=DriveType.Fixed && drive.DriveType!=DriveType.Removable) return false;
                string current=drive.Name;
                foreach(string part in path.Substring(3).Split('\\')) {
                    current=Path.Combine(current,part);
                    if((File.GetAttributes(current) & FileAttributes.ReparsePoint)!=0) return false;
                }
                return File.Exists(path);
            } catch { return false; }
        }

        public static bool Local(string path)
        {
            return FileIsLocal(path) && string.Equals(Path.GetFileName(path),"tesseract.exe",StringComparison.OrdinalIgnoreCase);
        }

        public static string Validate(string exe,string lang)
        {
            if(!Local(exe)) return "noEngine";
            if(lang!="eng" && lang!="chi_sim" && lang!="chi_sim+eng") return "noData";
            foreach(var model in lang.Split('+'))
                if(!FileIsLocal(Path.Combine(Path.GetDirectoryName(exe),"tessdata",model+".traineddata")))
                    return model=="eng" ? "noEnglish" : "noChinese";
            return "";
        }

        static string Drain(StreamReader reader,int limit)
        {
            var output=new StringBuilder();
            var buffer=new char[4096];
            int n;
            while((n=reader.Read(buffer,0,buffer.Length))>0) {
                if(output.Length+n>limit) throw new InvalidDataException();
                output.Append(buffer,0,n);
            }
            return output.ToString();
        }

        static string Invoke(string path,string args,byte[] bytes,CancellationToken cancel)
        {
            cancel.ThrowIfCancellationRequested();
            if(!Local(path)) throw new InvalidOperationException();
            string dir=Path.GetDirectoryName(path);
            var setup=new ProcessStartInfo(path,args) {
                UseShellExecute=false, CreateNoWindow=true, WorkingDirectory=dir,
                RedirectStandardInput=true, RedirectStandardOutput=true, RedirectStandardError=true,
                StandardOutputEncoding=Encoding.UTF8, StandardErrorEncoding=Encoding.UTF8
            };
            setup.EnvironmentVariables["TESSDATA_PREFIX"]=Path.Combine(dir,"tessdata");
            setup.EnvironmentVariables["OMP_THREAD_LIMIT"]="2";
            setup.EnvironmentVariables["PATH"]=dir+";"+Environment.SystemDirectory;
            using(var p=Process.Start(setup)) {
                try {
                    var output=Task.Run(()=>Drain(p.StandardOutput,2000000));
                    var error=Task.Run(()=>Drain(p.StandardError,64000));
                    var input=Task.Run(()=>{
                        using(var stream=p.StandardInput.BaseStream) {
                            if(bytes!=null) stream.Write(bytes,0,bytes.Length);
                        }
                    });
                    var time=Stopwatch.StartNew();
                    while(!p.WaitForExit(50)) {
                        cancel.ThrowIfCancellationRequested();
                        if(time.ElapsedMilliseconds>30000 || output.IsFaulted || error.IsFaulted)
                            throw new TimeoutException();
                    }
                    if(!Task.WaitAll(new Task[]{output,error,input},3000) || p.ExitCode!=0)
                        throw new InvalidOperationException();
                    return output.Result;
                } finally {
                    if(!p.HasExited) { p.Kill(); p.WaitForExit(2000); }
                }
            }
        }

        public static string Run(string exe,BitmapSource bitmap,string lang,bool tsv,
                                 CancellationToken cancel=default(CancellationToken))
        {
            if(Validate(exe,lang)!="" || (long)bitmap.PixelWidth*bitmap.PixelHeight>MaxCrop)
                throw new InvalidOperationException();
            string version=Invoke(exe,"--version",null,cancel);
            if(!version.StartsWith("tesseract v5.",StringComparison.OrdinalIgnoreCase)
                && !version.StartsWith("tesseract 5.",StringComparison.OrdinalIgnoreCase))
                throw new NotSupportedException();
            using(var stream=new MemoryStream()) {
                var png=new PngBitmapEncoder();
                png.Frames.Add(BitmapFrame.Create(bitmap));
                png.Save(stream);
                return Invoke(exe,"stdin stdout -l "+lang+" --psm 6"+(tsv?" -c tessedit_create_tsv=1":""),
                              stream.ToArray(),cancel);
            }
        }

        static bool Han(char c) { return c>=0x3400 && c<=0x9fff; }

        public static List<Line> Parse(string tsv,Int32Rect area)
        {
            var rows=new List<Line>();
            string last=null;
            Line row=null;
            foreach(var record in tsv.Split('\n')) {
                string[] v=record.TrimEnd('\r').Split('\t');
                if(v.Length!=12 || v[0]!="5" || v[11].Length==0) continue;
                int x,y,w,h; double conf;
                if(!int.TryParse(v[6],out x) || !int.TryParse(v[7],out y)
                    || !int.TryParse(v[8],out w) || !int.TryParse(v[9],out h)
                    || x<0 || y<0 || w<=0 || h<=0 || x>area.Width-w || y>area.Height-h
                    || !double.TryParse(v[10],NumberStyles.Float,CultureInfo.InvariantCulture,out conf)
                    || !(conf>=0 && conf<=100)) continue;
                string id=string.Join(":",v,1,4);
                string word=v[11];
                x+=area.X; y+=area.Y;
                if(last!=id) {
                    row=new Line{Text=word, Bounds=new Int32Rect(x,y,w,h), Confidence=conf};
                    rows.Add(row); last=id;
                } else {
                    Int32Rect b=row.Bounds;
                    // Avoid artificial spaces between adjacent Chinese glyphs.
                    bool close=Han(row.Text[row.Text.Length-1]) && Han(word[0]) && x-b.X-b.Width<h*0.48;
                    row.Text+=(close?"":" ")+word;
                    int l=Math.Min(x,b.X),t=Math.Min(y,b.Y);
                    row.Bounds=new Int32Rect(l,t,Math.Max(b.X+b.Width,x+w)-l,Math.Max(b.Y+b.Height,y+h)-t);
                    row.Confidence=Math.Min(conf,row.Confidence);
                }
                if(rows.Count>300 || row.Text.Length>4096) throw new InvalidDataException();
            }
            return rows;
        }

        public static List<Line> Read(string exe,BitmapSource bitmap,Int32Rect area,string lang,
                                      CancellationToken cancel=default(CancellationToken))
        {
            if(area.Width<8 || area.Height<8 || (long)area.Width*area.Height>MaxCrop)
                throw new InvalidDataException();
            var crop=new CroppedBitmap(bitmap,area);
            return Parse(Run(exe,Enhance(crop),lang,true,cancel),area);
        }
    }
}
