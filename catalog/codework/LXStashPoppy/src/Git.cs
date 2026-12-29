using System;
using System.IO;
using System.Diagnostics;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Collections.Generic;

namespace LX {
    internal class Guard : Exception {
        internal string Detail;
        internal Guard(string key, string detail="") : base(key) { Detail=detail; }
        internal static void Need(bool ok, string key="unsupported", string detail="") {
            if (!ok) throw new Guard(key,detail);
        }
    }

    // Never search the working directory or run a shell. All child processes get
    // the same small environment, even when launched by another Git client.
    internal sealed class Git {
        internal static readonly UTF8Encoding Utf = new UTF8Encoding(false,true);
        internal readonly string Root, Dir, Exe;
        internal const int Limit=16*1024*1024;
        internal static string Find() {
            var dirs=new List<string> {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"Git","cmd"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","Git","cmd")
            };
            dirs.AddRange((Environment.GetEnvironmentVariable("PATH")??"").Split(';'));
            foreach(var d in dirs) {
                if (!Regex.IsMatch(d,@"^[a-zA-Z]:[\\/]")) continue;
                try {
                    string p=Path.GetFullPath(Path.Combine(d,"git.exe"));
                    if (new DriveInfo(p.Substring(0,3)).DriveType==DriveType.Fixed && File.Exists(p)) return p;
                } catch (Exception) { }
            }
            throw new Guard("git");
        }
        internal Git(string root,string git) {
            Guard.Need(Regex.IsMatch(root??"", @"^[a-zA-Z]:[\\/]"),"root");
            Root=Path.GetFullPath(root).TrimEnd('\\');
            Dir=Path.Combine(Root,".git");
            Guard.Need(Root.Length>3 && new DriveInfo(Root.Substring(0,3)).DriveType==DriveType.Fixed &&
                Directory.Exists(Dir) && File.Exists(Path.Combine(Dir,"config")), "root");
            Exe=Path.GetFullPath(git);
            Guard.Need(!Exe.StartsWith(Root+"\\",StringComparison.OrdinalIgnoreCase) &&
                Path.GetFileName(Exe).Equals("git.exe",StringComparison.OrdinalIgnoreCase) && File.Exists(Exe),"git");
        }
        internal static void Plain(string path) {
            for(string p=path; !string.IsNullOrEmpty(p); p=Path.GetDirectoryName(p)) {
                Guard.Need((File.GetAttributes(p)&FileAttributes.ReparsePoint)==0,"link",Path.GetFileName(p));
            }
        }
        internal string PathOf(string name) {
            Guard.Need(!string.IsNullOrEmpty(name) && name.Length<240 &&
                !Regex.IsMatch(name,@"[\\:*?""<>|\p{Cc}\p{Cf}]"),"path",name);
            foreach(string part in name.Split('/')) {
                Guard.Need(part.Length>0 && !part.EndsWith(".") && !part.EndsWith(" ") &&
                    !Regex.IsMatch(part,@"^(?:\.git|git~\d+|con|aux|prn|nul|com\d|lpt\d)(?:\.|$)",RegexOptions.IgnoreCase),
                    "path",name);
            }
            string path=Path.GetFullPath(Path.Combine(Root,name));
            Guard.Need(path.StartsWith(Root+"\\",StringComparison.OrdinalIgnoreCase) && path.Length<250,"path",name);
            return path;
        }

