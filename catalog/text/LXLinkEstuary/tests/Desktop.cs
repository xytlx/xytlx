using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

// Launch the test runner on a fresh, never activated window station desktop.
public static class IsolatedDesktop
{
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct StartInfo {
        public int size;
        public string reserved, desktop, title;
        public int x, y, w, h, columns, rows, fill, flags;
        public short show, bytes;
        public IntPtr buffer, stdin, stdout, stderr;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Child { public IntPtr process, thread; public int pid, tid; }

    [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern IntPtr CreateDesktop(string name,IntPtr device,IntPtr mode,int flags,int access,IntPtr security);
    [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr handle);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern bool CreateProcess(string file,StringBuilder args,IntPtr pa,IntPtr ta,bool inherit,int flags,
        IntPtr env,string cwd,ref StartInfo start,out Child child);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr h,int ms);
    [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr h,int code);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr h,out int code);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

    delegate bool VisitWindow(IntPtr window,IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumDesktopWindows(IntPtr desktop,VisitWindow visit,IntPtr arg);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr handle,out int id);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder text,int max);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h,int message,IntPtr a,IntPtr b);

    static bool CloseMainWindow(IntPtr desk,int pid)
    {
        IntPtr target=IntPtr.Zero;
        for (int attempt=0;attempt<300 && target==IntPtr.Zero;attempt++) {
            EnumDesktopWindows(desk,delegate(IntPtr w,IntPtr arg) {
                int id;
                GetWindowThreadProcessId(w,out id);
                if (id!=pid || !IsWindowVisible(w)) return true;
                var title=new StringBuilder(160);
                GetWindowText(w,title,title.Capacity);
                if (title.ToString().Contains("LXLinkEstuary  ·  Markdown link checker")) target=w;
                return true;
            },IntPtr.Zero);
            System.Threading.Thread.Sleep(50);
        }
        return target!=IntPtr.Zero && PostMessage(target,0x10,IntPtr.Zero,IntPtr.Zero);
    }

    public static int Run(string exe,string directory,bool smoke)
    {
        var info=new StartInfo { desktop="LinkTest"+Guid.NewGuid().ToString("N"),size=Marshal.SizeOf(typeof(StartInfo)) };
        var desk=CreateDesktop(info.desktop,IntPtr.Zero,IntPtr.Zero,0,0x1ff,IntPtr.Zero);
        if (desk==IntPtr.Zero) throw new Win32Exception();
        try {
            Child child;
            if (!CreateProcess(exe,new StringBuilder("\""+exe+"\""),IntPtr.Zero,IntPtr.Zero,false,0,
                IntPtr.Zero,directory,ref info,out child)) throw new Win32Exception();
            try {
                if (smoke && !CloseMainWindow(desk,child.pid)) {
                    TerminateProcess(child.process,3);
                    throw new Exception("Standalone app did not show an English main window.");
                }
                if (WaitForSingleObject(child.process,120000)!=0) {
                    TerminateProcess(child.process,2);
                    throw new TimeoutException();
                }
                int code;
                if (!GetExitCodeProcess(child.process,out code)) throw new Win32Exception();
                return code;
            } finally { CloseHandle(child.thread); CloseHandle(child.process); }
        } finally { CloseDesktop(desk); }
    }
}
