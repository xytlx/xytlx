using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;

namespace LXShotMeridian
{
    public sealed class Review
    {
        public bool Chinese;
        public TimeZoneInfo Target=TimeZoneInfo.Utc;
        public TimeZoneInfo[] Source=new TimeZoneInfo[2];
        public Photo[][] Photos={new Photo[0],new Photo[0]};
        public Photo[] Basis;
        public TimeSpan? Shift;
        public bool Sample;

        public void Unpin() { Basis=null; Shift=null; }
        public Reading Read(int i, Photo p) { return Clock.Eval(p,Source[i],p.Fold,Target); }
        public string L(string en,string zh) { return Chinese ? zh : en; }
        public string Unknown { get { return L("Unknown","未知"); } }
        public string Modified(Photo p)
        {
            return p.Modified.HasValue ? p.Modified.Value.ToString("yyyy-MM-dd  HH:mm:ss",CultureInfo.InvariantCulture) : Unknown;
        }
        public string Result(Reading r) { return r.Target.HasValue ? Clock.Stamp(r.Target.Value) : Unknown; }

        public string Problem(string key)
        {
            switch (key) {
                case "gap": return L("Skipped hour. Check the source zone.","夏令时空窗，请核对相机时区。");
                case "fold": return L("Repeated hour. Choose an occurrence.","时刻重复，请选择第一次或第二次。");
                case "date": return L("Invalid EXIF date","EXIF 日期无效");
                case "offset": return L("Invalid EXIF offset","EXIF 偏移无效");
                case "range": return L("Date outside supported range","日期超出可用范围");
                case "missing": return L("No EXIF capture time","缺少 EXIF 拍摄时间");
                case "broken": return L("Damaged or unsupported JPEG metadata","JPEG 元数据损坏或不受支持");
                case "read": return L("Cannot read file. Try a local copy.","无法读取，请重试本地副本。");
                default: return L("No offset. Set a source zone if known.","缺少偏移。仅在已知时选择相机时区。");
            }
        }

        public string Findings(Reading r)
        {
            if (r.Reason!=null) return Problem(r.Reason);
            var notes=new List<string>();
            if (r.Day!=0) notes.Add((r.Day>0 ? "+" : "")+r.Day+L(Math.Abs(r.Day)==1 ? " day" : " days"," 天"));
            if (r.Assumed) notes.Add(L("User zone ","指定时区 ")+Clock.Sign(r.Used));
            if (r.Choices!=null) notes.Add(L("Source hour repeats","相机时刻重复"));
            if (r.Repeated) notes.Add(L("Target hour repeats","显示时刻重复"));
            if (r.ModifiedDiff) notes.Add(L("Modified time differs","修改时间不同"));
            return string.Join("  ·  ",notes);
        }
        public string Preview(Reading r)
        {
            if (!Shift.HasValue || !r.Utc.HasValue) return Unknown;
            var adjusted=Clock.Project(r.Utc.Value,Shift.Value,Target);
            if (!adjusted.HasValue) return Unknown;
            int days=(adjusted.Value.Date-r.Target.Value.Date).Days;
            return Clock.Stamp(adjusted.Value)+(days==0 ? "" : L("  ·  Date changes","  ·  跨日"));
        }

        public string Report()
        {
            var s=new StringBuilder();
            s.AppendLine("LXShotMeridian  /  "+L("Review list","疑点清单"));
            if (Sample) s.AppendLine(L("Built-in example","内置示例"));
            s.AppendLine(L("Display zone  ","显示时区  ")+Target.Id);
            for (int i=0;i<2;i++)
                s.AppendLine((i==0 ? "A" : "B")+L("  If offset missing  ","  缺少偏移时  ")+(Source[i]==null ? Unknown : Source[i].Id));
            s.AppendLine(L("Modified time is in UTC and may reflect copying. It never sets capture time.",
                "文件修改时间以 UTC 显示，复制可能改变它。它不参与拍摄时间换算。"));
            if (Shift.HasValue) {
                s.AppendLine(L("Same scene, A reference  ","同场景，以 A 为基准  ")+"A / "+Basis[0].Name+"    B / "+Basis[1].Name);
                s.AppendLine(L("Preview shift for B  ","B 预览调整量  ")+Clock.Delta(Shift.Value));
                s.AppendLine(L("Assumes a constant clock difference. Check other scenes before drawing conclusions.",
                               "此预览假设两机时差恒定。请用其他场景复核。"));
            } else s.AppendLine(L("No scene alignment.","未设置同场景基准。"));
            int n=0;
            for (int i=0;i<2;i++) {
                foreach (var p in Photos[i]) {
                    var r=Read(i,p);
                    string flags=Findings(r);
                    bool preview=i==1 && Shift.HasValue && Shift.Value!=TimeSpan.Zero;
                    if (flags.Length==0 && !preview && !(Basis!=null && Basis[i]==p && Shift!=TimeSpan.Zero)) continue;
                    n++;
                    s.AppendLine().AppendLine((i==0 ? "A  /  " : "B  /  ")+p.Name);
                    s.AppendLine(L("Review  ","疑点  ")+(flags.Length>0 ? flags : L("Scene offset","场景时差")));
                    s.AppendLine("EXIF  "+(p.Raw??Unknown)+"    "+(p.Offset??Unknown));
                    s.AppendLine(L("Modified UTC  ","修改时间 UTC  ")+Modified(p));
                    s.AppendLine(L("Display  ","换算结果  ")+Result(r));
                    if (i==1 && Shift.HasValue) s.AppendLine(L("B preview  ","B 预览  ")+Preview(r));
                }
            }
            s.AppendLine().AppendLine(L("Photos to check  ","需核对的照片  ")+n.ToString(CultureInfo.InvariantCulture));
            return s.ToString();
        }

        public void Save(string path)
        {
            if (!string.Equals(Path.GetExtension(path),".txt",StringComparison.OrdinalIgnoreCase)
                || Path.GetFileName(path).Contains(":")) throw new IOException();
            var data=new UTF8Encoding(true).GetBytes("\ufeff"+Report());
            using (var f=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                f.Write(data,0,data.Length);
        }
    }
}
