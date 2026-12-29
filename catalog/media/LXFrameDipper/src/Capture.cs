using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Collections.Generic;

namespace LX {
    public static class Capture {
        [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
        [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h,IntPtr dc);
        [DllImport("gdi32.dll",SetLastError=true)] static extern bool BitBlt(IntPtr dest,int x,int y,int w,int h,IntPtr source,int sx,int sy,int op);
        [DllImport("user32.dll")] static extern bool GetCursorInfo(ref Pointer cursor);
        [DllImport("user32.dll")] static extern bool GetIconInfo(IntPtr icon,out IconDetails details);
        [DllImport("user32.dll")] static extern bool DrawIconEx(IntPtr dc,int x,int y,IntPtr icon,int w,int h,int step,IntPtr brush,int flags);
        [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr obj);
        [StructLayout(LayoutKind.Sequential)] struct Pointer { public int Size,Flags; public IntPtr Handle; public Point Position; }
        [StructLayout(LayoutKind.Sequential)] struct IconDetails { public int IsIcon,X,Y; public IntPtr Mask,Color; }

        public static byte[] ScreenPixels(Rectangle r) {
            IntPtr dc=GetDC(IntPtr.Zero);
            if(dc==IntPtr.Zero)throw new Win32Exception();
            try {return Copy(dc,r,true);}
            finally {ReleaseDC(IntPtr.Zero,dc);}
        }

        public static byte[] Copy(IntPtr source,Rectangle r,bool cursor) {
            if(source==IntPtr.Zero || Clip.Capacity(r.Width,r.Height)==0)throw new ArgumentException();
            using(var bitmap=new Bitmap(r.Width,r.Height,PixelFormat.Format32bppRgb)) {
                using(var g=Graphics.FromImage(bitmap)) {
                    var dest=g.GetHdc();
                    try {
                        if(!BitBlt(dest,0,0,r.Width,r.Height,source,r.X,r.Y,cursor?0x40CC0020:0x00CC0020))
                            throw new Win32Exception(Marshal.GetLastWin32Error());
                        if(cursor)DrawPointer(dest,r);
                    } finally {g.ReleaseHdc(dest);}
                }
                var bytes=new byte[r.Width*r.Height*4];
                var bits=bitmap.LockBits(new Rectangle(0,0,r.Width,r.Height),ImageLockMode.ReadOnly,PixelFormat.Format32bppRgb);
                try {Marshal.Copy(bits.Scan0,bytes,0,bytes.Length);}
                finally {bitmap.UnlockBits(bits);}
                return bytes;
            }
        }
        static void DrawPointer(IntPtr dc,Rectangle region) {
            var cur=new Pointer {Size=Marshal.SizeOf(typeof(Pointer))};
            IconDetails icon;
            if(!GetCursorInfo(ref cur) || cur.Flags!=1 || !region.Contains(cur.Position) || !GetIconInfo(cur.Handle,out icon))return;
            try {DrawIconEx(dc,cur.Position.X-region.X-icon.X,cur.Position.Y-region.Y-icon.Y,cur.Handle,0,0,0,IntPtr.Zero,3);}
            finally {if(icon.Mask!=IntPtr.Zero)DeleteObject(icon.Mask); if(icon.Color!=IntPtr.Zero)DeleteObject(icon.Color);}
        }
    }

    // A translucent overlay never reads the desktop. Each monitor uses its own physical bounds.
    sealed class Picker : Form {
        readonly Words words;
        readonly Action<Rectangle> finish;
        readonly Rectangle monitor;
        readonly float scale;
        bool dragging,invalid;
        Point anchor;
        Rectangle selection;

