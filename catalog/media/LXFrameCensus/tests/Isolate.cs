using System;
using System.IO;
using System.Runtime.InteropServices;
using System.ComponentModel;

// Use a new, never activated desktop. No input is sent to the interactive desktop.
public static class PrivateRun
{
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct Startup
    {
        public int size;
        public string reserved, desktop, title;
        public int x, y, width, height, cols, rows, attr, flags;
        public short show, length;
        public IntPtr data, stdin, stdout, stderr;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct Handles { public IntPtr process, thread; public int pid, tid; }

    [DllImport("user32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern IntPtr CreateDesktop(string name, IntPtr device, IntPtr mode, int flags, int access, IntPtr attributes);
    [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr handle);
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern bool CreateProcess(string executable, IntPtr command, IntPtr sa, IntPtr ta, bool inherit,
        int flags, IntPtr env, string cwd, ref Startup startup, out Handles handles);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr handle, uint timeout);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr handle, out int code);
    [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr handle, int code);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

    [DllImport("kernel32.dll", SetLastError=true)] static extern IntPtr CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32.dll", SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll", SetLastError=true)] static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32.dll")] static extern bool TerminateJobObject(IntPtr job, uint code);

    public static int Run(string dir)
    {
        var startup = new Startup { size = Marshal.SizeOf(typeof(Startup)), desktop = "Frames" + Guid.NewGuid().ToString("N") };
        var zero = IntPtr.Zero;
        IntPtr desk = CreateDesktop(startup.desktop, zero, zero, 0, 0x1ff, zero);
        if (desk == zero) throw new Win32Exception();
        Handles child = new Handles();
        // Keep helpers started by this private test process within its own job.
        var job = CreateJobObject(zero, null);
        try
        {
            if (job == zero) throw new Win32Exception();
            if (!CreateProcess(Path.Combine(dir,"Check.exe"), zero, zero, zero, false, 4, zero, dir, ref startup, out child))
                throw new Win32Exception();
            if (!AssignProcessToJobObject(job,child.process) || ResumeThread(child.thread)==0xffffffff)
            {
                var error=new Win32Exception();
                TerminateProcess(child.process,1);
                throw error;
            }
            if (WaitForSingleObject(child.process, 120000) != 0)
            {
                TerminateProcess(child.process, 124);
                WaitForSingleObject(child.process, 5000);
                throw new TimeoutException("Private checks timed out");
            }
            int result;
            if (!GetExitCodeProcess(child.process, out result)) throw new Win32Exception();
            return result;
        }
        finally
        {
            if (job != zero)
            {
                TerminateJobObject(job,0);
                CloseHandle(job);
            }
            if (child.thread != zero) CloseHandle(child.thread);
            if (child.process != zero) CloseHandle(child.process);
            CloseDesktop(desk);
        }
    }
}
