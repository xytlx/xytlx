using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;

namespace LXFrameCensus
{
    public sealed class Issue
    {
        public string Kind, Detail;
        public long Start, End;

        public string Label(bool zh)
        {
            switch (Kind)
            {
                case "gap": return zh ? "缺帧" : "Missing";
                case "duplicate": return zh ? "重复帧号" : "Duplicate";
                case "size": return zh ? "尺寸异常" : "Size mismatch";
                case "mixed": return zh ? "尺寸并列" : "Mixed sizes";
                case "outside": return zh ? "范围外" : "Outside range";
                case "offstep": return zh ? "偏离步长" : "Off step";
                default: return zh ? "无法读取" : "Unreadable";
            }
        }
    }

    public sealed class Report
    {
        public const long MaxNumber=999999999999;
        public Shot Shot;
        public long First, Last, Step, Missing, Expected;
        public int Duplicates, Sizes, Unreadable;
        public double Fps;
        public double Seconds { get { return Expected/Fps; } }
        public string UsualSize;
        public readonly List<Issue> Issues=new List<Issue>();

        public static Report Build(Shot shot,long? first,long? last,long step,double fps)
        {
            var r=new Report {Shot=shot,First=first??shot.Min,Last=last??shot.Max,Step=step,Fps=fps};
            if (r.First<0 || r.Last<r.First || r.Last>MaxNumber || step<1 || step>MaxNumber ||
                !(fps>=0.001 && fps<=1000)) throw new ArgumentException("Invalid timing");
            r.Expected=(r.Last-r.First)/step+1;
            // A duplicate number gets only one vote, and conflicting copies abstain.
            var sizes=shot.Frames.Values.Select(copies=>copies.Where(f=>f.Size!=null)
                .Select(f=>f.Size).Distinct().ToArray()).Where(v=>v.Length==1)
                .GroupBy(v=>v[0]).OrderByDescending(g=>g.Count()).ToList();
            if (sizes.Count==1 || (sizes.Count>1 && sizes[0].Count()>sizes[1].Count())) r.UsualSize=sizes[0].Key;
            long next=r.First;
            foreach (var entry in shot.Frames)
            {
                long n=entry.Key;
                var files=entry.Value;
                string names=String.Join("  /  ",files.Select(f=>f.FileName).OrderBy(x=>x,StringComparer.Ordinal));
                if (n<r.First || n>r.Last) r.Flag("outside",n,names);
                else if ((n-r.First)%step!=0) r.Flag("offstep",n,names);
                else
                {
                    r.Gap(next,n-step);
                    next=n+step;
                }
                if (files.Count>1)
                {
                    r.Flag("duplicate",n,names);
                    r.Duplicates++;
                }
                foreach (var f in files)
                {
                    if (f.Size==null)
                    {
                        r.Flag("unreadable",n,f.FileName);
                        r.Unreadable++;
                    }
                    else if (r.UsualSize!=f.Size)
                    {
                        r.Flag(r.UsualSize==null ? "mixed":"size",n,f.FileName+"   "+f.Size+
                            (r.UsualSize==null ? "" : "  →  "+r.UsualSize));
                        r.Sizes++;
                    }
                }
            }
            r.Gap(next,r.First+(r.Expected-1)*step);
            r.Issues.Sort((a,b)=>a.Start!=b.Start ? a.Start.CompareTo(b.Start) : String.CompareOrdinal(a.Kind,b.Kind));
            return r;
        }

        void Flag(string kind,long n,string detail)
        {
            Issues.Add(new Issue { Kind=kind,Start=n,End=n,Detail=detail });
        }

        void Gap(long from,long to)
        {
            if (to<from) return;
            Missing+=(to-from)/Step+1;
            Issues.Add(new Issue {Kind="gap",Start=from,End=to,Detail=""});
        }

        static string Cell(string text)
        {
            string s=text.Replace("\t"," ").Replace("\r"," ").Replace("\n"," ");
            var trimmed=s.TrimStart();
            return trimmed.Length>0 && "=+-@＝＋－＠".Contains(trimmed[0]) ? "'"+s : s;
        }

        public static void Save(string path,IEnumerable<Report> reports,bool zh)
        {
            if (!String.Equals(Path.GetExtension(path),".tsv",StringComparison.OrdinalIgnoreCase))
                throw new IOException("Expected a .tsv file");
            var list=reports.ToArray();
            if (!list.Any(r=>r.Issues.Count>0)) throw new InvalidOperationException("Empty list");
            using (var f=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))
            using (var writer=new StreamWriter(f,new UTF8Encoding(true)))
            {
                writer.WriteLine(zh ? "镜头\t起始帧\t结束帧\t步长\t操作\t问题\t文件与尺寸" :
                    "Shot\tFirst\tLast\tStep\tAction\tIssue\tFile and dimensions");
                foreach (var r in list)
                foreach (var row in r.Issues)
                {
                    bool gap=row.Kind=="gap";
                    writer.WriteLine(String.Join("\t",Cell(r.Shot.Name),r.Shot.Format(row.Start),r.Shot.Format(row.End),
                        r.Step.ToString(CultureInfo.InvariantCulture),gap ? (zh ? "重渲":"Rerender") : (zh ? "复核":"Review"),
                        row.Label(zh),Cell(row.Detail)));
                }
            }
        }
    }
}
