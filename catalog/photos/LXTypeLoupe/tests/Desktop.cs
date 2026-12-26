using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Threading;

public static class PrivateDesk
{
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct Startup {
        public int cb;
        public string reserved, desktop, title;
        public int x,y,w,h,cx,cy,attr,flags;
        public short show, pad;
        public IntPtr reserved2,input,output,error;
    }
    struct Proc { public IntPtr process,thread; public uint pid,tid; }
    delegate bool Visit(IntPtr w,IntPtr unused);
    [DllImport("user32",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern IntPtr CreateDesktop(string id,IntPtr dev,IntPtr mode,int flags,int rights,IntPtr attr);
    [DllImport("user32")] static extern bool CloseDesktop(IntPtr desk);
    [DllImport("user32")] static extern bool EnumDesktopWindows(IntPtr d,Visit fn,IntPtr unused);
    [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr w,out uint pid);
    [DllImport("user32")] static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32")] static extern bool PostMessage(IntPtr w,int m,IntPtr a,IntPtr b);
    [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern bool CreateProcess(string app,string cmd,IntPtr a,IntPtr b,bool inherit,int flags,IntPtr env,string cwd,ref Startup start,out Proc info);
    [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr h,int ms);
    [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr h,out int code);
    [DllImport("kernel32")] static extern bool TerminateProcess(IntPtr h,int code);

    public static int Run(string dir,string subject,string checks) {
        string id="Loupe"+Guid.NewGuid().ToString("N");
        IntPtr z=IntPtr.Zero, desk=CreateDesktop(id,z,z,0,0x1ff,z);
        if(desk==z) throw new Win32Exception();
        try {
            Startup start=new Startup { cb=Marshal.SizeOf(typeof(Startup)), desktop=id };
            foreach(string app in new[]{subject,checks}) {
                Proc p;
                if(!CreateProcess(app,null,z,z,false,0,z,dir,ref start,out p)) throw new Win32Exception();
                try {
                    if(app==subject) {
                        IntPtr visible=z;
                        for(int i=0;i<150 && visible==z;i++) {
                            Thread.Sleep(100);
                            EnumDesktopWindows(desk,delegate(IntPtr w,IntPtr arg) {
                                uint pid; GetWindowThreadProcessId(w,out pid);
                                if(pid==p.pid && IsWindowVisible(w)) visible=w;
                                return true;
                            },z);
                        }
                        if(visible==z || !PostMessage(visible,16,z,z)) throw new Exception("Startup failed");
                    }
                    if(WaitForSingleObject(p.process,120000)!=0) throw new TimeoutException();
                    int code;
                    if(!GetExitCodeProcess(p.process,out code)) throw new Win32Exception();
                    if(code!=0) return code;
                } finally {
                    if(WaitForSingleObject(p.process,0)==258) {
                        TerminateProcess(p.process,1);
                        WaitForSingleObject(p.process,5000);
                    }
                    CloseHandle(p.thread); CloseHandle(p.process);
                }
            }
            return 0;
        } finally { CloseDesktop(desk); }
    }
}
