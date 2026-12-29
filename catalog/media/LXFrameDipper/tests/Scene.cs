using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Windows.Forms;
using LX;

// A dedicated animated test window. WM_PRINT draws only this owner-painted client into
// a memory DC. No desktop DC, foreground window lookup, or real pointer is used in tests.
sealed class Scene : Form {
    public int Count;
    public readonly Rectangle Crop=new Rectangle(12,12,720,400);
    public Scene() {
        FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
        AutoScaleMode=AutoScaleMode.None;
        ClientSize=new Size(744,424); Location=new Point(Screen.PrimaryScreen.Bounds.X+18,Screen.PrimaryScreen.Bounds.Y+20);
        DoubleBuffered=true;ShowInTaskbar=false;Text="Synthetic motion";
    }
    [System.Runtime.InteropServices.DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [System.Runtime.InteropServices.DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc,IntPtr bmp);
    [System.Runtime.InteropServices.DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
    [System.Runtime.InteropServices.DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
    public byte[] Next() {
        Count++;Refresh();
        using(var bmp=new Bitmap(Width,Height,PixelFormat.Format32bppRgb)) {
            DrawToBitmap(bmp,ClientRectangle);
            var source=CreateCompatibleDC(IntPtr.Zero);
            var dib=bmp.GetHbitmap();
            var old=SelectObject(source,dib);
            try {
                var frame=LX.Capture.Copy(source,Crop,false);
                int b=bmp.GetPixel(Crop.X+104,Crop.Y+20).B;
                if(Count==1)Console.WriteLine("Synthetic B "+b+" copied "+frame[(20*720+104)*4]);
                if(b<95 || b!=frame[(20*720+104)*4])throw new Exception("bad region copy");
                return frame;
            } finally { SelectObject(source,old);DeleteObject(dib);DeleteDC(source); }
        }
    }
    static Color C(string hex){return ColorTranslator.FromHtml("#"+hex);}
    static void Shape(Graphics g,string color,params int[] xy) {
        var pts=new Point[xy.Length/2];
        for(int i=0;i<pts.Length;i++)pts[i]=new Point(xy[2*i],xy[2*i+1]);
        using(var b=new SolidBrush(C(color)))g.FillPolygon(b,pts);
    }
    protected override void OnPaint(PaintEventArgs e) {
        var g=e.Graphics;
        g.Clear(Color.Black);g.TranslateTransform(12,12);
        g.SmoothingMode=SmoothingMode.AntiAlias;
        using(var sky=new LinearGradientBrush(new Point(0,-1),new Point(0,275),C("283DA0"),C("83F6EA")))
            g.FillRectangle(sky,0,0,720,400);
        var rng=new Random(21);
        using(var star=new SolidBrush(Color.FromArgb(155,235,252,255)))
            for(int i=0;i<96;i++)g.FillEllipse(star,rng.Next(720),rng.Next(160),1+i%2,1+i%2);
        for(int i=4;i>0;i--)using(var halo=new SolidBrush(Color.FromArgb(21,244,255,251)))
            g.FillEllipse(halo,487-i*13,60-i*13,100+i*26,100+i*26);
        g.FillEllipse(Brushes.Azure,487,60,100,100);
        Shape(g,"7BBCED",0,160,72,128,150,173,218,119,270,178,358,139,406,172,490,140,615,187,720,118,720,280,0,280);
        Shape(g,"526EC0",0,182,73,106,116,151,141,147,263,249,427,209,553,112,619,166,656,138,720,195,720,300,0,300);
        Shape(g,"D2F1FF",22,159,73,106,116,151,82,134,77,141,62,131);
        Shape(g,"AEE9FF",484,165,553,112,619,166,581,151,558,131,546,149,533,143);
        Shape(g,"314B94",0,171,92,214,156,196,274,255,477,228,573,204,659,139,720,108,720,300,0,300);
        Shape(g,"22346B",0,210,99,233,203,250,246,267,458,263,648,194,720,170,720,295,0,295);
        using(var lake=new LinearGradientBrush(new Point(0,258),new Point(0,401),C("58DBE4"),C("1D5BA4")))
            g.FillRectangle(lake,0,260,720,140);
        using(var glow=new SolidBrush(Color.FromArgb(165,215,255,254)))
            for(int i=0;i<40;i++)g.FillRectangle(glow,490+rng.Next(60),261+rng.Next(130),rng.Next(11,90),1+rng.Next(3));
        using(var ripple=new Pen(Color.FromArgb(100,141,251,247)))
            for(int i=0;i<95;i++){int x=rng.Next(720),y=262+rng.Next(130);g.DrawLine(ripple,x,y,x+rng.Next(6,110),y);}
        Shape(g,"162951",0,213,65,240,170,279,259,290,0,313);
        Shape(g,"122343",720,231,582,281,480,303,571,305,720,336);
        for(int i=0;i<62;i++) {
            int x=i<32?rng.Next(170):720-rng.Next(115);
            int y=x<320?248+x/5:265+(720-x)/4;
            int h=rng.Next(12,70);
            Shape(g,"162951",x-h/5,y,x,y-h,x+h/5,y);
        }
        Shape(g,"0A1937",0,324,196,370,335,400,0,400);
        Shape(g,"0A1937",720,316,512,400,720,400);
        for(int i=0;i<14;i++) {
            int x=i<8?rng.Next(130):720-rng.Next(90);
            int h=rng.Next(45,165);
            for(int j=0;j<4;j++){
                int y=395-h+j*h/6,w=h/9+j*h/28;
                Shape(g,"0A1937",x-w,y+h/2,x,y,x+w,y+h/2);
            }
        }
        // Alternating gores and a moving basket make actual playback easy to verify.
        var state=g.Save();
        g.TranslateTransform(140+(Count*12)%315,98+(float)Math.Sin(Count*.31)*28);
        using(var pen=new Pen(C("1A234B"),2)) {
            g.DrawLine(pen,-15,48,-7,70);g.DrawLine(pen,15,48,7,70);
            g.DrawLine(pen,0,48,0,70);
        }
        Shape(g,"292658",-9,67,9,67,6,79,-6,79);
        for(int i=0;i<5;i++) {
            int w=51-i*10;
            using(var path=new GraphicsPath())
            using(var b=new SolidBrush(C(new[]{"5634AF","EEEDFF","8654ED","FAFAFF","AA7BFF"}[i]))) {
                path.AddBezier(0,-48,-w*1.22f,-48,-w*1.32f,8,-w*.31f,51);
                path.AddLine(-w*.31f,51,w*.31f,51);
                path.AddBezier(w*.31f,51,w*1.32f,8,w*1.22f,-48,0,-48);
                g.FillPath(b,path);
            }
        }
        g.Restore(state);
        using(var font=new Font("Consolas",16,FontStyle.Bold,GraphicsUnit.Pixel))
            g.DrawString("ID  7042",font,Brushes.White,18,16);
    }
}
