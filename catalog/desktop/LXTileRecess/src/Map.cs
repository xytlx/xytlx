using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;

namespace Tile {
    public sealed partial class Shell {
        void DrawMaps(List<Slot> plan){
            var scroll=Get<ScrollViewer>("Scroll");
            var key=Lang.Code+Session.Key(Session.Displays)+string.Join("|",plan.Select(s=>
                Session.Items.IndexOf(s.Window)+s.Window.Title+s.Target));
            if(mapKey==key)return;
            mapKey=key;
            var panel=Get<StackPanel>("Maps");
            panel.Children.Clear();
            double width=Math.Max(240,scroll.ActualWidth-70), height=Math.Max(175,scroll.ActualHeight-93);
            foreach(var screen in Session.Displays){
                var slots=plan.Where(z=>z.Screen==screen).ToList();
                if(slots.Count==0)continue;
                var work=screen.Work;
                double ratio=Math.Min(width/work.Width,height/work.Height);
                var heading=new DockPanel{Margin=new Thickness(8,12,8,14)};
                var stats=Text(work.Width+" × "+work.Height+"    ·    "+Math.Round(screen.Dpi*100.0/96)+"%",13,Ink("#C0D4F1"),false);
                DockPanel.SetDock(stats,Dock.Right);heading.Children.Add(stats);
                heading.Children.Add(Text(T("screen",Number(screen)),15,Ink("#EFF6FF"),true));
                panel.Children.Add(heading);
                var map=new Canvas{Width=work.Width*ratio,Height=work.Height*ratio};
                var border=new Border{Child=map,HorizontalAlignment=HorizontalAlignment.Center,Background=Ink("#0B1628"),
                    BorderThickness=new Thickness(1),BorderBrush=Ink("#527196"),CornerRadius=new CornerRadius(10),
                    Padding=new Thickness(4),Margin=new Thickness(0,0,0,12)};
                panel.Children.Add(border);
                foreach(var slot in slots){
                    var box=slot.Target;
                    int idx=Session.Items.IndexOf(slot.Window);
                    var color=(SolidColorBrush)Accent(idx);
                    var start=color.Color;start.A=105;
                    var end=color.Color;end.A=28;
                    double w=Math.Max(1,box.Width*ratio-4), h=Math.Max(1,box.Height*ratio-4);
                    string size=box.Width+" × "+box.Height;
                    var grid=new Grid();
                    var tile=new Border{Child=grid,Width=w,Height=h,BorderBrush=color,BorderThickness=new Thickness(1),
                        CornerRadius=new CornerRadius(6),Background=new LinearGradientBrush(start,end,60),ClipToBounds=true};
                    string desc=T("zone",idx+1)+"  "+slot.Window.Title+"  "+size;
                    tile.ToolTip=desc;NameOf(tile,desc);
                    Canvas.SetLeft(tile,(box.X-work.X)*ratio+2);
                    Canvas.SetTop(tile,(box.Y-work.Y)*ratio+2);
                    map.Children.Add(tile);
                    var body=new StackPanel{VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(6,0,6,0)};
                    var index=Text((idx+1).ToString("00"),h>120?28:17,color,true);
                    index.HorizontalAlignment=HorizontalAlignment.Center;
                    body.Children.Add(index);
                    if(w>85 && h>72) {
                        var title=Text(slot.Window.Title,15,Ink("#F3F8FF"),true);
                        title.TextAlignment=TextAlignment.Center;
                        title.Margin=new Thickness(0,4,0,0);body.Children.Add(title);
                    }
                    if(w>120 && h>110){
                        var dimensions=Text(size,13,Ink("#D6E6F9"),false);
                        dimensions.HorizontalAlignment=HorizontalAlignment.Center;
                        dimensions.Margin=new Thickness(0,4,0,0);body.Children.Add(dimensions);
                    }
                    grid.Children.Add(body);
                    if(w>150 && h>135){
                        var dots=new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Left,
                            VerticalAlignment=VerticalAlignment.Top,Margin=new Thickness(10)};
                        for(int j=0;j<3;j++)dots.Children.Add(new Ellipse{Width=5,Height=5,Fill=color,Margin=new Thickness(0,0,4,0)});
                        grid.Children.Add(dots);
                    }
                }
            }
        }
    }
}