        public static void Begin(Words words,Action<Rectangle> done) {
            var windows=new List<Picker>();
            bool closed=false;
            Action<Rectangle> end=r=>{
                if(closed)return;
                closed=true;
                foreach(var p in windows)p.Close();
                done(r);
            };
            foreach(var screen in Screen.AllScreens)windows.Add(new Picker(screen.Bounds,words,end));
            foreach(var p in windows) { p.Show(); p.Bounds=p.monitor; }
            foreach(var p in windows)if(p.Bounds.Contains(Cursor.Position))p.Activate();
        }
        Picker(Rectangle bounds,Words text,Action<Rectangle> complete) {
            monitor=bounds; words=text; finish=complete;
            FormBorderStyle=FormBorderStyle.None; StartPosition=FormStartPosition.Manual;
            AutoScaleMode=AutoScaleMode.None; Bounds=bounds;
            TopMost=true; ShowInTaskbar=false; KeyPreview=true; DoubleBuffered=true;
            BackColor=Color.FromArgb(6,16,41);Opacity=.55;Cursor=Cursors.Cross;
            using(var g=CreateGraphics())scale=g.DpiX/96f;
            selection=new Rectangle(Width/4,Height/4,Width/2,Height/2);
            KeyDown+=(s,e)=>{
                int step=e.Control?10:1;
                if(e.KeyCode==Keys.Escape)finish(Rectangle.Empty);
                else if(e.KeyCode==Keys.Enter)Accept();
                else {
                    int dx=e.KeyCode==Keys.Left?-step:e.KeyCode==Keys.Right?step:0;
                    int dy=e.KeyCode==Keys.Up?-step:e.KeyCode==Keys.Down?step:0;
                    var r=selection;
                    if(e.Shift)r.Size=new Size(Math.Max(16,r.Width+dx),Math.Max(16,r.Height+dy));
                    else r.Offset(dx,dy);
                    if(ClientRectangle.Contains(r))selection=r;
                    invalid=false; Invalidate();
                }
            };
            FormClosed+=(s,e)=>finish(Rectangle.Empty);
        }
        void Accept() {
            if(Clip.Capacity(selection.Width,selection.Height)==0) {invalid=true;Invalidate();return;}
            finish(RectangleToScreen(selection));
        }
        protected override void OnMouseDown(MouseEventArgs e) {
            if(e.Button==MouseButtons.Right) {finish(Rectangle.Empty);return;}
            anchor=e.Location;dragging=true;Capture=true;invalid=false;UpdateBox(e.Location);
        }
        void UpdateBox(Point p) {
            selection=Geometry.Pixels(anchor.X,anchor.Y,Math.Max(0,Math.Min(Width,p.X)),Math.Max(0,Math.Min(Height,p.Y)),1,0,0);
            Invalidate();
        }
        protected override void OnMouseMove(MouseEventArgs e) { if(dragging)UpdateBox(e.Location); }
        protected override void OnMouseUp(MouseEventArgs e) {
            if(!dragging)return;
            dragging=false;Capture=false;UpdateBox(e.Location);Accept();
        }
        protected override void OnPaint(PaintEventArgs e) {
            using(var pen=new Pen(Color.Aquamarine,3*scale))
            using(var font=new Font("Segoe UI",16*scale,FontStyle.Bold,GraphicsUnit.Pixel))
            using(var fill=new SolidBrush(Color.FromArgb(30,100,165))) {
                e.Graphics.FillRectangle(fill,selection);e.Graphics.DrawRectangle(pen,selection);
                string caption=(invalid?words["invalid"]:words["drag"])+"     "+selection.Width+" × "+selection.Height;
                var sz=e.Graphics.MeasureString(caption,font);
                int x=Math.Max(0,(Width-(int)sz.Width)/2);
                int y=selection.Top>sz.Height+36?selection.Top-(int)sz.Height-24:16;
                e.Graphics.FillRectangle(Brushes.Black,x-12,y-8,sz.Width+24,sz.Height+16);
                e.Graphics.DrawString(caption,font,Brushes.White,x,y);
            }
        }
    }

