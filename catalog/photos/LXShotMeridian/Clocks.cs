using System;
using System.Linq;
using System.Globalization;

namespace LXShotMeridian
{
    public sealed class Reading
    {
        public DateTime? Utc;
        public DateTimeOffset? Target;
        public int Day;
        public bool Repeated, ModifiedDiff, Assumed;
        public string Reason;
        public TimeSpan[] Choices;
        public TimeSpan Used;
    }

    public static class Clock
    {
        public static string Sign(TimeSpan span)
        {
            return (span<TimeSpan.Zero ? "-" : "+")+span.Duration().ToString(@"hh\:mm");
        }
        public static string Delta(TimeSpan span)
        {
            return (span<TimeSpan.Zero ? "−" : "+")+
                ((long)Math.Abs(span.TotalHours)).ToString("00",CultureInfo.InvariantCulture)+
                span.Duration().ToString(@"\:mm\:ss");
        }
        public static string Stamp(DateTimeOffset t)
        {
            return t.ToString("yyyy-MM-dd  HH:mm:ss  zzz",CultureInfo.InvariantCulture);
        }
        public static DateTimeOffset? Project(DateTime utc, TimeSpan shift, TimeZoneInfo target)
        {
            try {
                var instant=new DateTimeOffset(utc.Add(shift));
                return instant.ToOffset(target.GetUtcOffset(instant));
            } catch (ArgumentException) { return null; }
        }
        public static Reading Eval(Photo p, TimeZoneInfo source, int fold, TimeZoneInfo zone)
        {
            var r=new Reading();
            if (p.Error!=null) { r.Reason=p.Error; return r; }
            DateTime local;
            if (p.Raw==null) { r.Reason="missing"; return r; }
            if (!DateTime.TryParseExact(p.Raw,"yyyy:MM:dd HH:mm:ss",CultureInfo.InvariantCulture,
                DateTimeStyles.None,out local)) { r.Reason="date"; return r; }
            if (p.Offset!=null) {
                TimeSpan off;
                if (p.Offset.Length!=6 || (p.Offset[0]!='+' && p.Offset[0]!='-') ||
                    !TimeSpan.TryParseExact(p.Offset.Substring(1),@"hh\:mm",CultureInfo.InvariantCulture,out off)
                    || off.TotalHours>14) { r.Reason="offset"; return r; }
                r.Used=p.Offset[0]=='-' ? off.Negate() : off;
            } else {
                if (source==null) { r.Reason="unknown"; return r; }
                r.Assumed=true;
                if (source.IsInvalidTime(local)) { r.Reason="gap"; return r; }
                if (source.IsAmbiguousTime(local)) {
                    r.Choices=source.GetAmbiguousTimeOffsets(local).OrderByDescending(t=>t).ToArray();
                    if (fold!=1 && fold!=2) { r.Reason="fold"; return r; }
                    r.Used=r.Choices[fold-1];
                } else r.Used=source.GetUtcOffset(local);
            }
            try {
                var instant=new DateTimeOffset(local,r.Used).UtcDateTime;
                r.Target=Project(instant,TimeSpan.Zero,zone);
                if (!r.Target.HasValue) { r.Reason="range"; return r; }
                r.Utc=instant;
                r.Repeated=zone.IsAmbiguousTime(r.Target.Value.DateTime);
                r.Day=(r.Target.Value.Date-local.Date).Days;
                r.ModifiedDiff=p.Modified.HasValue && Math.Abs((p.Modified.Value-instant).TotalSeconds)>=1;
            } catch (ArgumentException) { r.Reason="range"; }
            return r;
        }
    }
}
