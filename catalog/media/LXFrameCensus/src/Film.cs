using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;

namespace LXFrameCensus
{
    public sealed partial class Studio : UserControl
    {

        int Slots { get {return compact?5:7;} }

        static Button Nav(Button b,string desc)
        {
            b.Padding=new Thickness(7,1,7,3);
            b.MinWidth=31;
            b.FontSize=17;
            b.Margin=Gap(left:6);
            b.ToolTip=desc;
            AutomationProperties.SetName(b,desc);
            return b;
        }

        void AddFilm(StackPanel body)
        {
            var controls=new DockPanel();
            back=Nav(Act("prev","‹",()=> {Current.Position=Math.Max(0,Position-Slots); DrawStrip();}),L("Previous frames","上一组帧"));
            forward=Nav(Act("next","›",()=> {Current.Position+=Slots; DrawStrip();}),L("Next frames","下一组帧"));
            Pin(controls,forward,Dock.Right);
            Pin(controls,back,Dock.Right);
            pageLabel=Text("",compact?12:13,Muted,true);
            pageLabel.FontFamily=Mono;
            pageLabel.Margin=Gap(right:4);
            Pin(controls,pageLabel,Dock.Right);
            controls.Children.Add(Text(L("Frame strip","帧序列"),compact?15:17,Paper,true));
            body.Children.Add(controls);
            strip=new StackPanel();
            var film=PanelBox(strip,Night,new Thickness(7,6,7,6),new Thickness(1));
            film.CornerRadius=new CornerRadius(6);
            film.Margin=Gap(top:8,bottom:compact?11:19);
            body.Children.Add(film);
            DrawStrip();
        }

        UniformGrid Perforations()
        {
            var holes=new UniformGrid { Rows=1 };
            for(int i=0;i<Slots*5;i++)
                holes.Children.Add(new Border { Background=Art.Ink("#46535D"), Height=compact?5:7, Width=compact?9:12,
                    CornerRadius=new CornerRadius(1.5) });
            return holes;
        }

        void DrawStrip()
        {
            strip.Children.Clear();
            var r=Active;
            long end=Math.Min(r.Expected,Position+Slots);
            back.IsEnabled=Position>0;
            forward.IsEnabled=end<r.Expected;
            pageLabel.Text=r.Shot.Format(r.First+Position*r.Step)+" – "+r.Shot.Format(r.First+(end-1)*r.Step);
            strip.Children.Add(Perforations());
            var frames=new UniformGrid {Rows=1,Columns=Slots,Margin=Gap(top:7,bottom:7)};
            for(long i=Position;i<end;i++)
            {
                long n=r.First+i*r.Step;
                List<Frame> files;
                bool gap=!r.Shot.Frames.TryGetValue(n,out files);
                var slot=new StackPanel { Margin=Gap(left:3,right:3) };
                var box=new Grid {Height=compact?49:71, ClipToBounds=true};
                var outline=new Border {Child=box,BorderThickness=new Thickness(1),BorderBrush=Hair,Background=Base};
                Brush code=Paper;
                string label=r.Shot.Format(n);
                if (gap)
                {
                    code=Coral;
                    outline.BorderBrush=Coral;
                    outline.Background=Art.Ink("#382429");
                    var missing=Text(L("Missing","缺帧"),compact?12:14,Coral,true);
                    missing.HorizontalAlignment=HorizontalAlignment.Center;
                    box.Children.Add(missing);
                    slot.ToolTip=label+"  "+missing.Text;
                }
                else
                {
                    var f=files.FirstOrDefault(x=>x.Size!=null);
                    var preview=f!=null ? f.Preview():null;
                    if(preview!=null)
                        box.Children.Add(new Image {Source=preview,Stretch=Stretch.Uniform});
                    else
                    {
                        var failure=Wrap(L("No preview","无预览"),12,Amber);
                        failure.TextAlignment=TextAlignment.Center;
                        box.Children.Add(failure);
                    }
                    if(files.Count>1 || f==null || f.Size!=r.UsualSize)
                    {
                        code=Amber;
                        outline.BorderBrush=Amber;
                        var tag=Text(files.Count>1 ? "×"+files.Count : "!",12,Night,true);
                        var flag=PanelBox(tag,Amber,new Thickness(5,0,5,1),new Thickness(0));
                        flag.HorizontalAlignment=HorizontalAlignment.Right;
                        flag.VerticalAlignment=VerticalAlignment.Top;
                        box.Children.Add(flag);
                    }
                    slot.ToolTip=String.Join("\n",files.Select(x=>x.FileName+"   "+(x.Size??L("Unreadable","无法读取"))));
                }
                slot.Children.Add(outline);
                var number=Text(label,compact?12:14,code,true);
                number.FontFamily=Mono;
                number.TextAlignment=TextAlignment.Center;
                number.TextWrapping=TextWrapping.Wrap;
                number.Margin=Gap(top:4);
                slot.Children.Add(number);
                AutomationProperties.SetName(slot,label+" "+slot.ToolTip);
                frames.Children.Add(slot);
            }
            strip.Children.Add(frames);
            strip.Children.Add(Perforations());
        }

