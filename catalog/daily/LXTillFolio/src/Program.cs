using System;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Media.Imaging;

[assembly: AssemblyTitle("LXTillFolio")]
[assembly: AssemblyProduct("LXTillFolio")]
[assembly: AssemblyCompany("xytlx")]
[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyFileVersion("0.1.1.0")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
namespace Till
{
    public static class Program
    {
        [STAThread]
        public static void Main() {
            var app=new Application();
            string local=Environment.GetEnvironmentVariable("LOCALAPPDATA");
            var desk=new Desk(!Engine.Local(local)?"":Path.Combine(local,"LXTillFolio","language.txt"));
            var bounds=SystemParameters.WorkArea;
            var window=new Window{Title="LXTillFolio",Content=desk,MinWidth=655,MinHeight=390,
                Width=Math.Min(1160,bounds.Width),Height=Math.Min(790,bounds.Height),
                WindowStartupLocation=WindowStartupLocation.CenterScreen};
            using(var stream=Desk.Resource("icon"))
                window.Icon=BitmapFrame.Create(stream,BitmapCreateOptions.None,BitmapCacheOption.OnLoad);
            window.Closing+=(s,e)=>{
                if(desk.Working || (desk.Dirty && !desk.Ask("Close and discard unsaved edits?","关闭并放弃未保存的修改？")))e.Cancel=true;
            };
            app.Run(window);
        }
    }
}
