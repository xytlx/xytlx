using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Kalmia {
    public sealed class Photo {
        public string Key, Path, Offset="";
        public DateTime? When;
        public int Rotation=1, Width, Height;
        public long Bytes, Modified;
    }
    public sealed class Photos {
        public string Root;
        public int Dated;
        public List<Photo> Items=new List<Photo>();
        public List<string> Bad=new List<string>();

        // No shell links, cloud placeholders, UNC roots or mapped network drives.
        public static void Local(string path) {
            if(string.IsNullOrEmpty(path) || path.Length<3 || path[1]!=':' || path[2]!='\\' ||
                path.IndexOf(':',2)>=0 || new DriveInfo(path.Substring(0,3)).DriveType==DriveType.Network)
                throw new IOException();
            for(var p=path;p!=null;p=System.IO.Path.GetDirectoryName(p)) {
                if((File.GetAttributes(p) & (FileAttributes.ReparsePoint|FileAttributes.Offline))!=0)throw new IOException();
            }
        }
        public static Photos Scan(string folder,CancellationToken token,Action<int> progress) {
            var result=new Photos{Root=Path.GetFullPath(folder)};
            Local(result.Root);
            var prefix=result.Root.TrimEnd('\\')+"\\";
            var dirs=new Stack<string>();dirs.Push(result.Root);
            int n=0;
            while(dirs.Count>0){
                token.ThrowIfCancellationRequested();
                var current=dirs.Pop();
                string[] files;
                try {Local(current); files=Directory.GetFileSystemEntries(current);}
                catch(Exception){if(current==result.Root)throw;result.Bad.Add(current.Substring(prefix.Length));continue;}
                foreach(var path in files){
                    token.ThrowIfCancellationRequested();
                    string key=path.Substring(prefix.Length);
                    try {
                        var attr=File.GetAttributes(path);
                        if((attr&(FileAttributes.ReparsePoint|FileAttributes.Offline))!=0){result.Bad.Add(key);continue;}
                        if((attr&FileAttributes.Directory)!=0){dirs.Push(path);continue;}
                        string ext=Path.GetExtension(path).ToLowerInvariant();
                        if(ext!=".jpg" && ext!=".jpeg" && ext!=".png")continue;
                        result.Items.Add(Read(path,key));
                    } catch(Exception){result.Bad.Add(key);}
                    if(progress!=null && ++n%20==0)progress(n);
                }
            }
            token.ThrowIfCancellationRequested();
            result.Items.Sort((a,b)=>{
                int d=a.When.HasValue==b.When.HasValue?Nullable.Compare(a.When,b.When):a.When.HasValue?-1:1;
                return d!=0?d:string.CompareOrdinal(a.Key,b.Key);
            });
            result.Dated=result.Items.Count(p=>p.When.HasValue);
            return result;
        }
        static string Query(BitmapMetadata m,string path){
            try {return Convert.ToString(m.GetQuery(path),CultureInfo.InvariantCulture).Trim('\0',' ');}
            catch(Exception){return "";}
        }
        static Photo Read(string path,string key){
            var info=new FileInfo(path);
            var p=new Photo{Key=key,Path=path,Bytes=info.Length,Modified=info.LastWriteTimeUtc.Ticks};
            using(var input=File.OpenRead(path)){
                int a=input.ReadByte(),b=input.ReadByte();input.Position=0;
                if(!((a==255 && b==216)||(a==137 && b==80)))throw new InvalidDataException();
                var decoder=BitmapDecoder.Create(input,BitmapCreateOptions.IgnoreColorProfile,BitmapCacheOption.OnDemand);
                if(!(decoder is JpegBitmapDecoder) && !(decoder is PngBitmapDecoder))throw new InvalidDataException();
                var frame=decoder.Frames[0];
                p.Width=frame.PixelWidth;p.Height=frame.PixelHeight;
                if((long)p.Width*p.Height>100000000 || p.Width<1 || p.Height<1)throw new InvalidDataException();
                BitmapMetadata m=null;
                try {m=frame.Metadata as BitmapMetadata;}catch(Exception){}
                if(m!=null){
                    string root=decoder is JpegBitmapDecoder?"/app1/ifd":"/eXIf/ifd";
                    int angle;
                    if(int.TryParse(Query(m,root+"/{ushort=274}"),out angle) && angle>=1 && angle<=8)p.Rotation=angle;
                    DateTime date;
                    if(DateTime.TryParseExact(Query(m,root+"/exif/{ushort=36867}"),"yyyy:MM:dd HH:mm:ss",CultureInfo.InvariantCulture,DateTimeStyles.None,out date)){
                        p.When=date;
                        string zone=Query(m,root+"/exif/{ushort=36881}");
                        if(System.Text.RegularExpressions.Regex.IsMatch(zone,@"^[+-](?:(?:0[0-9]|1[0-3]):[0-5][0-9]|14:00)$"))p.Offset=zone;
                    }
                }
            }
            return p;
        }
        public static BitmapSource Load(Photo p,int size){
            Local(p.Path);
            var info=new FileInfo(p.Path);
            if(info.Length!=p.Bytes || info.LastWriteTimeUtc.Ticks!=p.Modified)throw new IOException();
            var img=new BitmapImage();
            using(var s=File.OpenRead(p.Path)){
                img.BeginInit();img.StreamSource=s;img.CacheOption=BitmapCacheOption.OnLoad;
                img.CreateOptions=BitmapCreateOptions.IgnoreColorProfile;
                if(p.Width>=p.Height)img.DecodePixelWidth=Math.Min(p.Width,size);
                else img.DecodePixelHeight=Math.Min(p.Height,size);
                img.EndInit();img.Freeze();
            }
            int r=p.Rotation;
            if(r==1)return img;
            var t=new TransformGroup();
            if(r==2 || r==4 || r==5 || r==7)t.Children.Add(new ScaleTransform(-1,1));
            t.Children.Add(new RotateTransform(r==3||r==4?180:r==6||r==7?90:r==5||r==8?270:0));
            var b=new TransformedBitmap(img,t);b.Freeze();return b;
        }
    }
    public static class Preferences {
        public static bool Chinese(string path){try{return File.ReadAllText(path)=="zh-CN";}catch(Exception){return false;}}
        public static bool Store(string path,bool zh){
            try{Directory.CreateDirectory(Path.GetDirectoryName(path));File.WriteAllText(path,zh?"zh-CN":"en");return true;}
            catch(Exception){return false;}
        }
    }
}
