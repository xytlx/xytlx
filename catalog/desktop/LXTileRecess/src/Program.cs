using System;
using System.IO;
using System.Threading;
using System.Windows;
using System.Reflection;
using System.Runtime.Versioning;

[assembly: AssemblyTitle("LXTileRecess")]
[assembly: AssemblyProduct("LXTileRecess")]
[assembly: AssemblyCopyright("Copyright (c) 2026 xytlx")]
[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyFileVersion("0.1.1.0")]
[assembly: AssemblyInformationalVersion("0.1.1")]
[assembly: TargetFramework(".NETFramework,Version=v4.8")]

namespace Tile {
    static class Program {
        [STAThread] static int Main(){
            string dir=Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA") ??
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LXTileRecess");
            bool first;
            using(var gate=new Mutex(true,@"Local\LXTileRecess.Run",out first)){
                try {
                    if(!first){
                        MessageBox.Show(new Words(dir).T("other"),"LXTileRecess");
                        return 0;
                    }
                    var app=new Application();
                    return app.Run(new Shell(dir));
                } catch {
                    MessageBox.Show(new Words(dir).T("error"),"LXTileRecess");
                    return 1;
                } finally {if(first)gate.ReleaseMutex();}
            }
        }
    }
}
