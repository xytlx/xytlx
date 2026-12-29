using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Globalization;
using System.Collections.Generic;
using System.Web.Script.Serialization;

public sealed class Cue {
    public int Start { get; set; }
    public int End { get; set; }
    public string Text { get; set; }
    public Cue(){}
    public Cue(int from,int to,string line){Start=from; End=to; Text=line;}
    public string Stamp { get { return Doc.Clock(Start); } }
}

public static class Doc {
    public sealed class Sheet { public string Hash; public List<Cue> Lines; public int Version; }
    static JavaScriptSerializer Json(){ return new JavaScriptSerializer {MaxJsonLength=16000000, RecursionLimit=12}; }
    public static string Clock(int ms) {return TimeSpan.FromMilliseconds(ms).ToString(@"hh\:mm\:ss\.fff",CultureInfo.InvariantCulture);}
    public static int Time(string raw) {
        TimeSpan t;
        if(!TimeSpan.TryParseExact(raw.Trim().Replace(',','.'),new[]{@"hh\:mm\:ss\.fff",@"mm\:ss\.fff",@"hh\:mm\:ss",@"mm\:ss"},CultureInfo.InvariantCulture,out t))
            throw new InvalidDataException();
        return (int)t.TotalMilliseconds;
    }
    public static void Validate(IEnumerable<Cue> cues,int limit) {
        int prev=0,count=0;
        foreach(var c in cues) {
            if(c==null || c.Start<prev || c.End<=c.Start || c.End>limit || string.IsNullOrWhiteSpace(c.Text)
                || c.Text.Length>32000 || c.Text.Any(char.IsControl) || ++count>60000) throw new InvalidDataException();
            prev=c.End;
        }
        if(count==0) throw new InvalidDataException();
    }
    public static string Clean(string line) {return Regex.Replace(line.Trim(),@"[\r\n\t]+"," ");}
    public static List<Cue> Split(List<Cue> input,int i,int caret,int time) {
        var a=new List<Cue>(input);var c=a[i];
        if(caret<=0 || caret>=c.Text.Length || char.IsLowSurrogate(c.Text[caret]) || c.End-c.Start<2) throw new InvalidDataException();
        if(time<=c.Start || time>=c.End) time=c.Start+Math.Max(1,(int)((long)(c.End-c.Start)*caret/c.Text.Length));
        a[i]=new Cue(c.Start,time,c.Text.Substring(0,caret).Trim());
        a.Insert(i+1,new Cue(time,c.End,c.Text.Substring(caret).Trim()));
        Validate(a,int.MaxValue);
        return a;
    }
    public static List<Cue> Merge(List<Cue> input,int i) {
        var a=new List<Cue>(input);var c=a[i];var d=a[i+1];
        string gap=c.Text.Last()>127 && d.Text.First()>127 ? "" : " ";
        a[i]=new Cue(c.Start,d.End,c.Text+gap+d.Text);
        a.RemoveAt(i+1); Validate(a,int.MaxValue); return a;
    }
    public static string Export(List<Cue> lines,string format) {
        Validate(lines,int.MaxValue);
        if(format=="txt")return string.Join("\r\n",lines.Select(x=>x.Text));
        bool vtt=format=="vtt";
        var s=new StringBuilder(vtt?"WEBVTT\r\n\r\n":"");int i=0;
        foreach(var c in lines) {
            if(!vtt) s.AppendLine((++i).ToString(CultureInfo.InvariantCulture));
            var span=Clock(c.Start)+" --> "+Clock(c.End);
            s.AppendLine(vtt?span:span.Replace('.',','));
            s.AppendLine(vtt?c.Text.Replace("&","&amp;").Replace("<","&lt;").Replace(">","&gt;"):c.Text);
            s.AppendLine();
        }
        return s.ToString();
    }
    public static List<Cue> Parse(string raw,int duration,bool engine=false) {
        var lines=new List<Cue>();
        var input=raw.TrimStart('\ufeff').Replace("\r","").Trim();
        bool vtt=input.StartsWith("WEBVTT");
        foreach(string block in Regex.Split(input,@"\n{2,}")) {
            if(block=="WEBVTT")continue;
            var parts=block.Split('\n');int i=parts[0].Contains("-->")?0:1;
            if(parts.Length<i+2)throw new InvalidDataException();
            var range=parts[i].Split(new[]{"-->"},StringSplitOptions.None);
            if(range.Length!=2)throw new InvalidDataException();
            int from=Time(range[0]),to=Time(range[1]);
            var line=Clean(string.Join(" ",parts.Skip(i+1)));
            if(vtt)line=line.Replace("&lt;","<").Replace("&gt;",">").Replace("&amp;","&");
            if(engine) {
                from=Math.Max(lines.Count>0?lines.Last().End:0,from);
                to=Math.Min(to,duration);
                if(from>=to || line.Length==0)continue;
            }
            lines.Add(new Cue(from,to,line));
        }
        Validate(lines,duration);return lines;
    }
    public static string Draft(List<Cue> lines,string hash) {
        Validate(lines,int.MaxValue);
        return Json().Serialize(new Sheet {Hash=hash, Lines=lines, Version=1});
    }
    public static List<Cue> Restore(string data,string hash,int duration) {
        var s=Json().Deserialize<Sheet>(data);
        if(s==null || s.Hash!=hash || s.Version!=1 || s.Lines==null)throw new InvalidDataException();
        Validate(s.Lines,duration);return s.Lines;
    }
    public static void Write(string path,string text) {
        string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try {
            using(var f=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None))
            using(var w=new StreamWriter(f,new UTF8Encoding(false,true))) w.Write(text);
            if(File.Exists(path)) File.Replace(temp,path,null);else File.Move(temp,path);
        } finally {if(File.Exists(temp))File.Delete(temp);}
    }
}

public static class Prefs {
    public static string Language(string value) {return value=="zh-CN"?"zh-CN":"en";}
    public static string Read(string file) {
        try {if(new FileInfo(file).Length<=4096)return File.ReadAllText(file);}catch{}
        return "";
    }
    public static bool Save(string file,string data) {
        try {Doc.Write(file,data);return true;}catch{return false;}
    }
}
