using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.ComponentModel;
using System.Diagnostics;

public static class PrivateRun {
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct Startup {
        public int cb;
        public string reserved, desktop, title;
        public int x,y,w,h,cx,cy,attr,flags;
        public short show,extra;
        public IntPtr data,input,output,error;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Info { public IntPtr process, thread; public int pid,tid; }
    [DllImport("user32", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern IntPtr CreateDesktop(string name,IntPtr device,IntPtr mode,int flags,uint access,IntPtr sa);
    [DllImport("user32")] static extern bool CloseDesktop(IntPtr desk);
    [DllImport("user32")] static extern IntPtr GetThreadDesktop(uint thread);
    [DllImport("kernel32")] static extern uint GetCurrentThreadId();
    [DllImport("user32",CharSet=CharSet.Unicode)]
    static extern bool GetUserObjectInformation(IntPtr o,int info,StringBuilder buf,int len,out int used);
    [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern bool CreateProcess(string application,StringBuilder line,IntPtr pa,IntPtr ta,bool inherit,int flags,IntPtr env,string cwd,ref Startup start,out Info result);
    [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);

    [DllImport("kernel32", SetLastError=true)] static extern IntPtr CreateJobObject(IntPtr a,string name);
    [DllImport("kernel32", SetLastError=true)] static extern bool SetInformationJobObject(IntPtr job,int kind,IntPtr data,uint size);
    [DllImport("kernel32", SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr p);
    [DllImport("kernel32", SetLastError=true)] static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32")] static extern bool TerminateProcess(IntPtr p,uint code);
    // Only the newly created, suspended test host enters this private job.
    // Its descendants cannot outlive the disposable profile.
    static IntPtr job;
    static void InitJob(){
        job=CreateJobObject(IntPtr.Zero,null);
        if(job==IntPtr.Zero)throw new Win32Exception();
        const int size=144; // x64 JOBOBJECT_EXTENDED_LIMIT_INFORMATION
        IntPtr data=Marshal.AllocHGlobal(size);
        try{
            Marshal.Copy(new byte[size],0,data,size);
            Marshal.WriteInt32(data,16,0x2000); // JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
            if(!SetInformationJobObject(job,9,data,size))throw new Win32Exception();
        }finally{Marshal.FreeHGlobal(data);}
    }

    public static void Guard(string name) {
        int n;
        var b=new StringBuilder(128);
        if (!System.Text.RegularExpressions.Regex.IsMatch(name,"^TileCheck[a-f0-9]{32}$") ||
            !GetUserObjectInformation(GetThreadDesktop(GetCurrentThreadId()),2,b,256,out n) || b.ToString()!=name ||
            new DirectoryInfo(Environment.CurrentDirectory).Name!=name) throw new Exception("Private desktop required");
    }

    public static Process Child(string name,string exe,string mode,string root) {
        Startup s=new Startup();
        s.cb=Marshal.SizeOf(s);
        s.desktop=name;
        Info p;
        string file=Path.Combine(root,exe+".exe");
        if (!CreateProcess(file,new StringBuilder("\""+file+"\" "+mode),IntPtr.Zero,IntPtr.Zero,false,job==IntPtr.Zero?0:4,IntPtr.Zero,root,ref s,out p))
            throw new Win32Exception(Marshal.GetLastWin32Error());
        try {
            if(job!=IntPtr.Zero && (!AssignProcessToJobObject(job,p.process) || ResumeThread(p.thread)==uint.MaxValue)){
                int error=Marshal.GetLastWin32Error();
                TerminateProcess(p.process,1);throw new Win32Exception(error);
            }
            return Process.GetProcessById(p.pid);
        }
        finally {CloseHandle(p.thread); CloseHandle(p.process);}
    }

    [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr h,out int code);
    public static int Exit(IntPtr h) {
        int code;
        if(!GetExitCodeProcess(h,out code))throw new Win32Exception();
        return code;
    }
    public static int Launch(string root) {
        string name=new DirectoryInfo(root).Name;
        IntPtr desktop=CreateDesktop(name,IntPtr.Zero,IntPtr.Zero,0,0x1ff,IntPtr.Zero);
        if(desktop==IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());
        try {
            InitJob();
            using(var p=Child(name,"Checks",name,root)) {
                IntPtr handle=p.Handle;
                if(!p.WaitForExit(90000)){p.Kill();p.WaitForExit();throw new TimeoutException();}
                return Exit(handle);
            }
        } finally {
            if(job!=IntPtr.Zero)CloseHandle(job);
            CloseDesktop(desktop);
        }
    }
}
