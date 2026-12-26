using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;

public static class FrameLab
{
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    struct Start {
        public int cb;
        public string reserved, desktop, title;
        public int x, y, w, h, cols, rows, attrs, flags;
        public short show, count;
        public IntPtr bytes, stdin, stdout, stderr;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct ProcessInfo { public IntPtr process, thread; public int pid, tid; }

    [DllImport("user32", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern IntPtr CreateDesktop(string name, IntPtr dev, IntPtr mode, int flags, uint access, IntPtr sa);
    [DllImport("user32")] static extern bool CloseDesktop(IntPtr h);
    [DllImport("kernel32", CharSet=CharSet.Unicode, SetLastError=true)]
    static extern bool CreateProcess(string app, StringBuilder command, IntPtr ps, IntPtr ts,
        bool inherit, int flags, IntPtr env, string cwd, ref Start startup, out ProcessInfo pi);
    [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr h, int ms);
    [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr h, out int exit);
    [DllImport("kernel32")] static extern bool TerminateProcess(IntPtr h, uint exit);
    [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);

    public static int Run(string root) {
        string name = "FrameLab" + Guid.NewGuid().ToString("N");
        IntPtr h = CreateDesktop(name, IntPtr.Zero, IntPtr.Zero, 0, 0x1ff, IntPtr.Zero);
        if (h == IntPtr.Zero) throw new Win32Exception();
        try {
            var si = new Start { cb=Marshal.SizeOf(typeof(Start)), desktop=name };
            ProcessInfo pi;
            var app = System.IO.Path.Combine(root, "Checks.exe");
            if (!CreateProcess(app, new StringBuilder("\""+app+"\" "+name), IntPtr.Zero, IntPtr.Zero,
                false, 0, IntPtr.Zero, root, ref si, out pi)) throw new Win32Exception();
            try {
                if (WaitForSingleObject(pi.process, 60000) != 0) {
                    TerminateProcess(pi.process, 90);
                    WaitForSingleObject(pi.process, 5000);
                    throw new TimeoutException();
                }
                int result;
                return GetExitCodeProcess(pi.process, out result) ? result : -1;
            } finally { CloseHandle(pi.thread); CloseHandle(pi.process); }
        } finally { CloseDesktop(h); }
    }
}