    public sealed class Recorder : Form {
        readonly Clip clip;
        readonly Words words;
        readonly Stopwatch clock=new Stopwatch();
        readonly System.Windows.Threading.DispatcherTimer timer=new System.Windows.Threading.DispatcherTimer(System.Windows.Threading.DispatcherPriority.Input){Interval=TimeSpan.FromMilliseconds(10)};
        readonly Label status=new Label();
        readonly Button pause=new Button(),stop=new Button(),discard=new Button();
        readonly Func<byte[]> read;
        readonly Form outline;
        readonly Rectangle area,screen;
        readonly Action<string> done;
        bool ending;
        public Recorder(Rectangle r,Clip session,Words text,Func<byte[]> capture,Action<string> complete) {
            area=r;clip=session;words=text;read=capture;done=complete;
            screen=Screen.FromRectangle(r).Bounds;
            AutoScaleMode=AutoScaleMode.None;
            FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
            Location=screen.Location;
            TopMost=true;ShowInTaskbar=true;Text="LXFrameDipper";
            BackColor=Color.FromArgb(19,32,55); ForeColor=Color.White;
            var icon=Icon.ExtractAssociatedIcon(typeof(Recorder).Assembly.Location);
            Icon=icon;
            status.TextAlign=ContentAlignment.MiddleCenter;
            Controls.Add(status);
            foreach(var b in new[]{pause,discard,stop}) {
                b.FlatStyle=FlatStyle.Flat;b.FlatAppearance.BorderSize=0;
                b.BackColor=Color.FromArgb(44,64,96);b.Cursor=Cursors.Hand;
                Controls.Add(b);
            }
            stop.BackColor=Color.Aquamarine;stop.ForeColor=BackColor;
            discard.Text=words["discard"];stop.Text=words["stop"];pause.Text=words["pause"];
            pause.Name="Pause";stop.Name="Stop";discard.Name="Discard";
            pause.Enabled=false;
            pause.Click+=(s,e)=>{
                if(clip.State==Mode.Paused){clip.Resume(clock.ElapsedMilliseconds);pause.Text=words["pause"];}
                else {clip.Pause(clock.ElapsedMilliseconds);pause.Text=words["resume"];}
                UpdateStatus();
            };
            discard.Click+=(s,e)=>{
                if(clip.Frames.Count==0){End("discard");return;}
                if(clip.State==Mode.Recording){clip.Pause(clock.ElapsedMilliseconds);pause.Text=words["resume"];UpdateStatus();}
                timer.Stop();
                if(MessageBox.Show(this,words["forget"],Text,MessageBoxButtons.YesNo,MessageBoxIcon.Question,
                    MessageBoxDefaultButton.Button2)==DialogResult.Yes)End("discard");
                else if(!ending)timer.Start();
            };
            stop.Click+=(s,e)=>End("");
            KeyPreview=true;
            KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape)End("");};
            timer.Tick+=(s,e)=>Tick();
            FormClosing+=(s,e)=>{if(!ending){e.Cancel=true;BeginInvoke(new Action(()=>End("")));}};
            outline=new Form {FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,
                ShowInTaskbar=false,TopMost=true,BackColor=Color.Aquamarine,AutoScaleMode=AutoScaleMode.None};
        }
        public static Rectangle Place(Rectangle screen,Rectangle rect,int w,int h) {
            int x=Math.Min(screen.Right-w,Math.Max(screen.Left,rect.X));
            int y=Math.Min(screen.Bottom-h,Math.Max(screen.Top,rect.Y));
            foreach(var pos in new[]{new Point(x,rect.Bottom+6),new Point(x,rect.Y-h-6),
                new Point(rect.Right+6,y),new Point(rect.X-w-6,y)}) {
                var bar=new Rectangle(pos,new Size(w,h));
                if(screen.Contains(bar))return bar;
            }
            return Rectangle.Empty;
        }
        public bool Begin() {
            float s;
            using(var g=CreateGraphics())s=g.DpiX/96f;
            var pos=Place(screen,area,(int)(510*s),(int)(56*s));
            if(pos.IsEmpty || !screen.Contains(area)){outline.Dispose();Dispose();return false;}
            Bounds=pos;
            Font=new Font("Segoe UI",14*s,FontStyle.Bold,GraphicsUnit.Pixel);
            status.SetBounds(0,0,(int)(206*s),Height);
            int x=(int)(206*s);
            foreach(var b in new[]{pause,discard,stop}) {
                b.SetBounds(x,(int)(8*s),(int)(92*s),(int)(40*s));x+=(int)(100*s);
            }
            var outer=Rectangle.Inflate(area,2,2);
            outline.Bounds=outer;
            var ring=new Region(new Rectangle(0,0,outer.Width,outer.Height));
            ring.Exclude(new Rectangle(2,2,area.Width,area.Height));outline.Region=ring;
            outline.Show();outline.Bounds=outer;
            Show();Bounds=pos;
            clock.Start();clip.Start(0);UpdateStatus();timer.Start();
            return true;
        }
        void UpdateStatus() {
            pause.Enabled=clip.State==Mode.Recording || clip.State==Mode.Paused;
            if(clip.State==Mode.Countdown)status.Text=words["countdown"]+" "+((clip.Remaining(clock.ElapsedMilliseconds)+999)/1000);
            else status.Text=words[clip.State==Mode.Paused?"paused":"live"]+"  "+clip.Frames.Count+" / "+clip.Limit;
        }
        [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
        bool StopAccessible() {
            var r=stop.RectangleToScreen(stop.ClientRectangle);
            return stop.Visible && stop.Enabled && WindowFromPoint(new Point(r.X+r.Width/2,r.Y+r.Height/2))==stop.Handle;
        }
        void Tick() {
            if(ending)return;
            try {
                if(!StopAccessible() || !Visible || WindowState==FormWindowState.Minimized || !outline.Visible ||
                    Screen.FromRectangle(area).Bounds!=screen || !screen.Contains(Bounds) || Bounds.IntersectsWith(area)) {
                    End("lost"); return;
                }
                clip.Tick(clock.ElapsedMilliseconds,read);
                if(clip.Full){End("full");return;}
                UpdateStatus();
            } catch(Exception){End("lost");}
        }
        void End(string reason) {
            if(ending)return;
            ending=true;timer.Stop();clip.Stop(clock.ElapsedMilliseconds);
            if(reason=="discard")clip.Clear();
            outline.Close();Close();done(reason);
        }
    }
}
