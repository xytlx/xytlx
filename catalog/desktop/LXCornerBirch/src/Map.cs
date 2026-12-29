using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Birch {
    internal sealed partial class Board {
        // All displays use one scale. Pad the canvas for very small screens by scrolling.
        readonly ScrollViewer viewport=new ScrollViewer {HorizontalScrollBarVisibility=ScrollBarVisibility.Auto,
            VerticalScrollBarVisibility=ScrollBarVisibility.Auto,Focusable=false};
        static DrawingBrush Wallpaper() {
            var art=new DrawingGroup();
            using(var g=art.Open()) {
                g.DrawRectangle(new LinearGradientBrush(Color.FromRgb(25,42,111),Color.FromRgb(36,99,185),27),null,new Rect(0,0,520,300));
                g.DrawGeometry(Paint("#2150BE"),null,Geometry.Parse("M0,151 Q128,96 279,201 T520,168 L520,300 H0Z"));
                g.DrawGeometry(Paint("#3875E3"),null,Geometry.Parse("M0,172 C165,80 172,330 520,126 V300 H0Z"));
                g.DrawGeometry(Paint("#30B7CD"),null,Geometry.Parse("M0,273 C148,136 288,376 520,155 V300 H0Z"));
                g.DrawGeometry(Paint("#164B99"),null,Geometry.Parse("M0,287 C150,135 270,390 520,180 V300 H0Z"));
                g.DrawGeometry(Paint("#152D74"),null,Geometry.Parse("M0,234 C195,154 314,351 520,218 V300 H0Z"));
            }
            return new DrawingBrush(art){Stretch=Stretch.Fill};
        }
        void CreateMap() {
            map.Children.Clear();numbers.Clear();Corners.Clear();monitors.Clear();
            if(mapSurface.Child==map) {
                mapSurface.Child=null;viewport.Content=map;mapSurface.Child=viewport;
                mapSurface.SizeChanged+=delegate{ArrangeMap();};
            }
            var paper=Wallpaper();
            for(int i=0;i<screens.Length;i++) {
                var pane=new Grid();
                var screen=new Border{Background=paper,BorderThickness=new Thickness(3),CornerRadius=new CornerRadius(13),Child=pane};
                map.Children.Add(screen);monitors.Add(screen);
                var label=Text(40,true);label.Text=(i+1).ToString();label.Foreground=Brushes.White;
                label.HorizontalAlignment=HorizontalAlignment.Center;label.IsHitTestVisible=false;
                numbers.Add(label);pane.Children.Add(label);
                for(int k=0;k<4;k++) {
                    var button=Btn();Corners.Add(button);
                    button.Padding=new Thickness(0);button.MinHeight=0;
                    button.VerticalAlignment=k<2?VerticalAlignment.Top:VerticalAlignment.Bottom;
                    button.HorizontalAlignment=k%2==0?HorizontalAlignment.Left:HorizontalAlignment.Right;
                    button.BorderThickness=new Thickness(2);
                    int m=i,c=k;
                    button.Click+=delegate{selectedScreen=m;corner=c;PaintAll();};
                    pane.Children.Add(button);
                }
            }
            ArrangeMap();
        }
        void ArrangeMap() {
            if(screens.Length==0 || mapSurface.ActualWidth<20 || mapSurface.ActualHeight<20)return;
            int x=screens.Min(d=>d.X),y=screens.Min(d=>d.Y);
            int w=screens.Max(d=>d.X+d.W)-x,h=screens.Max(d=>d.Y+d.H)-y;
            double width=mapSurface.ActualWidth-2,height=mapSurface.ActualHeight-2;
            // 120 leaves room for two 40-unit buttons, focus borders and the release badge.
            double scale=Math.Max(Math.Min(width/w,height/h),120.0/screens.Min(d=>Math.Min(d.W,d.H)));
            map.Width=Math.Ceiling(w*scale);map.Height=Math.Ceiling(h*scale);
            for(int i=0;i<screens.Length;i++) {
                var d=screens[i];var b=monitors[i];
                Canvas.SetLeft(b,(d.X-x)*scale+4);Canvas.SetTop(b,(d.Y-y)*scale+4);
                b.Width=d.W*scale-8;b.Height=d.H*scale-8;
                double small=Math.Min(b.Width,b.Height);
                numbers[i].FontSize=Math.Min(52,small*0.18);
                for(int j=0;j<4;j++) {
                    var button=Corners[4*i+j];
                    button.Width=button.Height=Math.Max(40,Math.Min(50,small*0.19));
                    button.Margin=new Thickness(Math.Min(15,small*0.045));
                }
            }
        }
        void PaintMap() {
            for(int i=0;i<screens.Length;i++) {
                var d=screens[i];
                monitors[i].BorderBrush=Paint(i==selectedScreen?"#2352CB":"#6479AB");
                for(int k=0;k<4;k++) {
                    var button=Corners[4*i+k];
                    bool selected=i==selectedScreen && k==corner;
                    int action=(int)Settings.Get(d.Key(k)).Kind;
                    string hint=L("switcher",L("display",i+1),L("corner"+k),L("opt"+action));
                    NameOf(button,selected?L("choice",hint):hint);button.ToolTip=hint;
                    button.Background=Paint(selected?"#FFFFFF":action==0?"#252F69AC":"#92F5E1");
                    button.BorderBrush=Paint(selected?"#64F6EF":action==0?"#AFCCFF":"#92F5E1");
                    var symbol=Glyph(action==0?"add":"opt"+action,
                        action==0&&!selected?Brushes.White:Paint("#143E9A"),22);
                    var grid=new Grid();Place(grid,symbol);
                    if(selected) {
                        var mark=new Border{Width=16,Height=16,CornerRadius=new CornerRadius(8),Background=Paint("#144BC9"),
                            HorizontalAlignment=HorizontalAlignment.Right,VerticalAlignment=VerticalAlignment.Bottom,
                            Margin=new Thickness(0,0,-6,-6),Child=Glyph("check",Brushes.White,12)};
                        grid.HorizontalAlignment=HorizontalAlignment.Stretch;Place(grid,mark);
                    }
                    button.HorizontalContentAlignment=HorizontalAlignment.Stretch;
                    button.Content=grid;
                }
            }
        }
    }
}
