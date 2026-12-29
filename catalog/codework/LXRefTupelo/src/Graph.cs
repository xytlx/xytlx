using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Shapes;

namespace Tupelo
{
    // The two lists have independent topological ranks. Only actual parent edges
    // connect nodes. Each edge is drawn by both adjacent rows and clipped at mid-height.
    public class GraphRow
    {
        public Desk Owner;
        public Commit Left, Right, Base;
        public int LeftSlot, RightSlot, MaxSlot = 1;
        public readonly List<Edge> Edges = new List<Edge>();

        public struct Edge
        {
            public int From, To, Direction;
            public bool Incoming;
        }

        public static List<GraphRow> Create(Desk owner, Snapshot data)
        {
            var left = data.Side("L");
            var right = data.Side("R");
            var bases = data.Side("B");
            var rows = new List<GraphRow>();
            int n = Math.Max(left.Count, right.Count);
            for (int i = 0; i < n + bases.Count; ++i)
                rows.Add(new GraphRow { Owner = owner, Left = left.ElementAtOrDefault(i),
                    Right = right.ElementAtOrDefault(i), Base = i >= n ? bases[i-n] : null });
            Lanes(rows, left, bases, -1);
            Lanes(rows, right, bases, 1);
            return rows;
        }

        static void Lanes(List<GraphRow> rows, List<Commit> side, List<Commit> bases, int direction)
        {
            var shown = new HashSet<string>(side.Concat(bases).Select(c => c.Id));
            var lanes = new List<string>();
            int max = 1;
            for (int i = 0; i < rows.Count; i++)
            {
                var row = rows[i];
                var commit = side.ElementAtOrDefault(i) ?? row.Base;
                int slot = 0;
                if (commit != null)
                {
                    slot = lanes.IndexOf(commit.Id);
                    if (slot < 0) { slot = lanes.Count; lanes.Add(commit.Id); }
                    if (direction < 0) row.LeftSlot = slot + 1; else row.RightSlot = slot + 1;
                }
                var before = lanes.ToList();
                if (commit != null)
                {
                    lanes.RemoveAt(slot);
                    int insert = slot;
                    foreach (var parent in commit.Parents.Where(shown.Contains))
                        if (!lanes.Contains(parent)) lanes.Insert(insert++,parent);
                }
                max = Math.Max(max, Math.Max(before.Count, lanes.Count));
                if (i + 1 >= rows.Count) continue;
                var next = rows[i+1];
                for (int k=0; k<before.Count; ++k)
                {
                    bool node = commit != null && k == slot;
                    var ends = node ? commit.Parents.Where(shown.Contains) : new[] { before[k] };
                    foreach (var end in ends)
                    {
                        int index = lanes.IndexOf(end);
                        if (index < 0) continue;
                        int to = next.Base != null && next.Base.Id == end ? 0 : index+1;
                        var e = new Edge { From = node && row.Base != null ? 0 : k+1, To = to, Direction = direction };
                        row.Edges.Add(e);
                        e.Incoming = true;
                        next.Edges.Add(e);
                    }
                }
            }
            foreach (var row in rows) row.MaxSlot = Math.Max(max,row.MaxSlot);
        }
    }

    class Tracks : FrameworkElement
    {
        readonly GraphRow row;
        public Tracks(GraphRow r)
        {
            row=r; ClipToBounds=true;
            MouseMove += (s,e)=> Cursor=Target(e.GetPosition(this))==null ? Cursors.Arrow : Cursors.Hand;
            MouseLeftButtonDown += (s,e)=> {
                var c=Target(e.GetPosition(this));
                if(c==null) return;
                e.Handled=true;
                row.Owner.FocusGraph(); row.Owner.Select(c,false);
            };
        }

        Commit Target(Point p)
        {
            if(Math.Abs(p.Y-ActualHeight/2)>18) return null;
            if(row.Base!=null && Math.Abs(p.X-ActualWidth/2)<20) return row.Base;
            if(row.Left!=null && Math.Abs(p.X-X(row.LeftSlot,-1))<14) return row.Left;
            if(row.Right!=null && Math.Abs(p.X-X(row.RightSlot,1))<14) return row.Right;
            return null;
        }

        double X(int slot, int sign)
        {
            double offset = slot == 0 ? 0 : 24 + (slot-1) * Math.Min(19.0, 37.0 / Math.Max(1,row.MaxSlot-1));
            return ActualWidth / 2 + sign * offset;
        }

        void Node(DrawingContext d, Commit c, double x, Brush color)
        {
            if (c == null) return;
            var center = new Point(x,ActualHeight/2);
            if (c.Match) color = Desk.Green;
            if (c == row.Owner.Selected)
                d.DrawEllipse(Brushes.White,new Pen(color,1.5),center,11,11);
            if (c.Merge)
            {
                d.DrawRoundedRectangle(color,new Pen(Brushes.White,1.6),new Rect(x-7,center.Y-7,14,14),3,3);
                d.DrawEllipse(Brushes.White,null,center,2.5,2.5);
            }
            else
            {
                d.DrawEllipse(Brushes.White,new Pen(color,2.6),center,5.7,5.7);
                if (c.Match || c.Side=="B" || c==row.Owner.Selected) d.DrawEllipse(color,null,center,2.8,2.8);
            }
        }

