using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

static class Fixtures
{
    static void Big(BinaryWriter b, uint n)
    {
        for (int i=24; i>=0; i-=8) b.Write((byte)(n >> i));
    }

    // Synthetic TIFF containing orientation and a GPS IFD.
    static byte[] Tags(int orientation)
    {
        using (var s = new MemoryStream())
        using (var b = new BinaryWriter(s))
        {
            b.Write(new byte[]{73,73,42,0,8,0,0,0});
            b.Write((ushort)2);
            b.Write((ushort)274); b.Write((ushort)3); b.Write(1); b.Write(orientation);
            b.Write((ushort)34853); b.Write((ushort)4); b.Write(1); b.Write(38);
            b.Write(0); b.Write((ushort)4);
            for (int i=1;i<=4;i++)
            {
                b.Write((ushort)i);
                if (i%2==1) { b.Write((ushort)2); b.Write(2); b.Write(i==1?78:69); }
                else { b.Write((ushort)5); b.Write(3); b.Write(i==2?92:116); }
            }
            b.Write(0);
            foreach (int v in new[]{12,34,56,78,9,10}) { b.Write(v); b.Write(1); }
            b.Write(Encoding.ASCII.GetBytes("NEVER_EXPORT_LOCATION"));
            return s.ToArray();
        }
    }

    public static string Make(string root,int n)
    {
        bool png=n%16>=8;
        string folder=Path.Combine(root,n.ToString());
        Directory.CreateDirectory(folder);
        string path=Path.Combine(folder,png?"Evening.png":"Evening.jpg");
        int width = n==99 ? 2304 : 864, height = width*2/3;
        var rnd = new Random(71+n);
        using (var bitmap = new Bitmap(width,height))
        using (var buf = new MemoryStream())
        {
            using (var g = Graphics.FromImage(bitmap))
            {
                g.ScaleTransform(width/864f,height/576f);
                g.SmoothingMode = SmoothingMode.AntiAlias;
                var sky = new[]{"#326071","#5A405D","#184952","#4F6960","#715462","#326079"};
                var glow = new[]{"#F5CB85","#FCA987","#F6DCA0","#FFE0A2","#F3B086","#ECDB9C"};
                Color top=ColorTranslator.FromHtml(sky[n%6]), low=ColorTranslator.FromHtml(glow[n%6]);
                using (var wash=new LinearGradientBrush(new Rectangle(0,0,864,580),top,low,90f))
                    g.FillRectangle(wash,0,0,864,580);
                int x=470+rnd.Next(190);
                g.FillEllipse(Brushes.LemonChiffon,x-58,120,116,116);
                for(int k=0;k<4;k++)
                {
                    var points=new Point[43];
                    for(int j=0;j<=40;j++)
                        points[j]=new Point(j*22,180+k*51+rnd.Next(32)+(int)(48*Math.Sin(j*.26+n+k)));
                    points[41]=new Point(880,440); points[42]=new Point(0,440);
                    using(var fill=new SolidBrush(Color.FromArgb(90+38*k,8,41,50))) g.FillPolygon(fill,points);
                }
                using (var water=new LinearGradientBrush(new Rectangle(0,417,864,170),low,top,90f))
                    g.FillRectangle(water,0,418,864,160);
                using (var pen = new Pen(Color.FromArgb(120,255,247,195),2))
                    for(int j=0;j<145;j++)
                    {
                        int y=rnd.Next(420,576), a=x+rnd.Next(-73,68);
                        g.DrawLine(pen,a,y,a+rnd.Next(3,29),y);
                    }
                int boat = 180+rnd.Next(173);
                g.FillPolygon(Brushes.Ivory,new[]{new Point(boat,360),new Point(boat-38,448),new Point(boat,448)});
                g.FillPolygon(Brushes.PapayaWhip,new[]{new Point(boat+5,388),new Point(boat+6,448),new Point(boat+33,448)});
                g.FillPolygon(Brushes.Black,new[]{new Point(boat-46,452),new Point(boat+43,452),new Point(boat+25,462),new Point(boat-33,462)});
                // Quiet registration marks let the verifier distinguish mirrors.
                g.FillRectangle(Brushes.DarkSlateGray,0,0,19,19);
                g.FillRectangle(Brushes.BurlyWood,845,0,19,19);
                g.FillRectangle(Brushes.SlateBlue,845,557,19,19);
                g.FillRectangle(Brushes.LightSeaGreen,0,557,19,19);
            }
            // Store pixels as a camera would. Every normalized horizon must be level.
            RotateFlipType[] store = {
                RotateFlipType.RotateNoneFlipNone, RotateFlipType.RotateNoneFlipX,
                RotateFlipType.Rotate180FlipNone, RotateFlipType.RotateNoneFlipY,
                RotateFlipType.Rotate90FlipX, RotateFlipType.Rotate270FlipNone,
                RotateFlipType.Rotate270FlipX, RotateFlipType.Rotate90FlipNone
            };
            bitmap.RotateFlip(store[n%8]);
            bitmap.Save(buf,png?ImageFormat.Png:ImageFormat.Jpeg);
            byte[] img=buf.ToArray(), tags=Tags(n%8+1);
            using(var b=new BinaryWriter(File.Create(path)))
            {
                if(png)
                {
                    b.Write(img,0,33); Big(b,(uint)tags.Length);
                    uint crc=0xffffffff;
                    foreach(byte v in Encoding.ASCII.GetBytes("eXIf").Concat(tags))
                    {
                        b.Write(v); crc^=v;
                        for(int j=0;j<8;j++) crc=(crc>>1)^((crc&1)==1?0xedb88320u:0u);
                    }
                    Big(b,~crc); b.Write(img,33,img.Length-33);
                }
                else
                {
                    b.Write(img,0,2); b.Write(new byte[]{255,225,0,(byte)(tags.Length+8),69,120,105,102,0,0});
                    b.Write(tags); b.Write(img,2,img.Length-2);
                }
            }
        }
        return path;
    }
}
