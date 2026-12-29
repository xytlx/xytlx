using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

// Rasterize the project mark at native icon sizes with the system drawing API.
class IconWriter
{
    static void Main(string[] args)
    {
        int[] sizes = { 16, 24, 32, 48, 64, 128, 256 };
        using (var w = new BinaryWriter(File.Create(args[0])))
        {
            w.Write((short)0); w.Write((short)1); w.Write((short)sizes.Length);
            int offset = 6 + 16 * sizes.Length;
            w.BaseStream.SetLength(offset);
            foreach (int size in sizes)
            using (var bitmap = new Bitmap(size, size))
            using (var g = Graphics.FromImage(bitmap))
            using (var blue = new SolidBrush(Color.FromArgb(37,74,220)))
            using (var mint = new SolidBrush(Color.FromArgb(98,246,223)))
            using (var path = new GraphicsPath())
            using (var pen = new Pen(Color.White,5))
            using (var stream = new MemoryStream())
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.ScaleTransform(size / 64f, size / 64f);
                path.AddArc(0,0,30,30,180,90); path.AddArc(34,0,30,30,270,90);
                path.AddArc(34,34,30,30,0,90); path.AddArc(0,34,30,30,90,90);
                path.CloseFigure();
                g.FillPath(blue,path);
                foreach (int x in new[] {18,46})
                {
                    g.DrawLine(pen,x,16,x,27);
                    g.DrawBezier(pen,x,26,x,36,32,34,32,44);
                    g.FillEllipse(x==18 ? Brushes.White : mint,x-7,9,14,14);
                }
                g.DrawLine(pen,32,43,32,51);
                g.FillEllipse(Brushes.White,25,42,14,14);
                g.FillEllipse(blue,15.3f,13.3f,5.4f,5.4f);
                g.FillEllipse(blue,29.3f,46.3f,5.4f,5.4f);
                bitmap.Save(stream,ImageFormat.Png);
                w.Write((byte)size); w.Write((byte)size); w.Write((short)0);
                w.Write((short)1); w.Write((short)32); w.Write((int)stream.Length); w.Write(offset);
                long cursor = w.BaseStream.Position;
                w.BaseStream.Position = offset;
                w.Write(stream.ToArray());
                offset += (int)stream.Length;
                w.BaseStream.Position = cursor;
            }
        }
    }
}