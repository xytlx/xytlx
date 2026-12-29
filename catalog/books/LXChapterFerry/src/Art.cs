using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.IO;

namespace Ferry
{
    public static class Art
    {
        static Color Ink = Color.FromArgb(21,45,65);
        static Color Gold = Color.FromArgb(164,189,238);
        static Color Ivory = Color.FromArgb(250,252,253);

        static void Harbor(Graphics g, bool dark)
        {
            using (var line = new Pen(dark ? Ivory : Ink, 5))
            using (var boat = new SolidBrush(line.Color))
            using (var brass = new SolidBrush(dark ? Gold : Color.FromArgb(116,148,213)))
            using (var sun = new Pen(brass,3))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.DrawArc(sun,248,32,304,304,180,180);
                for (int i=0;i<=40;i++)
                {
                    double a=i*Math.PI/40;
                    float r = i%4==0 ? 181 : 167;
                    g.DrawLine(sun,400+(float)Math.Cos(a)*158,184-(float)Math.Sin(a)*158,
                        400+(float)Math.Cos(a)*r,184-(float)Math.Sin(a)*r);
                }
                g.FillEllipse(brass,424,80,82,82);
                g.FillPolygon(boat,new Point[]{new Point(378,51),new Point(378,201),new Point(263,201)});
                g.FillPolygon(boat,new Point[]{new Point(392,87),new Point(472,201),new Point(392,201)});
                g.FillPolygon(brass,new Point[]{new Point(392,47),new Point(447,59),new Point(392,72)});
                g.FillPolygon(boat,new Point[]{new Point(243,213),new Point(505,213),new Point(466,245),new Point(277,245)});
                foreach (int x in new[]{153,204,591})
                {
                    int y=100+x%41;
                    g.DrawBezier(line,x-25,y-6,x-12,y-6,x-5,y,x,y+8);
                    g.DrawBezier(line,x,y+8,x+5,y,x+12,y-6,x+25,y-6);
                }
                for(int i=0;i<5;i++)
                {
                    int y=255+i*16;
                    for(int x=50+i*60;x<750-i*60;x+=100)
                        g.DrawBezier(i%2==0?line:sun,x,y,x+25,y-18,x+75,y+18,x+100,y);
                }
                g.DrawLine(sun,45,206,225,206);
                g.DrawLine(sun,524,206,755,206);
                g.DrawLine(sun,556,222,705,222);
                g.DrawLine(sun,101,222,220,222);
            }
        }

        static void Letter(Graphics g, string text, int size, RectangleF area, Color color)
        {
            using (var fmt = new StringFormat { Alignment=StringAlignment.Center, LineAlignment=StringAlignment.Center })
            using (var brush = new SolidBrush(color))
            {
                for (int s=size;s>=18;s-=2)
                using (var font = new Font("Georgia",s,FontStyle.Regular,GraphicsUnit.Pixel))
                {
                    if (g.MeasureString(text,font,(int)area.Width,fmt).Height > area.Height && s>18) continue;
                    g.DrawString(text,font,brush,area,fmt);
                    break;
                }
            }
        }

        public static byte[] Render(string title, string author)
        {
            bool cover = title!=null;
            using (var img = new Bitmap(800, cover ? 1120 : 350))
            using (var g = Graphics.FromImage(img))
            using (var output = new MemoryStream())
            using (var pen = new Pen(Gold,2))
            {
                g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;
                if (cover)
                {
                    g.Clear(Ink);
                    g.DrawRectangle(pen,33,33,734,1054);
                    g.DrawRectangle(pen,44,44,712,1032);
                    g.DrawLine(pen,315,133,485,133);
                    Letter(g,title,81,new RectangleF(80,158,640,334),Ivory);
                    Letter(g,author,36,new RectangleF(85,893,630,148),Gold);
                    g.TranslateTransform(25,513);
                    g.ScaleTransform(.94f,.94f);
                }
                Harbor(g,cover);
                img.Save(output,ImageFormat.Png);
                return output.ToArray();
            }
        }
    }
}