        const int PerPage=20;
        void AddLedger(StackPanel body)
        {
            ledger=new StackPanel();
            body.Children.Add(ledger);
            DrawLedger();
        }

        void DrawLedger()
        {
            ledger.Children.Clear();
            var r=Active;
            var nav=new DockPanel();
            int lastPage=(r.Issues.Count-1)/PerPage;
            if(lastPage>0)
            {
                var right=Nav(Make("›",()=>{Current.Page++;DrawLedger();ledger.BringIntoView();}),L("Next issues","后一页问题"));
                var left=Nav(Make("‹",()=>{Current.Page--;DrawLedger();ledger.BringIntoView();}),L("Previous issues","前一页问题"));
                right.IsEnabled=Current.Page<lastPage;
                left.IsEnabled=Current.Page>0;
                Pin(nav,right,Dock.Right);
                Pin(nav,left,Dock.Right);
            }
            string summary=Chinese ? String.Format("缺帧 {0}    ·    重复帧号 {1}    ·    尺寸待查 {2}",r.Missing,r.Duplicates,r.Sizes)
                : r.Missing+" missing    ·    "+r.Duplicates+(r.Duplicates==1?" duplicate number":" duplicate numbers")
                    +"    ·    "+r.Sizes+(r.Sizes==1?" size mismatch":" size mismatches");
            var title=Wrap(summary,compact?14:16,Paper);
            title.FontWeight=FontWeights.SemiBold;
            nav.Children.Add(title);
            nav.Margin=Gap(bottom:10);
            ledger.Children.Add(nav);
            if(r.Issues.Count==0)
            {
                ledger.Children.Add(Wrap(L("No issues in this range. Set known limits to check both ends.",
                    "当前范围内未发现问题。填写已知首尾帧后可检查两端。"),14,Mint));
                return;
            }
            var columns=Columns(L("Frame","帧号"),L("Issue","问题"),L("Task or file","任务或文件"),Muted,true);
            ledger.Children.Add(PanelBox(columns,PanelInk,new Thickness(10,7,10,7),Gap(bottom:1)));
            foreach (var item in r.Issues.Skip(Current.Page*PerPage).Take(PerPage))
            {
                var issue=item;
                string range=r.Shot.Format(issue.Start);
                if(issue.End!=issue.Start) range+="–"+r.Shot.Format(issue.End);
                string label=issue.Label(Chinese);
                long count=(issue.End-issue.Start)/r.Step+1;
                string task=issue.Kind=="gap" ? L("Rerender","重渲")+"  ·  "+
                    count+(Chinese?" 帧":(count==1?" frame":" frames")) : issue.Detail;
                var line=Columns(range,label,task,issue.Kind=="gap"?Coral:Amber,false);
                var jump=Make(range+"  "+label+"  "+task,()=>{
                    Current.Position=Math.Max(0,Math.Min(r.Expected-Slots,(issue.Start-r.First)/r.Step-Slots/2));
                    DrawStrip();
                    strip.BringIntoView();
                });
                jump.Content=line;
                jump.HorizontalContentAlignment=HorizontalAlignment.Stretch;
                jump.Background=Brushes.Transparent;
                jump.BorderThickness=Gap(bottom:1);
                jump.BorderBrush=Hair;
                jump.Padding=new Thickness(10,compact?7:10,10,compact?7:10);
                jump.ToolTip=L("Show nearby frames","查看附近的帧");
                ledger.Children.Add(jump);
            }
        }

        Grid Columns(string n,string reason,string task,Brush tint,bool heading)
        {
            var row=new Grid();
            row.ColumnDefinitions.Add(new ColumnDefinition {Width=new GridLength(compact?102:162)});
            row.ColumnDefinitions.Add(new ColumnDefinition {Width=new GridLength(compact?112:145)});
            row.ColumnDefinitions.Add(new ColumnDefinition());
            var number=Wrap(n,heading?13:14,heading?Muted:Paper);
            if(!heading) number.FontFamily=Mono;
            var cause=Wrap(reason,compact?13:14,tint);
            var details=Wrap(task,compact?12:14,Muted);
            int col=0;
            foreach(var text in new[]{number,cause,details})
            {
                text.FontWeight=heading || text==cause ? FontWeights.SemiBold:FontWeights.Normal;
                text.Margin=Gap(right:6);
                Grid.SetColumn(text,col++);
                row.Children.Add(text);
            }
            return row;
        }
    }
}
