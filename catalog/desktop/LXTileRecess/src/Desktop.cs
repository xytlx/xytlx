using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace Tile {
    public sealed class Desktop : IDesk {
        const string Marker="LXTileRecess.0.1.Selection";
        const int WS_CHILD=0x40000000, WS_CAPTION=0x00C00000, WS_THICKFRAME=0x40000;
        const int WS_EX_TOOLWINDOW=128, WS_EX_NOACTIVATE=0x8000000, WS_EX_TOPMOST=8;
        const uint SWP_NOZORDER=4, SWP_NOACTIVATE=16, SWP_NOOWNERZORDER=512, SWP_ASYNCWINDOWPOS=0x4000;
        const int SW_SHOWMINNOACTIVE=7, WPF_ASYNCWINDOWPLACEMENT=4;
        static readonly int Self=Process.GetCurrentProcess().Id;
        [StructLayout(LayoutKind.Sequential)]
        struct Edges {
            public int L,T,R,B;
            public Rectangle Rect {get{return Rectangle.FromLTRB(L,T,R,B);}}
            public Edges(Rectangle r){L=r.Left;T=r.Top;R=r.Right;B=r.Bottom;}
        }
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
        struct Info {
            public int size;
            public Edges bounds,work;
            public int flags;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string device;
        }
        [StructLayout(LayoutKind.Sequential)]
        struct Placement {
            public int size,flags,show,minX,minY,maxX,maxY;
            public Edges normal;
        }
        delegate bool MonitorProc(IntPtr monitor,IntPtr dc,IntPtr rect,IntPtr data);
        delegate bool WindowProc(IntPtr h,IntPtr data);
        [DllImport("user32")]static extern bool EnumDisplayMonitors(IntPtr dc,IntPtr clip,MonitorProc cb,IntPtr data);
        [DllImport("user32",CharSet=CharSet.Unicode)]static extern bool GetMonitorInfo(IntPtr m,ref Info i);
        [DllImport("shcore")]static extern int GetDpiForMonitor(IntPtr m,int type,out uint x,out uint y);
        [DllImport("user32")]static extern bool EnumWindows(WindowProc cb,IntPtr data);
        [DllImport("user32")]static extern bool IsWindow(IntPtr h);
        [DllImport("user32")]static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32")]static extern bool IsWindowEnabled(IntPtr h);
        [DllImport("user32")]static extern bool IsZoomed(IntPtr h);
        [DllImport("user32")]static extern bool IsIconic(IntPtr h);
        [DllImport("user32")]static extern bool IsHungAppWindow(IntPtr h);
        [DllImport("user32")]static extern IntPtr GetWindow(IntPtr h,int cmd);
        [DllImport("user32")]static extern int GetWindowLongW(IntPtr h,int key);
        [DllImport("user32")]static extern int GetWindowThreadProcessId(IntPtr h,out int pid);
        [DllImport("user32")]static extern IntPtr GetForegroundWindow();
        [DllImport("user32",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder b,int cap);
        [DllImport("user32",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr h,StringBuilder b,int cap);
        [DllImport("user32",CharSet=CharSet.Unicode)]static extern IntPtr GetProp(IntPtr h,string key);
        [DllImport("user32",CharSet=CharSet.Unicode)]static extern bool SetProp(IntPtr h,string key,IntPtr val);
        [DllImport("user32",CharSet=CharSet.Unicode)]static extern IntPtr RemoveProp(IntPtr h,string key);
        [DllImport("dwmapi")]static extern int DwmGetWindowAttribute(IntPtr h,int id,out int val,int size);
        [DllImport("user32")]static extern bool GetWindowRect(IntPtr h,out Edges e);
        [DllImport("user32")]static extern bool GetWindowPlacement(IntPtr h,ref Placement p);
        [DllImport("user32")]static extern bool SetWindowPlacement(IntPtr h,ref Placement p);
        [DllImport("user32")]static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
        [DllImport("user32")]static extern IntPtr MonitorFromWindow(IntPtr h,int flags);
        [DllImport("kernel32")]static extern IntPtr OpenProcess(int access,bool inherit,int id);
        [DllImport("kernel32")]static extern bool GetProcessTimes(IntPtr p,out long born,out long exit,out long kernel,out long user);
        [DllImport("kernel32")]static extern bool CloseHandle(IntPtr p);

        static Display Screen(IntPtr h){
            Info info=new Info{size=Marshal.SizeOf(typeof(Info))};
            if(!GetMonitorInfo(h,ref info) || info.work.Rect.Width<=0 || info.work.Rect.Height<=0)
                throw new InvalidOperationException();
            uint x,y;
            int dpi=GetDpiForMonitor(h,0,out x,out y)==0?(int)x:96;
            return new Display(info.device,info.bounds.Rect,info.work.Rect,dpi);
        }
        public List<Display> Screens(){
            var a=new List<Display>();
            if(!EnumDisplayMonitors(IntPtr.Zero,IntPtr.Zero,delegate(IntPtr h,IntPtr dc,IntPtr r,IntPtr p){
                try {a.Add(Screen(h));return true;}catch{return false;}
            },IntPtr.Zero))a.Clear();
            a.Sort((x,y)=>string.CompareOrdinal(x.Id,y.Id));
            return a;
        }
        static long Birth(int pid){
            IntPtr p=OpenProcess(0x1000,false,pid);
            if(p==IntPtr.Zero)return 0;
            try{long born,e,k,u;return GetProcessTimes(p,out born,out e,out k,out u)?born:0;}
            finally{CloseHandle(p);}
        }
        static bool Ordinary(IntPtr h){
            if(!IsWindowVisible(h) || !IsWindowEnabled(h) || IsZoomed(h) || GetWindow(h,4)!=IntPtr.Zero)return false;
            int style=GetWindowLongW(h,-16), ex=GetWindowLongW(h,-20);
            if((style&(WS_CHILD|WS_CAPTION|WS_THICKFRAME))!=(WS_CAPTION|WS_THICKFRAME)
              || (ex&(WS_EX_TOOLWINDOW|WS_EX_NOACTIVATE|WS_EX_TOPMOST))!=0 || IsHungAppWindow(h))return false;
            int cloaked;
            if(DwmGetWindowAttribute(h,14,out cloaked,4)==0 && cloaked!=0)return false;
            var cls=new StringBuilder(256);GetClassName(h,cls,cls.Capacity);
            switch(cls.ToString()){
                case "": case "#32770": case "Progman": case "WorkerW": case "Shell_TrayWnd":
                case "Windows.UI.Core.CoreWindow": return false;
            }
            return true;
        }
        static string Caption(IntPtr h){
            var s=new StringBuilder(1025);
            GetWindowText(h,s,s.Capacity);
            return s.ToString().Replace('\n',' ').Replace('\r',' ');
        }
        public List<Item> List(){
            var a=new List<Item>();
            EnumWindows(delegate(IntPtr h,IntPtr data){
                try{
                    int pid;
                    int t=GetWindowThreadProcessId(h,out pid);
                    if(pid==Self || t==0 || !Ordinary(h))return true;
                    string title=Caption(h);
                    if(string.IsNullOrWhiteSpace(title))return true;
                    long born=Birth(pid);
                    if(born==0)return true;
                    var i=new Item{Pid=pid,Thread=t,H=h.ToInt64(),Born=born,Title=title};
                    if(Geometry(i))a.Add(i);
                }catch{ /* A closing window may vanish during enumeration. */ }
                return true;
            },IntPtr.Zero);
            return a;
        }
        static bool Geometry(Item i){
            IntPtr h=(IntPtr)i.H;
            i.Mini=IsIconic(h);
            if(i.Mini){
                Placement p=new Placement{size=Marshal.SizeOf(typeof(Placement))};
                if(!GetWindowPlacement(h,ref p))return false;
                i.Box=Screen(MonitorFromWindow(h,2)).ToScreen(p.normal.Rect);
            }else{
                Edges r;if(!GetWindowRect(h,out r))return false;
                i.Box=r.Rect;
            }
            return i.Box.Width>0 && i.Box.Height>0;
        }
        public long Foreground(){return GetForegroundWindow().ToInt64();}
        static bool Identity(Item i){
            int pid;
            return GetWindowThreadProcessId((IntPtr)i.H,out pid)==i.Thread && pid==i.Pid &&
                pid!=Self && i.Born>0 && Birth(pid)==i.Born;
        }
        public bool Mark(Item i){
            IntPtr h=(IntPtr)i.H;
            if(!Identity(i) || !Ordinary(h) || Caption(h)!=i.Title || !Geometry(i))return false;
            i.Tag=BitConverter.ToInt64(Guid.NewGuid().ToByteArray(),0)&long.MaxValue;
            return i.Tag!=0 && SetProp(h,Marker,(IntPtr)i.Tag);
        }
        static bool Owned(Item i){return i.Tag!=0 && GetProp((IntPtr)i.H,Marker).ToInt64()==i.Tag && Identity(i);}
        public void Release(Item i){
            if(Owned(i))RemoveProp((IntPtr)i.H,Marker);
        }
        public State Read(Item i){
            IntPtr h=(IntPtr)i.H;
            if(!IsWindow(h))return State.Gone;
            if(!Owned(i))return IsWindow(h)?State.Replaced:State.Gone;
            if(!Ordinary(h) || !Geometry(i))return IsWindow(h)?State.Blocked:State.Gone;
            i.Title=Caption(h);
            return i.Mini?State.Mini:State.Normal;
        }
        public bool Move(Item i,Rectangle r,Display d,bool mini){
            IntPtr h=(IntPtr)i.H;
            if(!d.Work.Contains(r) || !Ordinary(h) || !Owned(i) || IsIconic(h)!=mini)return false;
            if(mini){
                Placement p=new Placement{size=Marshal.SizeOf(typeof(Placement))};
                if(!GetWindowPlacement(h,ref p))return false;
                p.flags=WPF_ASYNCWINDOWPLACEMENT;p.show=SW_SHOWMINNOACTIVE;
                p.normal=new Edges(d.ToWorkspace(r));
                if(!Owned(i) || !IsIconic(h) || !SetWindowPlacement(h,ref p))return false;
            }else{
                Edges latest;
                if(!GetWindowRect(h,out latest) || latest.Rect!=i.Box || !Owned(i))return false;
                if(!SetWindowPos(h,IntPtr.Zero,r.X,r.Y,r.Width,r.Height,
                    SWP_NOZORDER|SWP_NOACTIVATE|SWP_NOOWNERZORDER|SWP_ASYNCWINDOWPOS))return false;
            }
            var wait=Stopwatch.StartNew();
            do{
                Thread.Sleep(8);
                if(!Owned(i) || !Geometry(i) || i.Mini!=mini)return false;
                if(i.Box==r)return true;
            }while(wait.ElapsedMilliseconds<240);
            return true; // Session checks the final position, containment and foreground.
        }
    }
}
