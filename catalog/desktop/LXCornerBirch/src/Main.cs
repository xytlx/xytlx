using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Threading;
using Forms=System.Windows.Forms;
using System.Threading;
[assembly:AssemblyTitle("LXCornerBirch")]
[assembly:AssemblyProduct("LXCornerBirch")]
[assembly:AssemblyCopyright("Copyright (c) 2026 xytlx")]
[assembly:AssemblyVersion("0.1.0.0")]
[assembly:AssemblyFileVersion("0.1.0.0")]
[assembly:System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]

namespace Birch {
    internal sealed class Session : IDisposable {
        readonly Board window;
        readonly Watch watch;
        readonly DispatcherTimer timer=new DispatcherTimer();
        readonly Stopwatch clock=Stopwatch.StartNew();
        readonly Forms.NotifyIcon tray=new Forms.NotifyIcon();
        readonly Forms.ContextMenuStrip menu=new Forms.ContextMenuStrip();
        readonly Forms.ToolStripMenuItem open=new Forms.ToolStripMenuItem(),pause=new Forms.ToolStripMenuItem(),exit=new Forms.ToolStripMenuItem();
        readonly System.Drawing.Icon icon;
        readonly Func<Display[]> discover;
        Display[] list=new Display[0];
        long next;
        bool disposed,refreshing,menuOpen;
        internal bool Running {get{return timer.IsEnabled && tray.Visible;}}
        internal void Exit(){window.Close();}
        internal Session(Board board,Func<Display[]> discover,Func<Rule,bool> action) {
            this.discover=discover;
            window=board;
            watch=new Watch(board.Settings,delegate(Rule r) {
                if(!action(r)) {
                    window.Alert("failed");
                    if(!board.IsVisible)tray.ShowBalloonTip(3500,board.Title,board.L("failed"),Forms.ToolTipIcon.Warning);
                }
            });
            using(var stream=typeof(Board).Assembly.GetManifestResourceStream("Birch.ico"))
                icon=new System.Drawing.Icon(stream,32,32);
            menu.Items.AddRange(new Forms.ToolStripItem[]{open,pause,new Forms.ToolStripSeparator(),exit});
            tray.Icon=icon;tray.ContextMenuStrip=menu;
            menu.Opening+=delegate{menuOpen=true;watch.Reset();};
            menu.Closed+=delegate{menuOpen=false;watch.Reset();};
            open.Click+=delegate{Show();};
            tray.DoubleClick+=delegate{Show();};
            pause.Click+=delegate{window.TogglePause();};
            exit.Click+=delegate{Exit();};
            window.Edited+=delegate{watch.Reset();Labels();};
            window.RefreshRequested+=delegate{Refresh(true);};
            window.HideRequested+=delegate{
                if(tray.Visible)window.Hide();else window.Alert("trayFail");
            };
            window.SourceInitialized+=delegate{
                HwndSource.FromHwnd(new WindowInteropHelper(window).Handle).AddHook(Message);
            };
            window.Closed+=delegate{Dispose();};
            Refresh(true);
            try {tray.Visible=true;} catch(Exception){window.Alert("trayFail");}
            timer.Interval=TimeSpan.FromMilliseconds(40);
            timer.Tick+=delegate{Tick();};
            timer.Start();
        }
        void Show() {
            window.Show();
            if(window.WindowState==WindowState.Minimized)window.WindowState=WindowState.Normal;
            window.Activate();
        }
        IntPtr Message(IntPtr h,int msg,IntPtr w,IntPtr l,ref bool handled) {
            // Display, DPI, and power notifications invalidate any pending dwell immediately.
            if(msg==0x7e || msg==0x2e0 || msg==0x218) {
                refreshing=true;watch.Reset();next=clock.ElapsedMilliseconds+280;
            }
            return IntPtr.Zero;
        }
        static string Identity(Display d) {
            return string.Join("/",d.Id,d.X,d.Y,d.W,d.H,d.Dpi,d.Main);
        }
        void Refresh(bool force) {
            Display[] items;
            try {items=discover();}
            catch(Exception){items=new Display[0];}
            refreshing=false;next=clock.ElapsedMilliseconds+3500;
            if(!force && list.Select(Identity).SequenceEqual(items.Select(Identity)))return;
            list=items;watch.Layout(items);window.ChangeLayout(items);Labels();
        }
        void Labels() {
            open.Text=window.L("show");pause.Text=window.L(window.Settings.Paused?"resume":"pause");
            exit.Text=window.L("exit");tray.Text=window.Title+" · "+window.State;
        }
        void Tick() {
            long ms=clock.ElapsedMilliseconds;
            if(ms>=next)Refresh(refreshing);
            if(refreshing || menuOpen || !window.IsEnabled || window.Settings.Paused ||
               window.Settings.Rules.Count==0 || list.Length==0){watch.Reset();return;}
            Native.Point cursor;
            if(!Native.GetPhysicalCursorPos(out cursor)){watch.Reset();return;}
            bool blocked=false;
            foreach(var d in list) {
                if(d.Hit(cursor.X,cursor.Y,true)<0)continue;
                blocked=Native.Blocked(d,window.Settings.Avoid);
                break;
            }
            watch.Sample(ms,cursor.X,cursor.Y,blocked);
        }
        public void Dispose() {
            if(disposed)return;
            disposed=true;timer.Stop();watch.Reset();
            tray.Visible=false;tray.Dispose();menu.Dispose();icon.Dispose();
        }
    }
    internal static class Program {
        [STAThread] static void Main() {
            bool first;
            using(var mutex=new Mutex(true,@"Local\LXCornerBirch-0F5BA01C",out first)) {
                string path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LXCornerBirch","settings.xml");
                var app=new Application();
                var board=new Board(path);
                if(!first){MessageBox.Show(board.L("busy"),board.Title);return;}
                using(var session=new Session(board,Native.Displays,Native.Perform))app.Run(board);
            }
        }
    }
}
