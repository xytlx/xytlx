using System;
using System.IO;
using System.Linq;
using System.Xml;
using System.Xml.Serialization;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Runtime.CompilerServices;
[assembly:InternalsVisibleTo("Checks")]

namespace Birch {
    internal sealed class Display {
        public readonly string Id;
        public readonly int X,Y,W,H,Dpi;
        public readonly bool Main;
        public Display(string id,int x,int y,int w,int h,int dpi,bool main) {
            Id=id; X=x; Y=y; W=w; H=h; Dpi=dpi; Main=main;
        }
        public int Hit(int x,int y,bool wide=false) {
            if(x<X || y<Y || x>=X+W || y>=Y+H) return -1;
            int size=Math.Max(1,(Dpi+8)/16)*(wide?2:1);
            int col=x<X+size?0:x>=X+W-size?1:-1;
            int row=y<Y+size?0:y>=Y+H-size?2:-1;
            return col<0 || row<0 ? -1 : row+col;
        }
        public string Key(int i){return Id+"-"+i;}
        public bool Covered(int x,int y,int r,int b){return x<=X && y<=Y && r>=X+W && b>=Y+H;}
    }

    // A fresh visit requires leaving the wider zone. Never queue visits during cooldown.
    internal sealed class Gate {
        string candidate;
        long since,ready,last;
        bool locked=true;
        public void Reset(){candidate=null;locked=true;}
        public bool Visit(long now,string key,bool near,bool blocked,int dwell,int cooldown) {
            if (now-last>500 || now<last) Reset();
            last=now;
            if (blocked) {Reset();return false;}
            if (!near) {candidate=null;locked=false;return false;}
            if (locked || now<ready) {Reset();return false;}
            if (key==null || key!=candidate) {candidate=key;since=now;return false;}
            if (now-since<dwell) return false;
            Reset();
            ready=now+cooldown;
            return true;
        }
    }

    public enum ActionKind { None, Desktop, Tasks, Folder }
    public sealed class Rule {
        public string Key,Path;
        public ActionKind Kind;
    }
    public sealed class Prefs {
        public string Language="en";
        public bool Paused, Dark, Avoid=true;
        public int Delay=500, Cooldown=1500;
        public List<Rule> Rules=new List<Rule>();

        public Rule Get(string key) {
            return Rules.FirstOrDefault(r=>r.Key==key) ?? new Rule {Key=key};
        }
        public void Set(string key,ActionKind kind,string path) {
            Rules.RemoveAll(r=>r.Key==key);
            if(kind!=ActionKind.None)
                Rules.Add(new Rule {Key=key,Kind=kind,Path=kind==ActionKind.Folder?path:null});
        }
        public static Prefs Load(string path,out bool error) {
            error=false;
            try {
                using(var file=File.OpenRead(path))
                using(var reader=XmlReader.Create(file,new XmlReaderSettings {
                    DtdProcessing=DtdProcessing.Prohibit,XmlResolver=null, MaxCharactersInDocument=1048576 })) {
                    Prefs p=(Prefs)new XmlSerializer(typeof(Prefs)).Deserialize(reader);
                    if(p.Language!="zh-CN") p.Language="en";
                    if(p.Delay<100 || p.Delay>2000 || p.Cooldown<0 || p.Cooldown>5000 ||
                       p.Rules.Any(r=>r==null || !Regex.IsMatch(r.Key??"", @"\A[A-F0-9]{64}-[0-3]\z") ||
                           r.Kind==ActionKind.None || !Enum.IsDefined(typeof(ActionKind),r.Kind)) ||
                       p.Rules.Select(r=>r.Key).Distinct().Count()!=p.Rules.Count) throw new InvalidDataException();
                    return p;
                }
            } catch(FileNotFoundException) {} catch(DirectoryNotFoundException) {}
              catch(Exception) {error=true;}
            return new Prefs();
        }
        public bool Save(string path) {
            string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
            try {
                Directory.CreateDirectory(System.IO.Path.GetDirectoryName(path));
                using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                    new XmlSerializer(typeof(Prefs)).Serialize(file,this);
                    file.Flush(true);
                }
                if(File.Exists(path)) File.Replace(temp,path,null);
                else File.Move(temp,path);
                return true;
            } catch(Exception) {
                try {File.Delete(temp);} catch(IOException) {} catch(UnauthorizedAccessException) {}
                return false;
            }
        }
    }

    internal static class Folders {
        // Reject shell syntax, network paths, device names and junctions at every level.
        public static bool Valid(string path) {
            try {
                if (String.IsNullOrEmpty(path) || !Regex.IsMatch(path,@"\A[A-Za-z]:\\") ||
                    path.Length>=260 || path.IndexOfAny(Path.GetInvalidPathChars())>=0 ||
                    path.Substring(2).IndexOfAny(new[]{':','/','*','?'})>=0 ||
                    Path.GetFullPath(path)!=path || new DriveInfo(path.Substring(0,3)).DriveType!=DriveType.Fixed) return false;
                string current=path.Substring(0,3);
                foreach(var part in path.Substring(3).TrimEnd('\\').Split('\\')) {
                    if(part=="") continue;
                    if(part.EndsWith(".") || part.EndsWith(" ") ||
                        Regex.IsMatch(part,@"^(CON|NUL|AUX|PRN|COM\d|LPT\d)(\.|$)",RegexOptions.IgnoreCase)) return false;
                    current=Path.Combine(current,part);
                    var attrs=File.GetAttributes(current);
                    if((attrs & (FileAttributes.Directory|FileAttributes.ReparsePoint))!=FileAttributes.Directory) return false;
                }
                return Directory.Exists(path);
            } catch(Exception) {return false;}
        }
    }
}