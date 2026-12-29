using System;
using System.IO;
using System.Reflection;
using System.Windows;

[assembly: AssemblyTitle("LXFrameDipper")]
[assembly: AssemblyProduct("LXFrameDipper")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]
[assembly: AssemblyCopyright("Copyright (c) 2026 xytlx")]

namespace LX {
    static class Program {
        [STAThread]
        static void Main() {
            var app=new Application { ShutdownMode=ShutdownMode.OnMainWindowClose };
            System.Windows.Forms.Integration.WindowsFormsHost.EnableWindowsFormsInterop();
            var path=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LXFrameDipper","language");
            var editor=new Editor(path);
            app.Run(editor.Window);
        }
    }
}
