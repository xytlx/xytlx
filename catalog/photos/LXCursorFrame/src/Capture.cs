using System;
using System.ComponentModel;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Windows.Media.Imaging;
using System.Windows.Media;

namespace Frame {
    // Signed virtual desktop pixels throughout. Include both pixels touched by a drag.
    public static class Area {
        public static Rectangle Drag(Point a, Point b, Rectangle desktop) {
            return Rectangle.Intersect(desktop, Rectangle.FromLTRB(Math.Min(a.X,b.X), Math.Min(a.Y,b.Y),
                Math.Max(a.X,b.X)+1, Math.Max(a.Y,b.Y)+1));
        }
        public static bool Valid(Rectangle r) {
            return r.Width>1 && r.Height>1 && (long)r.Width*r.Height<=40000000;
        }
    }

    public sealed class Shot {
        public readonly BitmapSource Image;
        public readonly bool HasPointer;
        public Shot(BitmapSource image, bool pointer) { Image=image; HasPointer=pointer; }
    }

    public static class Export {
        public static void Write(BitmapSource image,string file) {
            var png = new PngBitmapEncoder();
            png.Frames.Add(BitmapFrame.Create(image));
            // Encode before opening the destination. Never replace an existing file.
            using (var buffer=new MemoryStream()) {
                png.Save(buffer);
                using (var stream=new FileStream(file,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                    buffer.WriteTo(stream);
            }
        }
    }

    public static class Compositor {
        [StructLayout(LayoutKind.Sequential)]
        struct IconInfo { public int isIcon, x, y; public IntPtr mask,color; }
        [StructLayout(LayoutKind.Sequential)]
        struct CursorInfo { public int size,flags; public IntPtr cursor; public Point point; }
        [DllImport("user32",SetLastError=true)] static extern bool GetCursorInfo(ref CursorInfo data);
        [DllImport("user32",SetLastError=true)] static extern IntPtr CopyIcon(IntPtr h);
        [DllImport("user32")] static extern bool DestroyIcon(IntPtr h);
        [DllImport("user32",SetLastError=true)] static extern bool GetIconInfo(IntPtr icon,out IconInfo info);
        [DllImport("user32",SetLastError=true)] static extern bool DrawIconEx(IntPtr dc,int x,int y,
            IntPtr icon,int width,int height,int frame,IntPtr brush,int flags);
        [DllImport("user32")] static extern IntPtr GetDC(IntPtr window);
        [DllImport("user32")] static extern int ReleaseDC(IntPtr window,IntPtr dc);
        [DllImport("gdi32")] static extern bool DeleteObject(IntPtr h);
        [DllImport("gdi32",SetLastError=true)] static extern bool BitBlt(IntPtr dest,int x,int y,int w,int h,
            IntPtr source,int left,int top,int rop);
        [DllImport("dwmapi")] static extern int DwmFlush();

        internal static Shot Desktop(Rectangle region,Rectangle[] monitors) {
            DwmFlush();
            var info=new CursorInfo {size=Marshal.SizeOf(typeof(CursorInfo))};
            if(!GetCursorInfo(ref info)) throw new Win32Exception();
            IntPtr cursor=IntPtr.Zero;
            if((info.flags & 3)==1) {
                cursor=CopyIcon(info.cursor);
                if(cursor==IntPtr.Zero) throw new Win32Exception();
            }
            try {
                var source=GetDC(IntPtr.Zero);
                if(source==IntPtr.Zero) throw new Win32Exception();
                try {return ReadFrom(region,monitors,source,Point.Empty,cursor,info.point,0x40CC0020);}
                finally {ReleaseDC(IntPtr.Zero,source);}
            } finally {if(cursor!=IntPtr.Zero) DestroyIcon(cursor);}
        }

        // Testable with a memory DC. No access to a desktop DC here.
        public static Shot Read(Rectangle region,Rectangle[] monitors,IntPtr source,Point origin,IntPtr cursor,Point tip) {
            return ReadFrom(region,monitors,source,origin,cursor,tip,0xCC0020);
        }
        static Shot ReadFrom(Rectangle region,Rectangle[] monitors,IntPtr source,Point origin,IntPtr cursor,Point tip,int rop) {
            if(!Area.Valid(region) || source==IntPtr.Zero) throw new ArgumentException();
            bool touched=false, pointer=false;
            using(var frame=new Bitmap(region.Width,region.Height,System.Drawing.Imaging.PixelFormat.Format32bppRgb)) {
                using(var g=Graphics.FromImage(frame)) {
                    g.Clear(System.Drawing.Color.Black);
                    var dc=g.GetHdc();
                    try {
                        foreach(var monitor in monitors) {
                            var part=Rectangle.Intersect(monitor,region);
                            if(part.Width<=0 || part.Height<=0) continue;
                            touched=true;
                            if(!BitBlt(dc,part.Left-region.Left,part.Top-region.Top,part.Width,part.Height,
                                source,part.Left-origin.X,part.Top-origin.Y,rop)) throw new Win32Exception();
                        }
                        if(!touched) throw new ArgumentException();
                        if(cursor!=IntPtr.Zero) pointer=PaintPointer(dc,cursor,region,tip);
                    } finally {g.ReleaseHdc(dc);}
                }
                var bits=frame.LockBits(new Rectangle(Point.Empty,region.Size),ImageLockMode.ReadOnly,frame.PixelFormat);
                try {
                    var pixels=BitmapSource.Create(region.Width,region.Height,96,96,PixelFormats.Bgr32,null,
                        bits.Scan0,bits.Stride*region.Height,bits.Stride);
                    pixels.Freeze();
                    return new Shot(pixels,pointer);
                } finally {frame.UnlockBits(bits);}
            }
        }

        static bool PaintPointer(IntPtr dc,IntPtr cursor,Rectangle region,Point tip) {
            IconInfo info;
            if(!GetIconInfo(cursor,out info)) throw new Win32Exception();
            try {
                // Monochrome cursors store AND and XOR planes stacked in one mask.
                using(var shape=Image.FromHbitmap(info.color!=IntPtr.Zero?info.color:info.mask)) {
                    var bounds=new Rectangle(tip.X-info.x,tip.Y-info.y,shape.Width,
                        info.color==IntPtr.Zero?shape.Height/2:shape.Height);
                    if(!bounds.IntersectsWith(region)) return false;
                    if(!DrawIconEx(dc,bounds.X-region.X,bounds.Y-region.Y,cursor,0,0,0,IntPtr.Zero,3))
                        throw new Win32Exception();
                    return true;
                }
            } finally {
                if(info.mask!=IntPtr.Zero) DeleteObject(info.mask);
                if(info.color!=IntPtr.Zero) DeleteObject(info.color);
            }
        }
    }
}
