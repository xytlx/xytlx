using System;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Media;
using System.Xml;

namespace LXFrameCensus
{
    static class Art
    {
        public static Stream Resource(string name) { return typeof(Art).Assembly.GetManifestResourceStream(name); }

        public static Brush Ink(string color)
        {
            var brush=new SolidColorBrush((Color)ColorConverter.ConvertFromString(color));
            brush.Freeze();
            return brush;
        }

        public static ImageSource Icon()
        {
            var group=new DrawingGroup();
            var xml=new XmlDocument {XmlResolver=null};
            using (var file=Resource("icon.svg")) xml.Load(file);
            using (var g=group.Open())
                foreach (XmlElement e in xml.DocumentElement.ChildNodes)
                    g.DrawGeometry(Ink(e.GetAttribute("fill")),null,Geometry.Parse(e.GetAttribute("d")));
            group.Freeze();
            return new DrawingImage(group);
        }

        static void Shape(DrawingContext g,string fill,string data)
        {
            g.DrawGeometry(Ink(fill),null,Geometry.Parse(data));
        }

        public static ImageSource Slate()
        {
            var drawing=new DrawingGroup();
            using (var g=drawing.Open())
            {
                g.DrawRectangle(Brushes.Transparent,null,new Rect(0,0,604,208));
                // A blank strip behind an open clapper. The first scan replaces this illustration.
                g.PushTransform(new RotateTransform(-5,302,108));
                g.PushOpacityMask(new LinearGradientBrush(new GradientStopCollection {
                    new GradientStop(Colors.Transparent,0),new GradientStop(Colors.White,.33),
                    new GradientStop(Colors.White,.67),new GradientStop(Colors.Transparent,1)},0));
                g.DrawRectangle(Ink("#10151C"),new Pen(Ink("#3C4C56"),1),new Rect(0,65,604,110));
                for(int i=0;i<41;i++)
                {
                    foreach (int y in new[]{71,163}) g.DrawRoundedRectangle(Ink("#455661"),null,new Rect(4+i*15,y,9,6),1,1);
                }
                for (int i=0;i<6;i++)
                    g.DrawRoundedRectangle(Ink("#243541"),null,new Rect(3+100*i,83,94,74),3,3);
                g.Pop();
                g.Pop();
                g.PushTransform(new RotateTransform(3,302,110));
                g.DrawRoundedRectangle(Ink("#0B1016"),null,new Rect(213,87,190,110),10,10);
                g.DrawRoundedRectangle(Ink("#21333C"),new Pen(Ink("#88DDCF"),2),new Rect(208,76,188,113),9,9);
                g.DrawRectangle(Ink("#8CEAD3"),null,new Rect(208,76,188,24));
                for (int i=0;i<4;i++)
                {
                    g.PushTransform(new TranslateTransform(220+i*45,76));
                    Shape(g,"#14222C","M0 0H22L37 24H15Z");
                    g.Pop();
                }
                g.PushTransform(new RotateTransform(-19,209,75));
                g.DrawRoundedRectangle(Ink("#B9F5E4"),null,new Rect(208,47,188,24),3,3);
                for (int i=0;i<4;i++)
                {
                    g.PushTransform(new TranslateTransform(220+i*45,47));
                    Shape(g,"#1A2931","M15 0H37L22 24H0Z");
                    g.Pop();
                }
                g.Pop();
                g.DrawEllipse(Ink("#13212A"),new Pen(Ink("#B9F5E4"),2),new Point(218,77),9,9);
                g.DrawEllipse(Ink("#7AE3CA"),null,new Point(218,77),3,3);
                var sunset=new LinearGradientBrush(Color.FromRgb(82,93,163), Color.FromRgb(196,154,246),90);
                g.PushClip(new RectangleGeometry(new Rect(219,111,166,67),4,4));
                g.DrawRectangle(sunset,null,new Rect(219,111,166,67));
                g.DrawEllipse(Ink("#D4E1FB"),null,new Point(325,142),21,21);
                Shape(g,"#705a8a","M216 133L238 138L259 126L294 145L308 142L347 157L387 128V180H216Z");
                Shape(g,"#483F64","M215 139L241 151L271 139L309 161L334 153L357 135L366 139L388 120V181H215Z");
                Shape(g,"#152434","M215 146L259 158L284 152L328 169L387 145V181H215Z");
                g.Pop();
                g.Pop();
            }
            drawing.Freeze();
            return new DrawingImage(drawing);
        }
    }
}
