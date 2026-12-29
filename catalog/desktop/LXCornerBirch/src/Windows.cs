using System;
using System.Linq;
using System.IO;
using System.Reflection;
using System.Text;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Runtime.InteropServices;

namespace Birch {
    internal sealed class Watch {
        readonly Prefs prefs;
        readonly Action<Rule> run;
        readonly Gate gate=new Gate();
        Display[] screens=new Display[0];
        public Watch(Prefs prefs, Action<Rule> run) {this.prefs=prefs;this.run=run;}
        public void Layout(Display[] items) {screens=items;Reset();}
        public void Reset(){gate.Reset();}
        public void Sample(long ms,int x,int y,bool blocked) {
            if(prefs.Paused || blocked){Reset();return;}
            foreach(var d in screens) {
                if(d.Hit(x,y,true)<0) continue;
                int i=d.Hit(x,y);
                string key=i<0?null:d.Key(i);
                Rule rule=key==null?null:prefs.Get(key);
                if(rule!=null && rule.Kind==ActionKind.None)key=null;
                if(gate.Visit(ms,key,true,false,prefs.Delay,prefs.Cooldown))run(rule);
                return;
            }
            gate.Visit(ms,null,false,false,0,0);
        }
    }
    internal static class Native {
        [StructLayout(LayoutKind.Sequential)] internal struct Point { public int X,Y; }
        [StructLayout(LayoutKind.Sequential)] struct Rect {public int X,Y,R,B;}
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
        struct MonitorInfo {
            public int Size;
            public Rect Bounds,Work;
            public int Flags;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string Name;
        }
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
        struct Device {
            public int Size;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string Name;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string Text;
            public int Flags;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string Id;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string Key;
        }
        delegate bool EnumProc(IntPtr screen,IntPtr dc,IntPtr rect,IntPtr arg);
        [DllImport("user32")] static extern bool EnumDisplayMonitors(IntPtr dc,IntPtr clip,EnumProc callback,IntPtr arg);
        [DllImport("user32",CharSet=CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr display,ref MonitorInfo info);
        [DllImport("user32",CharSet=CharSet.Unicode)] static extern bool EnumDisplayDevices(string name,int index,ref Device device,int flags);
        [DllImport("shcore")] static extern int GetDpiForMonitor(IntPtr display,int type,out uint dx,out uint dy);
        [DllImport("user32")] internal static extern bool GetPhysicalCursorPos(out Point point);
        [DllImport("user32")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32")] static extern bool GetWindowRect(IntPtr window,out Rect rect);
        [DllImport("user32",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window,StringBuilder name,int length);
        [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr window,int attr,out Rect rect,int size);
        [DllImport("user32")] static extern short GetKeyState(int key);

        public static Display[] Displays() {
            var list=new List<Display>();
            bool ok=EnumDisplayMonitors(IntPtr.Zero,IntPtr.Zero,delegate(IntPtr h,IntPtr dc,IntPtr ptr,IntPtr data){
                var info=new MonitorInfo{Size=Marshal.SizeOf(typeof(MonitorInfo))};
                if(!GetMonitorInfo(h,ref info))return false;
                var ids=new List<string>();
                for(int i=0;i<64;i++) {
                    var dev=new Device{Size=Marshal.SizeOf(typeof(Device))};
                    if(!EnumDisplayDevices(info.Name,i,ref dev,1))break;
                    if((dev.Flags&1)!=0 && !String.IsNullOrEmpty(dev.Id)) ids.Add(dev.Id.ToUpperInvariant());
                }
                if(ids.Count==0)return false;
                ids.Sort(StringComparer.Ordinal);
                string id;
                using(var hash=SHA256.Create())
                    id=BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(String.Join("|",ids)))).Replace("-","");
                uint dx,dy;
                if(GetDpiForMonitor(h,0,out dx,out dy)!=0)dx=96;
                Rect a=info.Bounds;
                list.Add(new Display(id,a.X,a.Y,a.R-a.X,a.B-a.Y,(int)dx,(info.Flags&1)!=0));
                return true;
            },IntPtr.Zero);
            if(!ok || list.Count==0 || list.Select(d=>d.Id).Distinct().Count()!=list.Count)
                throw new InvalidOperationException("Display identity unavailable");
            return list.OrderByDescending(d=>d.Main).ThenBy(d=>d.X).ThenBy(d=>d.Y).ToArray();
        }
        public static bool Blocked(Display screen,bool avoid) {
            if(GetKeyState(1)<0 || GetKeyState(2)<0 || GetKeyState(4)<0)return true;
            if(!avoid)return false;
            IntPtr w=GetForegroundWindow();
            if(w==IntPtr.Zero)return true;
            var name=new StringBuilder(128);
            if(GetClassName(w,name,name.Capacity)==0)return true;
            if(name.ToString()=="WorkerW" || name.ToString()=="Progman")return false;
            Rect r;
            if(DwmGetWindowAttribute(w,9,out r,16)!=0 && !GetWindowRect(w,out r))return true;
            return screen.Covered(r.X,r.Y,r.R,r.B);
        }
        internal const string TaskView="shell:::{3080F90E-D7AD-11D9-BD98-0000947B0257}";
        internal static bool Resolve(Rule rule,out string method,out object[] args) {
            method=null;
            args=null;
            switch(rule.Kind) {
                case ActionKind.Desktop: method="ToggleDesktop";args=new object[0];break;
                case ActionKind.Tasks: method="Open";args=new object[]{TaskView};break;
                case ActionKind.Folder:
                    if(!Folders.Valid(rule.Path))return false;
                    method="Open";args=new object[]{rule.Path};break;
                default:return false;
            }
            return true;
        }
        public static bool Perform(Rule rule) {
            string method;
            object[] args;
            if(!Resolve(rule,out method,out args))return false;
            object shell=null;
            try {
                Type type=Type.GetTypeFromProgID("Shell.Application",true);
                shell=Activator.CreateInstance(type);
                type.InvokeMember(method,BindingFlags.InvokeMethod,null,shell,args);
                return true;
            } catch(Exception) {return false;}
            finally {if(shell!=null)Marshal.ReleaseComObject(shell);}
        }
    }
}
