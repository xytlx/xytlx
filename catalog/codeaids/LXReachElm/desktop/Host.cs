using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Reflection;
using System.Text;
using System.Windows;
using System.Windows.Markup;
using System.Web.Script.Serialization;

[assembly:AssemblyTitle("LXReachElm")]
[assembly:AssemblyVersion("0.1.0.0")]
[assembly:AssemblyCompany("xytlx")]

internal static class Host
{
    internal static JavaScriptSerializer Json() {
        return new JavaScriptSerializer { MaxJsonLength = 80000000 };
    }
    internal static Stream Resource(string name) {
        return Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
    }
    internal static string Text(string name) {
        using (var reader = new StreamReader(Resource(name))) return reader.ReadToEnd();
    }

    static string Quote(string path) {
        if (path.Contains("\"")) throw new ArgumentException();
        return "\"" + path + new string('\\', path.Length - path.TrimEnd('\\').Length) + "\"";
    }
    internal static string Invoke(string input, string[] args)
    {
        bool server = args != null;
        string dir = Path.Combine(Path.GetTempPath(), "LXReachElm-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        var files = new System.Collections.Generic.List<string>();
        try {
            using (var zip = new ZipArchive(Resource("engine"))) {
                foreach (var file in zip.Entries) {
                    string path = Path.Combine(dir, file.Name);
                    file.ExtractToFile(path);
                    files.Add(path);
                }
            }
            string options = server ? string.Join(" ", Array.ConvertAll(args, Quote)) : "--desktop";
            var info = new ProcessStartInfo(Path.Combine(dir,"python.exe"), "-I -S -B -X utf8 bridge.py " + options) {
                WorkingDirectory = dir, UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardInput = true, RedirectStandardOutput = true,
                StandardOutputEncoding = new UTF8Encoding(false)
            };
            using (var process = Process.Start(info)) {
                if (server) {
                    var stream = Console.OpenStandardInput();
                    var task = Task.Run(() => {
                        try {
                            var pipe=process.StandardInput.BaseStream;
                            var buffer=new byte[16384];
                            int read;
                            while ((read=stream.Read(buffer,0,buffer.Length))>0) {
                                pipe.Write(buffer,0,read);
                                pipe.Flush();
                            }
                        }
                        finally { process.StandardInput.Close(); }
                    });
                    process.StandardOutput.BaseStream.CopyTo(Console.OpenStandardOutput());
                    process.WaitForExit();
                    task.Wait();
                    return null;
                }
                var bytes = Encoding.UTF8.GetBytes(input + "\n");
                process.StandardInput.BaseStream.Write(bytes, 0, bytes.Length);
                process.StandardInput.Close();
                var result = process.StandardOutput.ReadToEnd();
                process.WaitForExit();
                if (process.ExitCode != 0) throw new IOException();
                return result;
            }
        } finally {
            foreach (string file in files) try { File.Delete(file); } catch (IOException) { }
            try { Directory.Delete(dir); } catch (IOException) { }
        }
    }

    [STAThread]
    public static int Main(string[] args) {
        bool mcp = args.Length > 0 && args[0] == "--mcp";
        try {
            if (mcp) {
                if (args.Length < 2) return 2;
                Invoke(null, args);
                return 0;
            }
            var app = new Application();
            var window = (Window)XamlReader.Parse(Text("layout"));
            new Workspace(window, args);
            return app.Run(window);
        } catch (Exception ex) {
            if (!mcp) MessageBox.Show(ex.GetBaseException().Message,"LXReachElm");
            return 1;
        }
    }
}

