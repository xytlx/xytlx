using System;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Media;

namespace LXShotMeridian
{
    // Positions use elapsed UTC seconds. Local labels may repeat or skip at DST.
    sealed class Timeline : FrameworkElement
    {
        public Reading[] Marks=new Reading[2];
        public Review Review;
        static SolidColorBrush Ink(string color) { return (SolidColorBrush)new BrushConverter().ConvertFromString(color); }
        static void Line(DrawingContext g, string color, double x,double y,double xx,double yy,double weight=1)
        {
            g.DrawLine(new Pen(Ink(color),weight),new Point(x,y),new Point(xx,yy));
        }
        void Text(DrawingContext g,string s,double x,double y,string color,int size,bool center=false,bool mono=false)
        {
            var label=new FormattedText(s,CultureInfo.InvariantCulture,FlowDirection.LeftToRight,
                new Typeface(mono?"Consolas":"Segoe UI, Microsoft YaHei UI"),size,Ink(color),VisualTreeHelper.GetDpi(this).PixelsPerDip);
            g.DrawText(label,new Point(center?x-label.Width/2:x,y));
        }
        protected override void OnRender(DrawingContext g)
        {
            base.OnRender(g);
            if (Review==null || ActualWidth<400) return;
            double left=ActualWidth<800 ? 170 : 212, right=ActualWidth-52;
            var times=Marks.Where(m=>m!=null && m.Utc.HasValue).Select(m=>m.Utc.Value).ToList();
            bool empty=times.Count==0;
            double min=empty ? 0 : times.Min().Ticks/(double)TimeSpan.TicksPerSecond;
            double max=empty ? 0 : times.Max().Ticks/(double)TimeSpan.TicksPerSecond;
            int ticks=right-left<620 ? 4 : 6;
            // Use whole-minute spacing so adjacent labels represent equal intervals.
            double step=60*Math.Ceiling(Math.Max(900,(max-min)*1.4)/(60*ticks));
            double span=empty ? 43200 : ticks*step;
            double start=60*Math.Round((min+max-span)/120);
            Func<double,double> position=t=>left+(right-left)*(t-start)/span;
            double? midnight=null;
            for (int j=0;j<=ticks*5;j++) {
                double x=left+(right-left)*j/(ticks*5);
                double stamp=start+span*j/(ticks*5);
                bool major=j%5==0;
                if (major) {
                    string text;
                    if (empty) text=TimeSpan.FromHours(24+stamp/3600).ToString(@"hh\:mm");
                    else {
                        var instant=new DateTime((long)Math.Max(0,Math.Min(DateTime.MaxValue.Ticks-4096.0,stamp*TimeSpan.TicksPerSecond)),DateTimeKind.Utc);
                        var wall=TimeZoneInfo.ConvertTimeFromUtc(instant,Review.Target);
                        text=wall.ToString(span>=172800 ? (span>=31536000 ? "yyyy-MM" : "MM-dd") : "HH:mm",CultureInfo.InvariantCulture);
                        if (wall.Year>1 && !Review.Target.IsInvalidTime(wall.Date) && !Review.Target.IsAmbiguousTime(wall.Date)) {
                            var day=TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(wall.Date,DateTimeKind.Unspecified),Review.Target);
                            double px=position(day.Ticks/(double)TimeSpan.TicksPerSecond);
                            if (px>=left && px<=right && span<172800) midnight=px;
                        }
                    }
                    Text(g,text,x,6,"#C1C8EB",13,true,true);
                }
                Line(g,major ? "#414977":"#323961",x,29,x,major ? 120:35);
            }
            if (empty) midnight=(left+right)/2;
            if (midnight.HasValue) {
                double x=midnight.Value;
                Line(g,"#A2A4F9",x,28,x,121,1.6);
                Text(g,Review.L("MIDNIGHT","午夜"),x,122,"#CFCCFF",11,true);
            }
            double[] xs=new double[2];
            for (int i=0;i<2;i++) {
                double y=57+i*43;
                string color=i==0?"#7CE6D7":"#BBD0F9";
                g.DrawRoundedRectangle(Ink(i==0?"#214658":"#493b59"),null,new Rect(0,y-14,29,28),7,7);
                Text(g,i==0?"A":"B",14,y-11,color,16,true);
                var r=Marks[i];
                bool known=r!=null && r.Target.HasValue;
                Text(g,known ? r.Target.Value.ToString("HH:mm:ss",CultureInfo.InvariantCulture) :
                    (r==null ? Review.L("No photo","未载入") : Review.Unknown),41,y-12,known ? color : "#D4DAF7",known ? 19 : 14,false,known);
                Line(g,i==0?"#386478":"#536173",left,y,right,y,2);
                if (!known) continue;
                double px=position(r.Utc.Value.Ticks/(double)TimeSpan.TicksPerSecond);
                xs[i]=px;
                Line(g,color,left,y,px,y,3);
                g.DrawEllipse(Ink(i==0?"#345A70":"#515d6d"),null,new Point(px,y),13,13);
                g.DrawEllipse(Ink(color),new Pen(Ink("#1C2147"),2),new Point(px,y),8,8);
            }
            if (times.Count==2) {
                var pen=new Pen(Ink("#CBD0FC"),1.5) { DashStyle=DashStyles.Dash };
                g.DrawLine(pen,new Point(xs[0],67),new Point(xs[1],90));
                if (Review.Shift.HasValue)
                    g.DrawEllipse(null,new Pen(Ink("#FFFFFF"),2),new Point(xs[0],100),8,8);
            }
        }
    }
}
