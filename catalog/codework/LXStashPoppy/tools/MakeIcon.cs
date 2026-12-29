using System;
using System.IO;
using System.Linq;
using System.Xml.Linq;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

// The project SVG contains only solid paths. Use the system vector renderer.
class MakeIcon {
    static byte[] Render(XDocument svg,int size) {
        var v=new DrawingVisual();
        using(var dc=v.RenderOpen()) {
            dc.PushTransform(new ScaleTransform(size/64.0,size/64.0));
            foreach(var p in svg.Root.Elements())
                dc.DrawGeometry(new SolidColorBrush((Color)ColorConverter.ConvertFromString((string)p.Attribute("fill"))),
                    null,Geometry.Parse((string)p.Attribute("d")));
            dc.Pop();
        }
        var bitmap=new RenderTargetBitmap(size,size,96,96,PixelFormats.Pbgra32);
        bitmap.Render(v);
        var png=new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(bitmap));
        using(var stream=new MemoryStream()) { png.Save(stream); return stream.ToArray(); }
    }
    [STAThread] static void Main(string[] args) {
        var svg=XDocument.Load(args[0]); var sizes=new[]{16,24,32,48,64,128,256};
        var images=sizes.Select(s=>Render(svg,s)).ToArray();
        using(var w=new BinaryWriter(File.Create(args[1]))) {
            w.Write((short)0);w.Write((short)1);w.Write((short)sizes.Length);
            int offset=6+16*sizes.Length;
            for(int j=0;j<sizes.Length;j++) {
                w.Write((byte)sizes[j]);w.Write((byte)sizes[j]);w.Write((short)0);
                w.Write((short)1);w.Write((short)32);w.Write(images[j].Length);w.Write(offset);
                offset+=images[j].Length;
            }
            foreach(var image in images) w.Write(image);
        }
    }
}
