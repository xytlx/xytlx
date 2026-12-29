using System;
using System.Windows;
using System.Windows.Media;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Shapes;
using System.Linq;

public partial class Studio {
    int position,until,offset,scale=1;
    bool zoom;
    int Span {
        get {return audio==null?0:!zoom?audio.Duration:audio.Duration>8000?8000:2000;}
    }
    void CenterRange() {
        offset=zoom?Math.Max(0,Math.Min(audio.Duration-Span,position-Span/2)):0;
    }
    public int Playhead {get{return position;}}
    public int Selected {get{return index;}}
    Grid Timeline {get{return Get<Grid>("Timeline");}}
    void BindTransport() {
        On("Play",()=>{
            if(!Commit())return;
            if(player.Playing)Pause();
            else Play(position>=audio.Duration?0:position,audio.Duration);
        });
        On("Replay",Replay);
        On("Zoom",()=>{zoom=!zoom;CenterRange();Refresh();Draw();});
        On("Prev",()=>{if(Commit()){Pause();Select(index-1,true);}});
        On("Next",()=>{if(Commit()){Pause();Select(index+1,true);}});
        Timeline.SizeChanged+=(s,e)=>Draw();
        Timeline.MouseLeftButtonDown+=(s,e)=>{
            Timeline.Focus();
            SeekPoint(e.GetPosition(Timeline).X);
        };
        Timeline.KeyDown+=(s,e)=>{
            if(e.Key==System.Windows.Input.Key.Left || e.Key==System.Windows.Input.Key.Right){
                Seek(position+(e.Key==System.Windows.Input.Key.Left?-1000:1000));e.Handled=true;
            }
        };
    }
    public void SeekPoint(double x) {
        if(audio!=null && Timeline.ActualWidth>0)Seek(offset+(int)(Span*x/Timeline.ActualWidth));
    }
    void Seek(int target) {
        if(Busy || input!=null || unsaved!=null || audio==null || !Commit())return;
        bool resume=player.Playing;Pause();Position(target);Highlight();
        if(resume && position<audio.Duration)Play(position,audio.Duration);
    }
    void Highlight() {
        int low=0,high=Lines.Count;
        while(low<high){int i=(low+high)/2;if(Lines[i].Start<=position)low=i+1;else high=i;}
        if(low>0 && low-1!=index && position<Lines[low-1].End)Select(low-1,false);
    }
    void Position(int ms) {
        int limit=audio==null?0:audio.Duration;
        position=Math.Max(0,Math.Min(ms,limit));
        Label("Time").Text=Doc.Clock(position);
        Label("Total").Text="/ "+Doc.Clock(limit);
        var line=Get<Border>("CursorLine");
        line.Visibility=Show(limit>0);
        if(zoom && (position<offset || position>offset+Span)){CenterRange();Draw();}
        if(limit>0)line.Margin=new Thickness(Math.Max(0,(Timeline.ActualWidth-2)*(position-offset)/Span),20,0,0);
    }
    void Replay() {if(index>=0 && Commit())Play(Lines[index].Start,Lines[index].End);}
    void Play(int from,int to) {
        try {
            Position(from);until=to;
            player.Play(audio,from,to);
            Get<System.Windows.Shapes.Path>("PlayIcon").Data=Geometry.Parse("M1 0H6V16H1Z M10 0H15V16H10Z");
            Refresh();
        } catch {Pause();Say("Playback unavailable. Check the audio output device.","无法播放，请检查音频输出设备。");}
    }
    void Pause() {
        if(player.Playing)player.Dispose();
        Get<System.Windows.Shapes.Path>("PlayIcon").Data=Geometry.Parse("M1 0L15 8 1 16Z");
        Name(B("Play"),"Play · Ctrl+Space","播放 · Ctrl+空格");
    }
    void Tick() {
        if(input!=null) {
            try {
                input.Read(recording,false);Phase();
                if(recording.Length>=Audio.MaxBytes-160000)StopRecording();
            } catch {StopRecording();}
        }
        if(!player.Playing)return;
        try {
            Position(player.Position);
            if(position>=until)Pause();else Highlight();
        } catch {Pause();Say("Playback interrupted. Try another output device.","播放中断，请尝试其他输出设备。");}
    }
    static Brush Ink(string hex) {return (Brush)new BrushConverter().ConvertFromString(hex);}
    void Draw() {
        Canvas canvas=Get<Canvas>("Wave");
        double w=Timeline.ActualWidth,h=Timeline.ActualHeight;
        if(w<10 || h<32)return;
        canvas.Children.Clear();
        double mid=(h+21)/2,span=(h-32)/2;
        var grid=Ink("#2B4467");var tick=Ink("#ADC5E5");
        int total=Span;
        if(total>0 && index>=0) {
            double left=(Math.Max(offset,Lines[index].Start)-offset)*w/total;
            var rect=new Rectangle{Width=Math.Max(0,Math.Min(w,(Lines[index].End-offset)*w/total)-left),
                Height=h-20, Fill=Ink("#194567")};
            Canvas.SetLeft(rect,left);Canvas.SetTop(rect,20);canvas.Children.Add(rect);
        }
        if(total>0) {
            int[] steps={100,200,500,1000,2000,3000,5000,10000,15000,30000,60000,120000,300000,600000,900000,1800000,3600000};
            int step=steps.FirstOrDefault(n=>n*w/total>96);if(step==0)step=3600000;
            for(int n=((offset+step-1)/step)*step;n<offset+total;n+=step) {
                var x=(n-offset)*w/total;
                canvas.Children.Add(new Line{X1=x,X2=x,Y1=20,Y2=h,Stroke=grid});
                if(x>w-60)continue;
                var label=new TextBlock{Text=Doc.Clock(n).Substring(audio.Duration>=3600000?0:3,(audio.Duration>=3600000?8:5)+(step<1000?4:0)),
                    FontSize=12,FontFamily=new FontFamily("Consolas"),Foreground=tick};
                Canvas.SetLeft(label,x);canvas.Children.Add(label);
            }
        }
        canvas.Children.Add(new Line{X1=0,X2=w,Y1=mid,Y2=mid,Stroke=grid});
        if(audio==null)return;
        var normal=new StreamGeometry();var current=new StreamGeometry();
        int first=offset/10;
        using(var other=normal.Open())using(var selected=current.Open()) {
            for(int i=0;i<w;i+=3) {
                int start=first+(int)(total*(double)i/(10*w));
                int stop=Math.Min(audio.Peaks.Length,first+(int)(total*(double)(i+3)/(10*w))+1);
                int max=0;
                for(int j=start;j<stop;j++)max=Math.Max(max,audio.Peaks[j]);
                double height=Math.Max(.8,Math.Pow((double)max/scale,.65)*span);
                double ms=offset+(double)i*total/w;
                var dc=index>=0 && ms>=Lines[index].Start && ms<Lines[index].End?selected:other;
                dc.BeginFigure(new Point(i,mid-height),false,false);
                dc.LineTo(new Point(i,mid+height),true,false);
            }
        }
        canvas.Children.Add(new System.Windows.Shapes.Path{Data=normal,Stroke=Ink("#76A8FA"),StrokeThickness=2});
        canvas.Children.Add(new System.Windows.Shapes.Path{Data=current,Stroke=Ink("#5BF5D6"),StrokeThickness=2});
        Position(position);
    }
}
