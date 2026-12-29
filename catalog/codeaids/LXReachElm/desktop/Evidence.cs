using System;
using System.Linq;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;

internal partial class Workspace {
    static TextBlock Text(string text, string ink, double size, bool strong=false) {
        return new TextBlock { Text=text, Foreground=Color(ink), FontSize=size,
            FontWeight=strong?FontWeights.SemiBold:FontWeights.Normal,
            VerticalAlignment=VerticalAlignment.Center, TextWrapping=TextWrapping.Wrap };
    }
    string CoverageText(Row row) {
        return L(row.coverage=="ambiguous"?"one":row.coverage) +
            (row.body.Length==0 ? "" : "   ·   "+string.Join(", ",row.body));
    }
    void Fact(string key,string value) {
        var line=new Grid {Margin=new Thickness(0,6,0,6)};
        line.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(134)});
        line.ColumnDefinitions.Add(new ColumnDefinition());
        line.Children.Add(Text(L(key),"#A4BDD9",14));
        var content=Text(string.IsNullOrEmpty(value)?L("empty"):value,"#E3EEFF",14);
        Grid.SetColumn(content,1);
        line.Children.Add(content);
        facts.Children.Add(line);
    }
    void Evidence() {
        facts.Children.Clear();
        Draw();
        if (current!=null) {
            Row row=current;
            var head=new DockPanel();
            var state=Text(Mark[row.state]+L(row.state), Ink[row.state],15,true);
            DockPanel.SetDock(state,Dock.Right);
            head.Children.Add(state);
            var title=Text(row.id,"#F2F8FF",20,true);
            title.Margin=new Thickness(0,0,12,0);
            head.Children.Add(title);
            facts.Children.Add(head);
            var summary=Text(L(row.reason),"#BDD3EF",15);
            summary.Margin=new Thickness(0,6,0,14);
            facts.Children.Add(summary);
            facts.Children.Add(new Border{Background=Color("#27405F"),Height=1,Margin=new Thickness(0,0,0,8)});
            Fact("source",row.file+":"+row.line);
            Fact("proof",CoverageText(row));
            Fact("refs",string.Join("\n",row.refs.Select(x=>x.source+"    "+x.file+":"+x.line))+
                (row.refCount>row.refs.Length?"\n"+L("more"):""));
            Fact("others",string.Join(", ",row.peers));
            Fact("out",string.Join(", ",row.links));
            if (row.path.Length>0) Fact("route",(row.truncated?L("partial")+"   ":"")+string.Join(" → ",row.path));
        }
        if (report!=null && report.issues.Length>0)
            Fact("issues",string.Join("\n",report.issues.Select(x=>L(x.code)+"  "+x.file+(x.line>0?":"+x.line:""))));
    }

    void Draw() {
        plot.Children.Clear();
        Label("PathState").Text="";
        double width=plot.ActualWidth, height=plot.ActualHeight;
        if (width<200 || height<50) return;
        if (current==null) {
            var msg=Text(L(busy?"working":folder==null?"idle":"nochoice"),"#A2BCDD",16);
            msg.Width=width;
            msg.TextAlignment=TextAlignment.Center;
            Canvas.SetTop(msg,height/2-12);
            plot.Children.Add(msg);
            return;
        }
        var row=current;
        string color=Ink[row.state];
        Label("PathState").Text=L(row.@static ? "reachable" : row.state=="unknown"?"uncertain":"notfound");
        Label("PathState").Foreground=Color(color);
        var route=row.path.ToList();
        bool disconnected=route.Count==0;
        if (disconnected) {
            if (row.refs.Length>0) route.Add(row.refs[0].source);
            route.Add(row.id);
            if (row.links.Length>0) route.Add(row.links[0]);
        }
        int max=height>=154 ? 4 : 3;
        if (route.Count>max) {
            route=route.Take(1).Concat(new[]{"…"}).Concat(route.Skip(route.Count-max+2)).ToList();
        }
        int n=route.Count;
        var points=new List<Point>();
        double box=Math.Min(205, width/(n==4?2:Math.Max(2,n))-37);
        for (int i=0;i<n;i++) {
            double x=(i+0.5)*width/n, y=height*0.46;
            if (n==4) {
                x=width*(i==0||i==3?0.25:0.75);
                y=height*(i<2?0.23:0.72);
            } else if (n>1 && height>125) y=height*(i%2==0?0.36:0.63);
            points.Add(new Point(x,y));
        }
        for(int i=1;i<n;i++) {
            var a=points[i-1];
            var b=points[i];
            var d=Math.Sign(b.X-a.X);
            if (d==0) { a.Y+=27; b.Y-=27; }
            else { a.X+=d*box/2; b.X-=d*box/2; }
            var edge=new Path { Stroke=Color(color),StrokeThickness=2,
                Data=new PathGeometry(new []{new PathFigure(a,new PathSegment[]{
                    new BezierSegment(new Point((a.X+b.X)/2,a.Y),new Point((a.X+b.X)/2,b.Y),b,true)},false)}) };
            if (disconnected) edge.StrokeDashArray=new DoubleCollection(row.state=="unknown"?new[]{1.0,3}:new[]{5.0,3});
            plot.Children.Add(edge);
            var arrow=new Polygon {Fill=Color(color)};
            arrow.Points.Add(b);
            arrow.Points.Add(d==0?new Point(b.X-5,b.Y-9):new Point(b.X-d*9,b.Y-5));
            arrow.Points.Add(d==0?new Point(b.X+5,b.Y-9):new Point(b.X-d*9,b.Y+5));
            plot.Children.Add(arrow);
        }
        for(int i=0;i<n;i++) {
            string id=route[i];
            bool selected=id==row.id;
            string state=selected?row.state:disconnected?"unknown":"keep";
            if (disconnected && !selected) {
                var other=report.rows.FirstOrDefault(x=>x.id==id);
                if (other!=null) state=other.state;
            }
            var node=new Border { Width=box,Height=54, CornerRadius=new CornerRadius(8),
                Background=Color(selected?"#1B3856":"#112A46"),BorderBrush=Color(selected?color:"#47698E"),
                BorderThickness=new Thickness(selected?2:1),ToolTip=id };
            var label=new StackPanel{VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(9,0,8,0)};
            int sep=id.LastIndexOf('.');
            var name=Text(Mark[state]+id.Substring(sep+1),Ink[state],14,true);
            name.TextWrapping=TextWrapping.NoWrap;
            name.TextTrimming=TextTrimming.CharacterEllipsis;
            label.Children.Add(name);
            string context=sep<0?(id=="…"?"":report.entries.Contains(id)?L("entry"):L("source")):id.Substring(0,sep);
            if(context!="") {
                var module=Text(context,"#B6CEED",13);
                module.TextWrapping=TextWrapping.NoWrap;
                module.TextTrimming=TextTrimming.CharacterEllipsis;
                label.Children.Add(module);
            }
            node.Child=label;
            Canvas.SetTop(node,points[i].Y-27);
            Canvas.SetLeft(node,points[i].X-box/2);
            plot.Children.Add(node);
        }
    }
}