        internal void Validate() {
            Plain(Dir);
            foreach(var x in new[]{"config","index","HEAD","objects","refs","logs","logs/refs","refs/stash",
                                    "logs/refs/stash","info","packed-refs","objects/info","objects/pack"}) {
                var p=Path.Combine(Dir,x);
                if(File.Exists(p)||Directory.Exists(p)) Plain(p);
            }
            foreach(var x in new[]{"MERGE_HEAD","CHERRY_PICK_HEAD","REVERT_HEAD","rebase-merge","rebase-apply",
                    "sequencer","BISECT_START","config.worktree","objects/info/alternates","commondir","shallow",
                    "info/sparse-checkout","index.lock.old"}) {
                string p=Path.Combine(Dir,x);
                Guard.Need(!File.Exists(p)&&!Directory.Exists(p),"special",x);
            }
            Guard.Need(File.Exists(Path.Combine(Dir,"index")),"root");
            var stash=Path.Combine(Dir,"refs/stash");
            if(File.Exists(stash)) Guard.Need(Regex.IsMatch(File.ReadAllText(stash).Trim(),@"^[0-9a-f]{40}$"),"special");
            // Parse just this file, without following include paths, outside the repository.
            var keys=Text("config --file "+Quote(Path.Combine(Dir,"config"))+" --no-includes -z --list --name-only",true);
            foreach(var key in keys.Split(new[]{'\0'},StringSplitOptions.RemoveEmptyEntries)) {
                Guard.Need(Regex.IsMatch(key,@"^(?:core\.(?:repositoryformatversion|filemode|bare|logallrefupdates|symlinks|ignorecase|autocrlf|safecrlf|eol|longpaths|hookspath|quotepath|editor|pager|whitespace|protectntfs)|user\.(?:name|email|signingkey)|branch\..+\.(?:remote|merge|rebase|vscode-merge-base|description|pushremote)|remote\..+\.(?:url|fetch|pushurl|tagopt)|(?:push|pull|fetch|merge|rebase|init|color|credential|gui|commit|alias|diff|advice)\..+)$",RegexOptions.IgnoreCase) &&
                    !Regex.IsMatch(key,@"^(?:diff\.external|(?:diff|merge)\..+\.)",RegexOptions.IgnoreCase),"config",key);
            }
        }
        internal static string Quote(string s) {
            Guard.Need(!s.Contains("\"")&&!s.EndsWith("\\")&&!s.Contains("\0"),"name");
            return "\""+s+"\"";
        }
        static byte[] Read(Stream input) {
            var output=new MemoryStream(); var buffer=new byte[32768]; int n;
            bool large=false;
            while((n=input.Read(buffer,0,buffer.Length))!=0) {
                if(output.Length+n<=Limit) output.Write(buffer,0,n);
                else large=true;
            }
            Guard.Need(!large,"size");
            return output.ToArray();
        }
        internal byte[] Run(string args,byte[] input=null,string index=null,bool config=false) {
            string options="--no-pager --no-optional-locks --literal-pathspecs -c core.hooksPath=NUL "+
                "-c core.fsmonitor=false -c core.untrackedCache=false -c core.splitIndex=false "+
                "-c core.autocrlf=false -c core.safecrlf=false -c core.attributesFile=NUL "+
                "-c core.excludesFile=NUL -c core.preloadindex=false -c core.filemode=false "+
                "-c gc.auto=0 -c maintenance.auto=false -c commit.gpgSign=false -c protocol.allow=never "+
                "-c log.showSignature=false -c submodule.recurse=false ";
            var info=new ProcessStartInfo(Exe,options+args) {
                UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=Environment.SystemDirectory,
                RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true
            };
            var env=info.EnvironmentVariables; env.Clear();
            foreach(string k in new[]{"SystemRoot","WINDIR","TEMP","TMP","SystemDrive"})
                env[k]=Environment.GetEnvironmentVariable(k);
            env["PATH"]=Path.GetDirectoryName(Exe)+";"+Environment.SystemDirectory;
            env["GIT_CONFIG_GLOBAL"]="NUL"; env["GIT_CONFIG_NOSYSTEM"]="1"; env["GIT_ATTR_NOSYSTEM"]="1";
            env["GIT_NO_REPLACE_OBJECTS"]="1"; env["GIT_NO_LAZY_FETCH"]="1"; env["GIT_TERMINAL_PROMPT"]="0";
            env["GIT_ALLOW_PROTOCOL"]=""; env["LC_ALL"]="C"; env["GIT_EDITOR"]="false";
            env["GIT_AUTHOR_NAME"]=env["GIT_COMMITTER_NAME"]="LXStashPoppy";
            env["GIT_AUTHOR_EMAIL"]=env["GIT_COMMITTER_EMAIL"]="local@example.invalid";
            if(!config) {env["GIT_DIR"]=Dir; env["GIT_WORK_TREE"]=Root;}
            if(index!=null) env["GIT_INDEX_FILE"]=index;
            using(var p=Process.Start(info)) {
                var output=Task.Run(()=>Read(p.StandardOutput.BaseStream));
                var err=Task.Run(()=>Read(p.StandardError.BaseStream));
                var writer=Task.Run(()=>{
                    using(var s=p.StandardInput.BaseStream) if(input!=null) s.Write(input,0,input.Length);
                });
                if(!p.WaitForExit(30000)) {
                    try { p.Kill(); p.WaitForExit(); } catch(InvalidOperationException) {}
                    throw new Guard("timeout");
                }
                var error=Encoding.UTF8.GetString(err.GetAwaiter().GetResult()).Trim();
                if(p.ExitCode!=0) throw new Guard("command",error.Length>400?error.Substring(0,400):error);
                writer.GetAwaiter().GetResult();
                return output.GetAwaiter().GetResult();
            }
        }
        internal string Text(string cmd,bool config=false) {return Utf.GetString(Run(cmd,null,null,config));}
        internal string Id(string cmd, byte[] input=null,string index=null) {
            var id=Utf.GetString(Run(cmd,input,index)).Trim();
            Guard.Need(Regex.IsMatch(id,"^[0-9a-f]{40}$"),"unsupported");
            return id;
        }
    }
}
