using System;
using System.IO;
using System.Linq;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Windows.Media.Imaging;

namespace LXAlbumSatchel
{
    // Only metadata needed for display is read. The source buffer dies after import.
    static class Header
    {
        static int U16(byte[] a, int p, bool little = false)
        {
            return little ? a[p] | a[p+1]<<8 : a[p]<<8 | a[p+1];
        }

        static int I32(byte[] a, int p, bool little = false)
        {
            return little ? U16(a,p,true) | U16(a,p+2,true)<<16 : U16(a,p)<<16 | U16(a,p+2);
        }

        static int Orientation(byte[] a, int start, int end)
        {
            if (end-start < 8) return 1;
            bool little = U16(a,start)==0x4949;
            if ((!little && U16(a,start)!=0x4d4d) || U16(a,start+2,little)!=42) return 1;
            int offset = I32(a,start+4,little);
            if (offset<8 || offset>end-start-2) return 1;
            int p = start+offset, count = U16(a,p,little);
            for (p+=2; count>0 && p<=end-12; p+=12, count--)
            {
                if (U16(a,p,little)!=274 || U16(a,p+2,little)!=3 || I32(a,p+4,little)!=1) continue;
                int code = U16(a,p+8,little);
                if (code>=1 && code<=8) return code;
            }
            return 1;
        }

        public static int Read(byte[] a)
        {
            int orientation=1, w=0, h=0;
            if (a.Length<24) throw new InvalidDataException();
            if (a[0]==255 && a[1]==216)
            {
                int p=2;
                while (p<a.Length && a[p]==255)
                {
                    while (p<a.Length && a[p]==255) p++;
                    if (p>=a.Length-2) break;
                    int id=a[p++];
                    if (id==0xda || id==0xd9) break;
                    int length=U16(a,p);
                    if (length<2 || length>a.Length-p) throw new InvalidDataException();
                    if (id==225 && length>=16 && I32(a,p+2)==0x45786966 && U16(a,p+6)==0)
                        orientation=Orientation(a,p+8,p+length);
                    if (id>=192 && id<=195 && length>=8) { h=U16(a,p+3); w=U16(a,p+5); }
                    p+=length;
                }
            }
            else if (a.Take(8).SequenceEqual(new byte[]{137,80,78,71,13,10,26,10}) && I32(a,12)==0x49484452)
            {
                w=I32(a,16); h=I32(a,20);
                for (int p=8;p<=a.Length-12;)
                {
                    int size=I32(a,p), type=I32(a,p+4);
                    if (size<0 || size>a.Length-p-12) throw new InvalidDataException();
                    if (type==0x65584966) orientation=Orientation(a,p+8,p+8+size);
                    if (type==0x6163544c) throw new InvalidDataException(); // Animated PNG
                    p+=12+size;
                }
            }
            if (w<1 || h<1 || w>32000 || h>32000 || (long)w*h>50000000)
                throw new InvalidDataException();
            return orientation;
        }
    }

    public sealed class Photo : System.ComponentModel.INotifyPropertyChanged
    {
        public event System.ComponentModel.PropertyChangedEventHandler PropertyChanged;
        public string Number { get; private set; }
        public void Renumber(int number)
        {
            string value=number.ToString("00");
            if (Number==value) return;
            Number=value;
            if (PropertyChanged!=null) PropertyChanged(this,new System.ComponentModel.PropertyChangedEventArgs("Number"));
        }
        public string Name { get; private set; }
        public string Caption = "";
        public BitmapImage Tile { get; private set; }
        public byte[] Screen, Thumb;
        public int Width, Height;

        static readonly RotateFlipType[] Transform = {
            RotateFlipType.RotateNoneFlipNone, RotateFlipType.RotateNoneFlipX,
            RotateFlipType.Rotate180FlipNone, RotateFlipType.RotateNoneFlipY,
            RotateFlipType.Rotate90FlipX, RotateFlipType.Rotate90FlipNone,
            RotateFlipType.Rotate270FlipX, RotateFlipType.Rotate270FlipNone
        };

        public static BitmapImage Display(byte[] bytes, int width)
        {
            var img=new BitmapImage();
            using (var stream=new MemoryStream(bytes))
            {
                img.BeginInit();
                img.CacheOption=BitmapCacheOption.OnLoad;
                img.StreamSource=stream;
                img.DecodePixelWidth=width;
                img.EndInit();
                img.Freeze();
                return img;
            }
        }

        static Bitmap Copy(Image input, int bound)
        {
            double scale=Math.Min(1, (double)bound/Math.Max(input.Width,input.Height));
            int w=Math.Max(1,(int)Math.Round(input.Width*scale)), h=Math.Max(1,(int)Math.Round(input.Height*scale));
            var pixels=new Bitmap(w,h,PixelFormat.Format24bppRgb);
            using (var g=Graphics.FromImage(pixels))
            using (var edges=new ImageAttributes())
            {
                g.Clear(Color.White);
                g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode=PixelOffsetMode.HighQuality;
                edges.SetWrapMode(WrapMode.TileFlipXY);
                g.DrawImage(input,new Rectangle(0,0,w,h),0,0,input.Width,input.Height,GraphicsUnit.Pixel,edges);
            }
            return pixels;
        }

        static byte[] Encode(Bitmap pixels,long quality)
        {
            using (var output=new MemoryStream())
            using (var options=new EncoderParameters(1))
            {
                options.Param[0]=new EncoderParameter(Encoder.Quality,quality);
                pixels.Save(output,ImageCodecInfo.GetImageEncoders().First(c=>c.MimeType=="image/jpeg"),options);
                return output.ToArray();
            }
        }

        public static Photo Read(string path)
        {
            byte[] data;
            using (var f=File.OpenRead(path))
            using (var reader=new BinaryReader(f))
            {
                if (f.Length>64*1024*1024) throw new InvalidDataException();
                data=reader.ReadBytes((int)f.Length);
            }
            int o=Header.Read(data);
            using (var stream=new MemoryStream(data))
            using (var source=Image.FromStream(stream,false,true))
            using (var pixels=Copy(source,1920))
            {
                pixels.RotateFlip(Transform[o-1]);
                using (var tile=Copy(pixels,320))
                {
                    byte[] thumb=Encode(tile,82);
                    return new Photo {
                        Name=Path.GetFileName(path),Screen=Encode(pixels,88),Thumb=thumb,
                        Tile=Display(thumb,Math.Min(164,tile.Width)),Width=pixels.Width,Height=pixels.Height
                    };
                }
            }
        }
        public override string ToString() { return Name; }
    }
}
