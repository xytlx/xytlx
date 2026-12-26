using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

internal static class PrivateDesktop
{
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct Startup {
        public int size;
        public string reserved, desktop, title;
        public int x,y,w,h,cx,cy,attr,flags;
        public short show, length;
        public IntPtr data, stdin, stdout, stderr;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Child { public IntPtr process, thread; public int pid, tid; }
    delegate bool Visit(IntPtr hwnd,IntPtr data);
    [DllImport("user32", CharSet=CharSet.Unicode)] static extern IntPtr CreateDesktop(string name,IntPtr device,IntPtr mode,int flags,int access,IntPtr sa);
    [DllImport("user32")] static extern bool CloseDesktop(IntPtr desktop);
    [DllImport("user32")] static extern bool EnumDesktopWindows(IntPtr desktop,Visit visit,IntPtr data);
    [DllImport("user32")] static extern int GetWindowThreadProcessId(IntPtr hwnd,out int pid);
    [DllImport("user32")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd,StringBuilder text,int size);
    [DllImport("user32")] static extern bool PostMessage(IntPtr hwnd,int msg,IntPtr w,IntPtr l);
    [DllImport("user32")] static extern int WaitForInputIdle(IntPtr process,int timeout);
    [DllImport("kernel32", CharSet=CharSet.Unicode)] static extern bool CreateProcess(string file,StringBuilder args,IntPtr p,IntPtr t,bool inherit,int flags,IntPtr env,string cwd,ref Startup si,out Child child);
    [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32")] static extern int WaitForSingleObject(IntPtr h,int ms);
    [DllImport("kernel32")] static extern bool TerminateProcess(IntPtr h,int code);
    [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr h,out int code);
    public static void Launch(string exe,string temp)
    {
        var zero=IntPtr.Zero;
        string name="CardTest"+Guid.NewGuid().ToString("N");
        IntPtr desktop=CreateDesktop(name,zero,zero,0,0x1ff,zero);
        if (desktop==zero) throw new Exception("Cannot create private desktop");
        var si=new Startup {desktop=name,size=Marshal.SizeOf(typeof(Startup))};
        Child child=new Child();
        string local=Environment.GetEnvironmentVariable("LOCALAPPDATA");
        try {
            Environment.SetEnvironmentVariable("LOCALAPPDATA",temp);
            if (!CreateProcess(exe,new StringBuilder("\""+exe+"\""),zero,zero,false,0,zero,temp,ref si,out child))
                throw new Exception("Private launch failed");
            WaitForInputIdle(child.process,10000);
            bool found=false;
            for(int i=0;i<100 && !found;i++){
                EnumDesktopWindows(desktop,delegate(IntPtr h,IntPtr ignore) {
                    int pid;
                    GetWindowThreadProcessId(h,out pid);
                    if(pid==child.pid && IsWindowVisible(h)){
                        var title=new StringBuilder(200);
                        GetWindowText(h,title,200);
                        if(title.ToString().StartsWith("LXCardWeft")) {
                            found=PostMessage(h,0x10,zero,zero);
                            return false;
                        }
                    }
                    return true;
                },zero);
                System.Threading.Thread.Sleep(75);
            }
            int code;
            if(!found || WaitForSingleObject(child.process,6000)!=0 || !GetExitCodeProcess(child.process,out code) || code!=0)
                throw new Exception("Expected normal window open and close");
        } finally {
            Environment.SetEnvironmentVariable("LOCALAPPDATA",local);
            if(child.process!=zero){
                if(WaitForSingleObject(child.process,0)==258) {
                    TerminateProcess(child.process,1);
                    WaitForSingleObject(child.process,3000);
                }
                CloseHandle(child.thread);
                CloseHandle(child.process);
            }
            CloseDesktop(desktop);
        }
    }
}
