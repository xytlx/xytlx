using System;
using System.Globalization;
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
    public sealed partial class Studio
    {
        void Refresh()
        {
            if(rebuilding) return;
            rebuilding=true;
            if(detail!=null && LoadedBatch) Current.Scroll=detail.VerticalOffset;
            Actions.Clear();
            Language=XmlLanguage.GetLanguage(Chinese?"zh-CN":"en-US");
            var surface=new DockPanel();
            var bar=new DockPanel();
            var icon=new Image { Source=Art.Icon(), Width=compact?33:40, Margin=Gap(right:10) };
            Pin(bar,icon,Dock.Left);
            Pin(bar,Text("LXFrameCensus",compact?17:21,Paper,true),Dock.Left);
            var languages=Row();
            foreach(string id in new[]{"en","zh"})
            {
                bool zh=id=="zh";
                var b=Act(id,zh ? "简体中文":"English",()=>Switch(zh));
                b.Padding=new Thickness(compact?7:11,6,compact?7:11,6);
                b.Background=zh==Chinese?Art.Ink("#21413F"):Brushes.Transparent;
                b.BorderBrush=zh==Chinese?Art.Ink("#588E83"):Brushes.Transparent;
                b.Foreground=zh==Chinese?Mint:Muted;
                AutomationProperties.SetName(b,b.Content+(zh==Chinese ? L(", selected","，已选中"):""));
                languages.Children.Add(b);
            }
            Pin(bar,languages,Dock.Right);
            var imports=Row();
            imports.HorizontalAlignment=HorizontalAlignment.Center;
            var open=Act("folder",L("Open folder","打开文件夹"),()=>Choose(true),!LoadedBatch);
            var files=Act("files",L("Choose files","选择文件"),()=>Choose(false));
            files.Margin=Gap(left:8);
            imports.Children.Add(open);
            imports.Children.Add(files);
            if(LoadedBatch)
            {
                imports.HorizontalAlignment=HorizontalAlignment.Right;
                imports.Margin=Gap(right:compact?10:24);
                bar.Children.Add(imports);
            }
            else bar.Children.Add(new Border());
            Pin(surface,PanelBox(bar,PanelInk,new Thickness(compact?12:24,compact?9:15,compact?12:24,compact?9:15),
                Gap(bottom:1)),Dock.Top);
            var footer=new DockPanel();
            var cancel=Act("cancel",L("Cancel","取消"),Cancel);
            Pin(footer,cancel,Dock.Right);
            if(LoadedBatch)
            {
                var export=Act("export",L("Export rerender list","导出重渲清单"),Export,true);
                export.Margin=Gap(left:10);
                export.ToolTip=L("Save missing ranges and review items for all shots as a new TSV.","将所有镜头的缺帧与复核项存为新 TSV。");
                Pin(footer,export,Dock.Right);
            }
            Status=Wrap("",compact?13:14,Muted);
            Status.MaxHeight=compact?55:68;
            AutomationProperties.SetLiveSetting(Status,AutomationLiveSetting.Polite);
            footer.Children.Add(Status);
            Pin(surface,PanelBox(footer,PanelInk,new Thickness(compact?14:25,compact?9:14,compact?14:25,compact?9:14),
                Gap(top:1)),Dock.Bottom);
            if(!LoadedBatch)
            {
                var stack=new StackPanel { VerticalAlignment=VerticalAlignment.Center, Margin=new Thickness(18,10,18,16) };
                stack.Children.Add(new Image {Source=Art.Slate(),Height=compact?105:202,Margin=Gap(bottom:compact?6:24)});
                var title=Text(L("Check a render sequence","检查渲染序列"),compact?23:32,Paper,true);
                title.HorizontalAlignment=HorizontalAlignment.Center;
                stack.Children.Add(title);
                var intro=Wrap(L("Drop a folder or numbered PNG and JPEG files here.","将文件夹或带帧号的 PNG 和 JPEG 文件拖到这里。"),compact?14:17,Muted);
                intro.TextAlignment=TextAlignment.Center;
                intro.Margin=Gap(top:8,bottom:compact?16:26);
                stack.Children.Add(intro);
                stack.Children.Add(imports);
                var help=Wrap(L("Find gaps, repeated numbers and size changes before you render again.",
                    "先找出断号、重复帧号和尺寸变化，再导出重渲清单。"),compact?13:14,Muted);
                help.Margin=Gap(top:compact?13:23);
                help.TextAlignment=TextAlignment.Center;
                stack.Children.Add(help);
                var zone=PanelBox(stack,Art.Ink("#151E27"),new Thickness(0),new Thickness(1));
                zone.CornerRadius=new CornerRadius(12);
                zone.Margin=new Thickness(compact?14:42,compact?12:32,compact?14:42,compact?12:32);
                surface.Children.Add(new ScrollViewer {Content=zone,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,
                    VerticalContentAlignment=VerticalAlignment.Stretch,Focusable=false});
            }
            else
            {
                main=new Grid();
                main.ColumnDefinitions.Add(new ColumnDefinition {Width=new GridLength(compact?164:255)});
                main.ColumnDefinitions.Add(new ColumnDefinition());
                var sidebar=new DockPanel();
                var heading=Text(L("Shots","镜头")+"   "+entries.Count,compact?15:17,Paper,true);
                heading.Margin=new Thickness(16,compact?11:20,6,compact?11:17);
                Pin(sidebar,heading,Dock.Top);
                if(skipped.Count>0)
                {
                    var omitted=Make(L("Skipped","跳过")+"  "+skipped.Count,delegate{
                        MessageBox.Show(Window.GetWindow(this),L("No usable frame number. First 15 files shown.\n\n","没有可用帧号，最多列出前 15 个。\n\n")+
                            String.Join("\n",skipped.Take(15)),"LXFrameCensus",MessageBoxButton.OK,MessageBoxImage.Information);
                    });
                    omitted.Margin=new Thickness(12);
                    Pin(sidebar,omitted,Dock.Bottom);
                }
                Shots=new ListBox { Background=Brushes.Transparent, BorderThickness=new Thickness(0) };
                AutomationProperties.SetName(Shots,L("Shots","镜头"));
                ScrollViewer.SetHorizontalScrollBarVisibility(Shots,ScrollBarVisibility.Disabled);
                foreach(var e in entries) Shots.Items.Add(ShotItem(e));
                Shots.SelectedIndex=selected;
                Shots.SelectionChanged+=delegate {
                    if(rebuilding || Shots.SelectedIndex<0) return;
                    Current.Scroll=detail.VerticalOffset;
                    selected=Shots.SelectedIndex;
                    message="";
                    DetailView();
                    UpdateStatus();
                };
                sidebar.Children.Add(Shots);
                main.Children.Add(PanelBox(sidebar,PanelInk,new Thickness(0),Gap(right:1)));
                detail=new ScrollViewer {VerticalScrollBarVisibility=ScrollBarVisibility.Auto,Focusable=false};
                Grid.SetColumn(detail,1);
                main.Children.Add(detail);
                DetailView();
                surface.Children.Add(main);
                Shots.ScrollIntoView(Shots.SelectedItem);
            }
            Content=surface;
            UpdateStatus();
            rebuilding=false;
        }

        ListBoxItem ShotItem(Edit edit)
        {
            var r=edit.Report;
            var stack=new StackPanel();
            var label=Text(r.Shot.Name,compact?14:16,Paper,true);
            label.ToolTip=r.Shot.Name;
            stack.Children.Add(label);
            string state=edit.Dirty?L("Edited","有更改") : r.Missing>0 ? (Chinese ? "缺 "+r.Missing+" 帧" : r.Missing+" missing") :
                r.Issues.Count==0 ? L("Clear","正常"):L("Review","复核");
            var sub=Text(r.Shot.Files+(Chinese?" 个文件":r.Shot.Files==1?" file":" files")+"   ·   "+state, compact?12:13,
                edit.Dirty?Amber:r.Missing>0 ? Coral : r.Issues.Count==0 ? Mint:Amber);
            sub.Margin=Gap(top:5);
            sub.ToolTip=sub.Text;
            stack.Children.Add(sub);
            var item=new ListBoxItem {Content=stack};
            AutomationProperties.SetName(item,label.Text+" "+sub.Text);
            return item;
        }

        void UpdateItem()
        {
            var item=(ListBoxItem)Shots.Items[selected];
            var replacement=ShotItem(Current);
            object content=replacement.Content;
            replacement.Content=null;
            item.Content=content;
            AutomationProperties.SetName(item,AutomationProperties.GetName(replacement));
        }

        void Apply(bool reset)
        {
            var edit=Current;
            var d=reset?new[]{"","","1","24"}:edit.Draft;
            long from=Active.Shot.Min,to=Active.Shot.Max,step;
            double fps;
            if((d[0]!="" && !long.TryParse(d[0],NumberStyles.None,Inv,out from)) ||
               (d[1]!="" && !long.TryParse(d[1],NumberStyles.None,Inv,out to)) || from>to || to>Report.MaxNumber)
            { Notify("range"); return; }
            if(!long.TryParse(d[2],NumberStyles.None,Inv,out step) || step<1 || step>Report.MaxNumber ||
                !double.TryParse(d[3].Replace(',','.'),NumberStyles.AllowDecimalPoint,Inv,out fps) || !(fps>=.001 && fps<=1000))
            { Notify("timing"); return; }
            edit.Report=Report.Build(Active.Shot,from,to,step,fps);
            edit.Saved=(string[])d.Clone();
            edit.Draft=d;
            edit.Scroll=edit.Position=edit.Page=0;
            UpdateItem();
            DetailView();
            Notify("");
        }

        void DetailView()
        {
            var edit=Current;
            var r=Active;
            var shot=r.Shot;
            var body=new StackPanel {Margin=new Thickness(compact?13:27,compact?12:21,compact?13:27,20)};
            var header=new DockPanel();
            var time=Text(r.Expected+(Chinese?" 帧":r.Expected==1?" frame":" frames")+"   /   "+r.Seconds.ToString("0.000",Inv)+L(" s"," 秒"),
                compact?14:18,Mint,true);
            time.ToolTip=L("Expected positions divided by playback fps.","预计帧数除以播放帧率。");
            time.Margin=Gap(left:10);
            Pin(header,time,Dock.Right);
            var title=Text(shot.Name,compact?19:26,Paper,true);
            title.ToolTip=shot.Name;
            header.Children.Add(title);
            body.Children.Add(header);
            var subtitle=Wrap(L("Observed  ","实际范围  ")+shot.Format(shot.Min)+" – "+shot.Format(shot.Max)+"     ·     "+
                shot.Files+(Chinese?" 个文件":shot.Files==1?" file":" files")+"     ·     "+(r.UsualSize??L("No size consensus","无主导尺寸")),compact?12:14,Muted);
            subtitle.Margin=Gap(top:4,bottom:compact?10:18);
            body.Children.Add(subtitle);

            var form=new DockPanel();
            var apply=Act("apply",L("Apply","应用"),()=>Apply(false),false);
            var reset=Act("reset",L("Reset","重置"),()=>Apply(true));
            apply.BorderBrush=Art.Ink("#518578");
            apply.Foreground=Mint;
            reset.ToolTip=L("Restore observed limits, step 1 and 24 fps for this shot.","当前镜头恢复为已观察区间、步长 1、帧率 24。");
            foreach(var b in new[]{reset,apply})
            {
                b.VerticalAlignment=VerticalAlignment.Bottom;
                b.Margin=Gap(left:compact?5:9);
                Pin(form,b,Dock.Right);
            }
            var inputs=new UniformGrid { Rows=1,Columns=4 };
            var labels=new[]{L("First frame","首帧"),L("Last frame","尾帧"),L("Step","步长"),L("FPS","帧率")};
            for (int i=0;i<4;i++)
            {
                int index=i;
                var group=new StackPanel {Margin=Gap(right:compact?5:12)};
                var name=Text(labels[i],compact?12:13,Muted,true);
                name.Margin=Gap(bottom:5);
                group.Children.Add(name);
                var box=new TextBox {Text=edit.Draft[i],Height=compact?33:37,Padding=new Thickness(compact?5:9,0,4,0),
                    VerticalContentAlignment=VerticalAlignment.Center};
                Fields[i]=box;
                AutomationProperties.SetName(box,labels[i]);
                InputMethod.SetIsInputMethodEnabled(box,false);
                var overlay=new Grid();
                overlay.Children.Add(box);
                var hint=Text(L("Auto","自动"),13,Muted);
                hint.IsHitTestVisible=false;
                hint.Margin=Gap(left:compact?7:10);
                hint.Visibility=i<2 && box.Text.Length==0 ? Visibility.Visible:Visibility.Collapsed;
                overlay.Children.Add(hint);
                box.TextChanged+=delegate {
                    edit.Draft[index]=box.Text;
                    hint.Visibility=index<2 && box.Text.Length==0?Visibility.Visible:Visibility.Collapsed;
                    UpdateItem();
                    Notify("");
                };
                box.GotKeyboardFocus+=delegate {box.SelectAll();};
                box.KeyDown+=delegate(object o,KeyEventArgs args) {if(args.Key==Key.Enter) {args.Handled=true;Apply(false);}};
                group.Children.Add(overlay);
                inputs.Children.Add(group);
            }
            form.Children.Add(inputs);
            body.Children.Add(form);
            var note=Wrap(L("Auto uses the first and last files. Step counts from the first frame.",
                "留空时只查已有文件之间的缺帧。步长从首帧起算。"),compact?12:13,Muted);
            note.Margin=Gap(top:7,bottom:compact?10:20);
            body.Children.Add(note);
            AddFilm(body);
            AddLedger(body);
            detail.Content=body;
            detail.ScrollToVerticalOffset(edit.Scroll);
        }
    }
}
