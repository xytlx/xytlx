using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Windows.Threading;
using R = System.Drawing.Rectangle;

namespace Frame {
    internal static class Monitors {
        [StructLayout(LayoutKind.Sequential)]
        struct Edges { public int left, top, right, bottom; }
        delegate bool Callback(IntPtr monitor,IntPtr dc,ref Edges r,IntPtr data);
        [DllImport("user32",SetLastError=true)] static extern bool EnumDisplayMonitors(
            IntPtr dc,IntPtr clip,Callback callback,IntPtr data);
        [DllImport("user32")] internal static extern uint GetDpiForWindow(IntPtr window);
        [DllImport("user32",SetLastError=true)] internal static extern bool GetCursorPos(out Point p);
        public static R[] All() {
            var list=new System.Collections.Generic.List<R>();
            Callback callback=delegate(IntPtr m,IntPtr dc,ref Edges e,IntPtr data) {
                list.Add(R.FromLTRB(e.left,e.top,e.right,e.bottom)); return true;
            };
            if(!EnumDisplayMonitors(IntPtr.Zero,IntPtr.Zero,callback,IntPtr.Zero) || list.Count==0)
                throw new Win32Exception();
            return list.OrderBy(r=>r.X).ThenBy(r=>r.Y).ToArray();
        }
    }

    public sealed class Picker : Form {
        readonly R desktop;
        readonly Action<R?> done;
        readonly string hint;
        Point? start;
        public Func<Point?> Sample = delegate {
            Point p;
            return Monitors.GetCursorPos(out p)?p:(Point?)null;
        };
        R area;
        bool ended;

        public Picker(R desktop,string hint,Action<R?> done) {
            this.desktop=desktop; this.done=done; this.hint=hint;
            FormBorderStyle=FormBorderStyle.None; ShowInTaskbar=false; StartPosition=FormStartPosition.Manual;
            AutoScaleMode=AutoScaleMode.None; Bounds=desktop; TopMost=true;
            BackColor=Color.FromArgb(4,10,16); TransparencyKey=Color.Fuchsia; Opacity=0.58;
            Cursor=Cursors.Cross; DoubleBuffered=true; AccessibleName=hint;
        }
        protected override void OnShown(EventArgs e) {
            base.OnShown(e); Bounds=desktop;
            if(Bounds!=desktop) { Finish(null); return; }
            Activate();
        }
        protected override void WndProc(ref Message m) {
            // Fixed physical bounds even when Windows suggests a monitor-dependent resize.
            if(m.Msg==0x02E0) return;
            if((m.Msg==0x0100 && m.WParam.ToInt32()==27) || m.Msg==0x007E) { Finish(null); return; }
            base.WndProc(ref m);
        }
        protected override void OnDeactivate(EventArgs e) { base.OnDeactivate(e); if(Visible) Finish(null); }
        protected override void OnMouseDown(MouseEventArgs e) {
            if(e.Button!=MouseButtons.Left) {Finish(null); return;}
            Point? p=Sample();
            if(!p.HasValue) {Finish(null); return;}
            Capture=true; start=p;
        }
        protected override void OnMouseMove(MouseEventArgs e) {
            if(!start.HasValue) return;
            Point? p=Sample();
            if(!p.HasValue) {Finish(null);return;}
            area=Area.Drag(start.Value,p.Value,desktop); Invalidate();
        }
        protected override void OnMouseUp(MouseEventArgs e) {
            if(!start.HasValue || e.Button!=MouseButtons.Left) return;
            Point? p=Sample();
            if(!p.HasValue) {Finish(null);return;}
            area=Area.Drag(start.Value,p.Value,desktop);
            Finish(area);
        }
        protected override void OnPaint(PaintEventArgs e) {
            base.OnPaint(e);
            float k=Math.Max(1,Monitors.GetDpiForWindow(Handle)/96f);
            if(start.HasValue && area.Width>0 && area.Height>0) {
                var box=area; box.Offset(-desktop.X,-desktop.Y);
                e.Graphics.FillRectangle(Brushes.Fuchsia,box);
                using(var line=new Pen(Color.Cyan,3*k)) e.Graphics.DrawRectangle(line,box);
            }
            string label=area.Width>0?area.Width+" × "+area.Height+" px":hint;
            using(var font=new Font("Segoe UI",16*k,FontStyle.Bold,GraphicsUnit.Pixel)) {
                var size=TextRenderer.MeasureText(label,font);
                int x=(-desktop.Left+30),y=(-desktop.Top+34);
                if(area.Width>0) {
                    x=Math.Max(0,Math.Min(Width-size.Width-28,area.Left-desktop.Left));
                    y=Math.Max(0,area.Top-desktop.Top-size.Height-30);
                }
                var tag=new R(x,y,size.Width+24,size.Height+16);
                e.Graphics.FillRectangle(Brushes.Black,tag);
                TextRenderer.DrawText(e.Graphics,label,font,tag,Color.White,
                    TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter);
            }
        }
        protected override void OnFormClosing(FormClosingEventArgs e) {
            if(!ended) {e.Cancel=true; Finish(null);} else base.OnFormClosing(e);
        }
        void Finish(R? result) {
            if(ended) return;
            ended=true; Capture=false;
            BeginInvoke(new Action(delegate {Close(); done(result);}));
        }
    }