        protected override void OnRender(DrawingContext d)
        {
            d.DrawRectangle(Desk.Tint,null,new Rect(RenderSize));
            foreach (var e in row.Edges)
            {
                double a = X(e.From,e.Direction), b = X(e.To,e.Direction);
                double y = ActualHeight * (e.Incoming ? -0.5 : 0.5);
                var line = new StreamGeometry();
                using (var g = line.Open())
                {
                    g.BeginFigure(new Point(a,y),false,false);
                    g.BezierTo(new Point(a,y+ActualHeight*.57),new Point(b,y+ActualHeight*.43),
                        new Point(b,y+ActualHeight),true,true);
                }
                d.DrawGeometry(null,new Pen(e.Direction<0 ? Desk.Blue : Desk.Purple,2.4),line);
            }
            Node(d,row.Left,X(row.LeftSlot,-1),Desk.Blue);
            Node(d,row.Right,X(row.RightSlot,1),Desk.Purple);
            Node(d,row.Base,X(0,1),Desk.Ink);
        }
    }

    public class TimelineRow : Grid
    {
        public TimelineRow()
        {
            Height = 61;
            ColumnDefinitions.Add(new ColumnDefinition());
            ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(144) });
            ColumnDefinitions.Add(new ColumnDefinition());
            DataContextChanged += (s,e) => Refresh();
        }

        public void Refresh()
        {
            Children.Clear();
            var r = DataContext as GraphRow;
            if (r == null) return;
            var g = new Tracks(r);
            SetColumn(g,1); Children.Add(g);
            Cell(r,r.Left ?? r.Base,0);
            Cell(r,r.Right ?? r.Base,2);
        }

        static TextBlock Text(string value, Brush brush, double size, bool bold)
        {
            return new TextBlock { Text=value, Foreground=brush, FontSize=size,
                FontWeight=bold ? FontWeights.SemiBold : FontWeights.Normal,
                TextTrimming=TextTrimming.CharacterEllipsis, VerticalAlignment=VerticalAlignment.Center };
        }

        void Cell(GraphRow row, Commit c, int column)
        {
            var desk = row.Owner;
            var box = new Border { BorderBrush=Desk.Line, BorderThickness=new Thickness(0,0,0,1),
                Padding=new Thickness(20,0,15,0), Background=Brushes.White };
            SetColumn(box,column);
            Children.Add(box);
            if (c==null) return;
            Brush color = c.Side == "L" ? Desk.Blue : c.Side == "R" ? Desk.Purple : Desk.Ink;
            var stack = new StackPanel { VerticalAlignment=VerticalAlignment.Center };
            var first = new DockPanel();
            if (c.Match || c.Merge || c.Boundary)
            {
                var tag = new Border { CornerRadius = new CornerRadius(4), Margin = new Thickness(6,0,0,0),
                    Background = c.Match ? Desk.Mint : Desk.Tint, Padding = new Thickness(6,2,6,2),
                    Child = Text(desk.T(c.Match ? "matched" : c.Merge ? "merge" : "cut"), c.Match ? Desk.Green : Desk.Muted,12,true) };
                DockPanel.SetDock(tag,Dock.Right);
                first.Children.Add(tag);
            }
            var title = c.Title.Length == 0 ? desk.T("untitled") : c.Title;
            first.Children.Add(Text(title,Desk.Ink,15,true));
            stack.Children.Add(first);
            var meta = new DockPanel { Margin = new Thickness(0,3,0,0) };
            var id = Text(c.Short,color,13,true);
            id.FontFamily = new FontFamily("Consolas");
            meta.Children.Add(id);
            meta.Children.Add(Text("    " + c.Author + "    " + c.Date, Desk.Muted,13,false));
            stack.Children.Add(meta);
            if (c.Side=="B" && column==2)
                box.Child = Text(desk.T("common"),Desk.Ink,15,true);
            else box.Child=stack;
            var normal = c == desk.Selected ? Desk.Chosen : c.Side=="B" ? Desk.Tint : Brushes.White;
            box.Background = normal;
            box.ToolTip = title + "\n" + c.Id;
            box.Cursor = Cursors.Hand;
            box.MouseEnter += (s,e)=>box.Background=Desk.Hover;
            box.MouseLeave += (s,e)=>box.Background=normal;
            box.MouseLeftButtonDown += (s,e)=> { e.Handled=true; desk.FocusGraph(); desk.Select(c,false); };
            AutomationProperties.SetName(box,desk.T(c.Side) + " " + title + " " + c.Short);
        }
    }
}