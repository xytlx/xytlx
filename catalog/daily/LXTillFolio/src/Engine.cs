using System;
using System.IO;
using System.Diagnostics;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Text.RegularExpressions;

namespace Till
{
    public static class Engine
    {
        public static bool Local(string path) {
            if(String.IsNullOrEmpty(path) || !Regex.IsMatch(path,@"^[A-Za-z]:\\") ||
               path.IndexOf(':',2)>=0 || Path.GetFullPath(path)!=path) return false;
            var type=new DriveInfo(path.Substring(0,3)).DriveType;
            return type==DriveType.Fixed || type==DriveType.Removable || type==DriveType.Ram;
        }
        public static bool Allowed(string exe) {
            return Local(exe) && String.Equals(Path.GetFileName(exe),"tesseract.exe",StringComparison.OrdinalIgnoreCase)
                && File.Exists(exe) && (File.GetAttributes(exe)&FileAttributes.ReparsePoint)==0;
        }
        public static BitmapSource Load(string path) {
            if(!Local(path)) throw new InvalidDataException();
            using(var input=File.OpenRead(path)) {
                if(input.Length<12 || input.Length>20*1024*1024) throw new InvalidDataException();
                var ext=Path.GetExtension(path).ToLowerInvariant();
                int first=input.ReadByte(); input.Position=0;
                const BitmapCreateOptions opts=BitmapCreateOptions.IgnoreColorProfile;
                BitmapDecoder decoder;
                if(first==137 && ext==".png") decoder=new PngBitmapDecoder(input,opts,BitmapCacheOption.None);
                else if(first==255 && (ext==".jpg" || ext==".jpeg")) decoder=new JpegBitmapDecoder(input,opts,BitmapCacheOption.None);
                else throw new InvalidDataException();
                var frame=decoder.Frames[0];
                int w=frame.PixelWidth,h=frame.PixelHeight;
                if(w<=0 || h<=0 || w>16000 || h>16000 || (long)w*h>20000000) throw new InvalidDataException();
                // Detach pixels and omit EXIF, paths, embedded profiles and image metadata.
                var converted=new FormatConvertedBitmap(frame,PixelFormats.Bgra32,null,0);
                byte[] pixels=new byte[4*w*h];
                converted.CopyPixels(pixels,4*w,0);
                var image=BitmapSource.Create(w,h,96,96,PixelFormats.Bgra32,null,pixels,4*w);
                image.Freeze();
                return image;
            }
        }
        static string Drain(StreamReader stream,int limit) {
            char[] buffer=new char[4096];
            var value=new StringBuilder();
            int n;
            while((n=stream.Read(buffer,0,buffer.Length))>0) {
                if(value.Length+n>limit) throw new InvalidDataException();
                value.Append(buffer,0,n);
            }
            return value.ToString();
        }
        static string Call(string exe,string args,byte[] input) {
            var info=new ProcessStartInfo(exe,args){
                WorkingDirectory=Path.GetDirectoryName(exe),UseShellExecute=false,CreateNoWindow=true,
                RedirectStandardInput=true, RedirectStandardOutput=true, RedirectStandardError=true,
                StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8
            };
            info.EnvironmentVariables["OMP_THREAD_LIMIT"]="2";
            info.EnvironmentVariables["TESSDATA_PREFIX"]=Path.Combine(info.WorkingDirectory,"tessdata");
            using(var p=Process.Start(info)) {
                var output=Task.Run(()=>Drain(p.StandardOutput,1024*1024));
                var errors=Task.Run(()=>Drain(p.StandardError,65536));
                var send=Task.Run(()=>{
                    using(var sink=p.StandardInput.BaseStream) {
                        if(input!=null) sink.Write(input,0,input.Length);
                    }
                });
                try {
                    if(!p.WaitForExit(input==null?5000:45000)) throw new TimeoutException();
                    if(!Task.WaitAll(new Task[]{output,errors,send},3000)) throw new TimeoutException();
                    if(p.ExitCode!=0) throw new InvalidDataException();
                    if(input==null) return output.Result+errors.Result;
                    if(errors.Result.IndexOf("Failed loading language",StringComparison.OrdinalIgnoreCase)>=0)
                        throw new InvalidDataException();
                    return output.Result;
                } finally {
                    if(!p.HasExited) p.Kill();
                }
            }
        }
        // Called only after the user approves this exact program for the current picture.
        public static Ledger Recognize(BitmapSource image,string exe) {
            if(image==null || !Allowed(exe)) throw new InvalidDataException();
            string data=Path.Combine(Path.GetDirectoryName(exe),"tessdata");
            bool en=File.Exists(Path.Combine(data,"eng.traineddata"));
            bool zh=File.Exists(Path.Combine(data,"chi_sim.traineddata"));
            if(!zh && !en) throw new FileNotFoundException();
            if(!Regex.IsMatch(Call(exe,"--version",null),@"^tesseract v?5\.",RegexOptions.IgnoreCase))
                throw new InvalidDataException();
            string lang=zh?(en?"chi_sim+eng":"chi_sim"):"eng";
            using(var ms=new MemoryStream()) {
                var enc=new PngBitmapEncoder();
                enc.Frames.Add(BitmapFrame.Create(image));
                enc.Save(ms);
                string tsv=Call(exe,"stdin stdout -l "+lang+" --psm 6 -c tessedit_create_tsv=1",ms.ToArray());
                var book=Ledger.Parse(tsv);
                if(book.Rows.Count==0) throw new InvalidDataException();
                foreach(var row in book.Rows)
                    if(row.Box.Bottom>image.PixelHeight || row.Box.Right>image.PixelWidth) throw new InvalidDataException();
                return book;
            }
        }
    }
}