    // This non-activating window never takes focus from the menu being demonstrated.
    public sealed class Countdown : Form {
        readonly Stopwatch clock=new Stopwatch();
        readonly DispatcherTimer timer=new DispatcherTimer();
        readonly Label counter=new Label();
        readonly int seconds;
        readonly string unit;
        readonly Action<bool> done;
        bool ended;
        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams {
            get { var p=base.CreateParams; p.ExStyle |= 0x08000080; return p; }
        }
        public Countdown(R box,int seconds,string cancel,Action<bool> done,string unit="s") {
            this.unit=unit;
            this.seconds=seconds; this.done=done;
            FormBorderStyle=FormBorderStyle.None; ShowInTaskbar=false; StartPosition=FormStartPosition.Manual;
            AutoScaleMode=AutoScaleMode.None; TopMost=true; BackColor=Color.FromArgb(29,37,46);
            var work=Screen.FromRectangle(box).WorkingArea;
            Location=work.Location;
            float k=Math.Max(1,Monitors.GetDpiForWindow(Handle)/96f);
            int w=(int)(204*k),h=(int)(56*k),pad=(int)(8*k);
            int x=work.Left+pad, y=work.Top+pad;
            foreach(var candidate in new[]{new Point(work.Right-w-pad,y),new Point(x,y),
                new Point(work.Right-w-pad,work.Bottom-h-pad),new Point(x,work.Bottom-h-pad)}) {
                Location=candidate;
                if(!box.IntersectsWith(new R(candidate,new Size(w,h)))) break;
            }
            Size=new Size(w,h);
            Font=new Font("Segoe UI",15*k,FontStyle.Bold,GraphicsUnit.Pixel);
            counter.Bounds=new R(0,0,w/2,h); counter.TextAlign=ContentAlignment.MiddleCenter;
            counter.ForeColor=Color.FromArgb(100,238,242); counter.Text=seconds+" "+unit;
            var stop=new Button {Text=cancel,AccessibleName=cancel,Bounds=new R(w/2,pad,w/2-pad,h-2*pad),
                FlatStyle=FlatStyle.Flat,ForeColor=Color.White,BackColor=Color.FromArgb(57,71,86)};
            stop.Click+=delegate { Cancel(); }; Controls.Add(counter); Controls.Add(stop);
            timer.Interval=TimeSpan.FromMilliseconds(40); timer.Tick+=Tick;
        }
        protected override void OnShown(EventArgs e) {base.OnShown(e); clock.Start();timer.Start();}
        void Tick(object sender,EventArgs args) {
            double left=seconds-clock.Elapsed.TotalSeconds;
            if(left<=0) End(true);
            else counter.Text=Math.Ceiling(left)+" "+unit;
        }
        public void Cancel() { End(false); }
        protected override void OnFormClosing(FormClosingEventArgs e) {
            if(!ended) {e.Cancel=true; BeginInvoke(new Action(Cancel));} else base.OnFormClosing(e);
        }
        void End(bool elapsed) {
            if(ended) return;
            ended=true; timer.Stop(); timer.Tick-=Tick; Close();
            done(elapsed);
        }
    }

    public sealed class Session : ISession {
        readonly Func<string,string> text;
        readonly Func<R,R[],Shot> capture;
        R[] chosen,previous;
        public Session(Func<string,string> text,Func<R,R[],Shot> capture) {
            this.text=text;
            this.capture=capture;
        }
        public void Pick(Action<R?> done) {
            chosen=Monitors.All();
            var pick=new Picker(chosen.Aggregate(R.Union),text("hint"),delegate(R? r) {
                if(!r.HasValue || !Area.Valid(r.Value)) chosen=null;
                done(r);
            });
            pick.Show();
        }
        public void Wait(R box,int seconds,Action<bool> done) {
            var expected=chosen??previous;
            chosen=null;
            new Countdown(box,seconds,text("cancel"),delegate(bool elapsed) {
                chosen=elapsed?expected:null;
                done(elapsed);
            },text("unit")).Show();
        }
        public Shot Snap(R region) {
            var layout=chosen; chosen=null;
            if(layout==null || !layout.SequenceEqual(Monitors.All())) throw new InvalidOperationException();
            var frame=capture(region,layout);
            previous=layout;
            return frame;
        }
        public string Destination(System.Windows.Window owner) {
            var dialog=new Microsoft.Win32.SaveFileDialog {
                Title=text("save"),Filter=text("filter"),DefaultExt=".png",AddExtension=true,
                OverwritePrompt=false,FileName="LXCursorFrame-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".png"
            };
            return dialog.ShowDialog(owner)==true?dialog.FileName:null;
        }
    }
}
