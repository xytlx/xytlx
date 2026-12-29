using System;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Media.Imaging;
using System.Windows.Markup;
using System.Windows.Media;
using System.Runtime.Versioning;

[assembly: AssemblyTitle("LXShotMeridian")]
[assembly: AssemblyDescription("Read-only photo clock comparison")]
[assembly: AssemblyCompany("xytlx")]
[assembly: AssemblyCopyright("Copyright 2026 xytlx")]
[assembly: AssemblyVersion("0.1.1.0")]
[assembly: AssemblyFileVersion("0.1.1.0")]
[assembly: TargetFramework(".NETFramework,Version=v4.8")]

namespace LXShotMeridian
{
    public static class App
    {
        internal static BitmapFrame Icon()
        {
            using (var input=typeof(App).Assembly.GetManifestResourceStream("clock.ico"))
                return new IconBitmapDecoder(input,BitmapCreateOptions.PreservePixelFormat,BitmapCacheOption.OnLoad).Frames[4];
        }
        public static Window CreateWindow(string preference)
        {
            var main=new Window {
                Icon=Icon(), WindowStartupLocation=WindowStartupLocation.CenterScreen,
                Width=Math.Min(1120,SystemParameters.WorkArea.Width), Height=Math.Min(870,SystemParameters.WorkArea.Height),
                MinWidth=640, MinHeight=400, Background=Brushes.White
            };
            var desk=new Desk(preference);
            desk.LanguageChanged=delegate { main.Title="LXShotMeridian  ·  "+(desk.Zh?"照片时区错位诊断":"Photo time comparison"); };
            desk.LanguageChanged();
            main.Content=desk;
            return main;
        }
        [STAThread] public static void Main()
        {
            var app=new Application();
            string local=Environment.GetEnvironmentVariable("LOCALAPPDATA");
            if (string.IsNullOrWhiteSpace(local)) local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var pref=Path.Combine(local,"LXShotMeridian","language.txt");
            app.Run(CreateWindow(pref));
        }
    }
}
