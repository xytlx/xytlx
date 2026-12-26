using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

partial class Checks
{
    // A separate, never switched-to desktop. Observe only our own process.
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct Startup
    {
        internal int Size;
        internal string Reserved, Desktop, Title;
        internal int X,Y,Width,Height,Cols,Rows,Fill,Flags;
        internal short Show,Length;
        internal IntPtr More, Input, Output, Error;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct ProcessInfo { internal IntPtr Process, Thread; internal uint Id, ThreadId; }
    delegate bool WindowVisitor(IntPtr window, IntPtr unused);
    [DllImport("user32.dll",CharSet=CharSet.Unicode, SetLastError=true)]
    static extern IntPtr CreateDesktop(string name, IntPtr device, IntPtr mode, int flags, uint access, IntPtr sa);
    [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr desktop);
    [DllImport("user32.dll")] static extern bool EnumDesktopWindows(IntPtr desktop,WindowVisitor callback,IntPtr extra);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint id);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window,StringBuilder text,int max);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window,uint msg,IntPtr w,IntPtr l);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern bool CreateProcess(string file,StringBuilder cmd,IntPtr a,IntPtr b,bool inherit,uint flags,
        IntPtr env,string cwd,ref Startup startup,out ProcessInfo info);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr handle,uint ms);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr handle,uint exit);
    static void Launch()
    {
        string name = "GapTest"+Guid.NewGuid().ToString("N");
        IntPtr desktop = CreateDesktop(name,IntPtr.Zero,IntPtr.Zero,0,0x1ff,IntPtr.Zero);
        if (desktop==IntPtr.Zero) throw new System.ComponentModel.Win32Exception();
        try {
            var start = new Startup { Size=Marshal.SizeOf(typeof(Startup)), Desktop=name };
            ProcessInfo child;
            string path = Path.Combine(root,"LXGapFerry.exe");
            if (!CreateProcess(path,new StringBuilder("\""+path+"\" --session-only"),IntPtr.Zero,IntPtr.Zero,false,
                0,IntPtr.Zero,root,ref start,out child)) throw new System.ComponentModel.Win32Exception();
            try {
                IntPtr found = IntPtr.Zero;
                for (int attempt=0;attempt<160 && found==IntPtr.Zero;attempt++) {
                    if (WaitForSingleObject(child.Process,100)==0) break;
                    EnumDesktopWindows(desktop,delegate(IntPtr h,IntPtr ignored) {
                        uint pid;
                        GetWindowThreadProcessId(h,out pid);
                        if (pid != child.Id || !IsWindowVisible(h)) return true;
                        var title = new StringBuilder(64);
                        GetWindowText(h,title,title.Capacity);
                        if (title.ToString() != "LXGapFerry") return true;
                        found=h;
                        return false;
                    },IntPtr.Zero);
                }
                Check(found!=IntPtr.Zero,"standalone window on private desktop");
                Check(PostMessage(found,0x10,IntPtr.Zero,IntPtr.Zero) &&
                    WaitForSingleObject(child.Process,8000)==0,"private window closes normally");
            } finally {
                if (WaitForSingleObject(child.Process,0)==258) {
                    TerminateProcess(child.Process,1);
                    WaitForSingleObject(child.Process,3000);
                }
                CloseHandle(child.Thread);
                CloseHandle(child.Process);
            }
        } finally { CloseDesktop(desktop); }
    }
}
