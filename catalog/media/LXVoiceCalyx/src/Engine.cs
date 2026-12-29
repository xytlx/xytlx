using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Diagnostics;
using System.Threading;
using System.Text.RegularExpressions;
using System.Collections.Generic;

public static class Engine {
    public const string Small="ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb";
    public const string Base="60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe";
    static string Verify(FileStream f) {
        if(f.Length!=147951465 && f.Length!=190085487)throw new InvalidDataException();
        var hash=Audio.Digest(f);
        if(hash==Small)return "Small Q5";
        if(hash==Base)return "Base";
        throw new InvalidDataException();
    }
    public static string CheckModel(string model) {
        if(!Audio.Local(model))throw new InvalidDataException();
        using(var f=File.OpenRead(model))return Verify(f);
    }
    public static List<Cue> Run(string dir,string model,Audio clip,string language,Action<int> progress,CancellationToken token) {
        if(clip.Silent)throw new InvalidDataException("silent");
        if(!Audio.Local(model) || !(language=="zh" || language=="en" || language=="auto"))throw new InvalidDataException();
        string temp=Path.Combine(Path.GetTempPath(),"LXV-"+Guid.NewGuid().ToString("N"));
        using(var f=File.OpenRead(model)) {
            Verify(f);
            token.ThrowIfCancellationRequested();
            Directory.CreateDirectory(temp);
            try {
                var wave=Path.Combine(temp,"input.wav");var prefix=Path.Combine(temp,"phrases");
                clip.Save(wave);
                var start=new ProcessStartInfo(Path.Combine(dir,"whisper-cli.exe"),
                    "-ng -t 3 -bs 3 -bo 3 -pp -osrt -l "+language+" -m \""+model+"\" -f \""+wave+"\" -of \""+prefix+"\"") {
                    UseShellExecute=false, CreateNoWindow=true, WorkingDirectory=dir,
                    RedirectStandardOutput=true, RedirectStandardError=true
                };
                start.EnvironmentVariables.Remove("GGML_BACKEND_PATH");
                start.EnvironmentVariables["OMP_NUM_THREADS"]="3";
                using(var p=new Process{StartInfo=start}) {
                    p.ErrorDataReceived+=(s,e)=>{
                        var m=Regex.Match(e.Data??"",@"progress\s*=\s*(\d+)%");
                        if(m.Success)progress(Math.Min(99,int.Parse(m.Groups[1].Value)));
                    };
                    p.Start();
                    try {
                        p.BeginErrorReadLine();p.BeginOutputReadLine();
                        while(!p.WaitForExit(80))token.ThrowIfCancellationRequested();
                        p.WaitForExit();token.ThrowIfCancellationRequested();
                        if(p.ExitCode!=0 || !File.Exists(prefix+".srt"))throw new IOException();
                    } finally {if(!p.HasExited){p.Kill();p.WaitForExit();}}
                }
                var captions=File.ReadAllText(prefix+".srt",Encoding.UTF8);
                if(string.IsNullOrWhiteSpace(captions))throw new InvalidDataException("silent");
                return Doc.Parse(captions,clip.Duration,true);
            } finally {Directory.Delete(temp,true);}
        }
    }
}
