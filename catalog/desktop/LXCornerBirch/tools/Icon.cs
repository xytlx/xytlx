using System;
using System.IO;
using System.Xml;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

// Build multi-resolution PNG frames from the three local path elements.
static class IconBuild {
    [STAThread] static void Main() {
        var doc=new XmlDocument{XmlResolver=null};
        doc.Load("src/icon.svg");
        int[] sizes={16,20,24,32,40,48,64,128,256};
        using(var writer=new BinaryWriter(File.Create("bin/Birch.ico"))) {
            writer.Write((short)0);writer.Write((short)1);writer.Write((short)sizes.Length);
            long pos=6+16*sizes.Length;
            foreach(int sz in sizes) {
                var scene=new DrawingVisual();
                using(var dc=scene.RenderOpen()) {
                    dc.PushTransform(new ScaleTransform(sz/64.0,sz/64.0));
                    foreach(XmlNode node in doc.DocumentElement.ChildNodes)
                        dc.DrawGeometry((Brush)new BrushConverter().ConvertFromString(node.Attributes["fill"].Value),
                                        null,Geometry.Parse(node.Attributes["d"].Value));
                    dc.Pop();
                }
                var image=new RenderTargetBitmap(sz,sz,96,96,PixelFormats.Pbgra32);
                image.Render(scene);
                var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(image));
                using(var data=new MemoryStream()) {
                    png.Save(data);
                    writer.Write((byte)sz);writer.Write((byte)sz);writer.Write((short)0);
                    writer.Write((short)1);writer.Write((short)32);
                    writer.Write((int)data.Length);writer.Write((int)pos);
                    long next=writer.BaseStream.Position;
                    writer.BaseStream.Position=pos;writer.Write(data.ToArray());
                    pos+=data.Length;writer.BaseStream.Position=next;
                }
            }
        }
    }
}
