using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Ferry
{
    public sealed partial class Desk
    {
        int page;
        Chapter lastChapter;
        double lastWidth,lastHeight;
        List<List<FrameworkElement>> cached;
        readonly Dictionary<string,BitmapImage> decoded=new Dictionary<string,BitmapImage>();
        readonly List<int> firstLines = new List<int>();
        static BitmapImage Bitmap(byte[] bytes)
        {
            using(var input=new MemoryStream(bytes))
            {
                var image=new BitmapImage();
                image.BeginInit();
                image.CacheOption=BitmapCacheOption.OnLoad;
                image.StreamSource=input;
                image.EndInit();
                image.Freeze();
                return image;
            }
        }
        string Advice(string code)
        {
            switch(code)
            {
                case "image": return L("Check the PNG or JPEG file","请检查 PNG 或 JPEG 图片");
                case "anchor": return L("Fix the heading link","请核对标题锚点");
                case "chapter": return L("Add the linked chapter or fix its path","请添加目标章节或改正路径");
                case "unsafe": return L("Use a local relative path","请使用文稿内的本地相对路径");
                case "math": return L("Formula kept as text","公式将按纯文本保留");
                case "html": return L("HTML shown as text","HTML 将显示为纯文本");
                case "empty": return L("Add text to this chapter","请补充章节正文");
                case "fence": return L("Close the code fence","请闭合代码块");
                default: return L("Check local access, UTF-8 and size","检查本地权限、UTF-8 编码和大小");
            }
        }

        void Stat(string text,string count,bool warn)
        {
            var row=new DockPanel();
            row.Children.Add(new TextBlock { Text=warn?"!":sources.Count==0?"○":"✓", Width=25, FontSize=16, FontWeight=FontWeights.Bold,
                Foreground=Color(warn?"#953D21":sources.Count==0?"#526879":"#206B56") });
            var value=new TextBlock { Text=count, FontWeight=FontWeights.SemiBold, VerticalAlignment=VerticalAlignment.Center };
            DockPanel.SetDock(value,Dock.Right); row.Children.Add(value);
            row.Children.Add(new TextBlock { Text=text, VerticalAlignment=VerticalAlignment.Center });
            Get<StackPanel>("Summary").Children.Add(new Border { BorderBrush=Color("#D9DED9"),
                BorderThickness=new Thickness(0,0,0,1),Padding=new Thickness(0,12,0,12),Child=row });
        }
        void Findings()
        {
            var panel=Get<StackPanel>("Findings");
            panel.Children.Clear();
            Get<StackPanel>("Summary").Children.Clear();
            bool has=sources.Count>0;
            string dash="—";
            Label("CheckIntro").Text=!has ? L("Checks run when you add files.","添加文稿后自动检查。")
                : Book.Errors>0 ? L("Resolve these issues before export. Select one to see the page.","请先处理问题。选择下方记录即可定位校样。")
                : Book.Issues.Count>0 ? L("Review the notes below.","请查看下方提示。")
                : L("All checks passed.","全部检查通过。");
            Stat(L("Chapters","章节"),has?sources.Count.ToString():dash,Book.Issues.Any(i=>i.Code=="read"||i.Code=="empty"));
            Stat(L("Embedded images","已嵌入图片"),has?Book.Images.Count.ToString():dash,Book.Issues.Any(i=>i.Code=="image"||i.Code=="unsafe"));
            Stat(L("Internal links","内部链接"),has?Book.Links.ToString():dash,Book.Issues.Any(i=>i.Code=="chapter"||i.Code=="anchor"||i.Code=="unsafe"));
            if (showChecks)
            {
                var check=new Button { Content=L("Recheck files (F5)","重新检查文件 (F5)"),Margin=new Thickness(0,5,0,8),IsEnabled=has };
                check.Click+=delegate {Rescan(Index);};
                panel.Children.Add(check);
            }
            if (Book.Issues.Count==0)
            {
                var text=new TextBlock { TextWrapping=TextWrapping.Wrap,LineHeight=21,Margin=new Thickness(0,14,0,0), Foreground=Color("#536573") };
                text.Text=note=="saved"?L("Your EPUB is ready. Open it in a reader to check the layout.","电子书已保存，请用阅读器核对排版。"):
                    has?L("Edited a source file? Recheck to load your changes.","修改过源文件？重新检查即可载入最新内容。"):
                    L("Keep PNG and JPEG images in each chapter’s folder or its subfolders. Add every chapter you link to.","PNG 和 JPEG 图片应放在各章所在目录或其子目录。请添加所有被引用的章节。");
                panel.Children.Add(text);
                return;
            }
            foreach (var issue in Book.Issues.OrderBy(x=>x.Warning).ThenBy(x=>Book.Chapters.IndexOf(x.Chapter)).ThenBy(x=>x.Line))
            {
                string where=Path.GetFileName(issue.Chapter.Source)+"   ·   "+L("Line ","第 ")+issue.Line+L(""," 行");
                string message=Advice(issue.Code);
                var items=new StackPanel();
                items.Children.Add(new TextBlock { Text=where,FontSize=13,FontWeight=FontWeights.SemiBold,TextWrapping=TextWrapping.Wrap });
                items.Children.Add(new TextBlock { Text=message,TextWrapping=TextWrapping.Wrap, Margin=new Thickness(0,4,0,0),
                    Foreground=Color(issue.Warning?"#7E591D":"#9B3829") });
                if (issue.Detail!="") items.Children.Add(new TextBlock {Text=issue.Detail,FontWeight=FontWeights.Normal,TextWrapping=TextWrapping.Wrap});
                var btn=new Button { Content=items,Margin=new Thickness(0,5,0,2),Padding=new Thickness(8),Background=Color("#FFFBF1") };
                AutomationProperties.SetName(btn,where+" "+message+" "+issue.Detail);
                btn.Click+=delegate { Jump(Book.Chapters.IndexOf(issue.Chapter),issue.Line); };
                panel.Children.Add(btn);
            }
        }

        void Jump(int index,int line)
        {
            updating=true;
            chapters.SelectedIndex=index;
            chapters.ScrollIntoView(chapters.SelectedItem);
            showChecks=false; cover=false; page=0; updating=false;
            Paint(); UpdateLayout(); Paginate();
            for(int n=0;n<firstLines.Count && firstLines[n]<=line;n++) page=n;
            Paginate();
        }
        void Turn(int delta) { page+=delta; Paginate(); }
        void Proof()
        {
            bool has=Index>=0;
            Visible("Paper",!cover);
            Visible("Start",!has && !cover);
            Visible("Pager",has && !cover);
            Visible("Sheet",has && !cover);
            Visible("Jacket",cover);
            if(cover) Get<Image>("Jacket").Source=Bitmap(Art.Render(title.Text,author.Text));
            else if (has) Paginate();
        }
        TextBlock Line(Block b,string text)
        {
            bool heading=b.Tag.StartsWith("h");
            var line=new TextBlock { TextWrapping=TextWrapping.Wrap,
                FontSize=heading ? (b.Tag=="h1"?(compact?23:31):21) : b.Tag=="pre"?14:compact?15:17,
                FontFamily=new FontFamily(b.Tag=="pre"?"Consolas, Microsoft YaHei UI":"Georgia, Microsoft YaHei UI"),
                Margin=new Thickness(0,0,0,heading?12:9),
                Foreground=Color(b.Tag=="blockquote"?"#645535":"#19344A") };
            if(heading) line.FontWeight=FontWeights.SemiBold;
            line.LineHeight=line.FontSize*(heading?1.22:1.48);
            if (text!=null) line.Text=text;
            else
            {
                if (b.Tag=="li") line.Inlines.Add("•  ");
                foreach (var part in b.Parts)
                {
                    if (part.Kind=="img" && part.Url!=null) continue;
                    var run=new Run(part.Text);
                    if (part.Kind=="code") run.FontFamily=new FontFamily("Consolas");
                    if (part.Kind=="em" || b.Tag=="blockquote") run.FontStyle=FontStyles.Italic;
                    if (part.Kind=="strong") run.FontWeight=FontWeights.Bold;
                    if (part.Target!=null && part.Url==null) { run.Foreground=Color("#A53927"); run.Text="! "+part.Text; }
                    if (part.Kind=="a" && part.Url!=null)
                    {
                        var link=new Hyperlink(run) { Foreground=Color("#176075") };
                        link.Click+=delegate {
                            var url=part.Url.Split('#');
                            int i=Book.Chapters.FindIndex(x=>x.File==url[0]);
                            var dest=url.Length==1 ? null : Book.Chapters[i].Blocks.FirstOrDefault(x=>x.Id==url[1]);
                            Jump(i,dest==null?1:dest.Line);
                        };
                        line.Inlines.Add(link);
                    }
                    else line.Inlines.Add(run);
                }
            }
            return line;
        }

        void Paginate()
        {
            if (Index<0 || cover || showChecks || updating) return;
            var body=Get<StackPanel>("Body");
            double w=body.ActualWidth, h=body.ActualHeight;
            if (w<70 || h<55) return;
            Label("Running").Text=title.Text;
            Label("Folio").Text=L("Chapter ","第 ")+(Index+1).ToString("00")+L(""," 章");
            var chapter=Book.Chapters[Index];
            if (chapter==lastChapter && lastWidth==w && lastHeight==h && cached!=null)
            {
                DrawPage(body,cached);
                return;
            }
            lastWidth=w; lastHeight=h; lastChapter=chapter;
            cached=null; decoded.Clear();
            var pages=new List<List<FrameworkElement>> {new List<FrameworkElement>()};
            firstLines.Clear(); firstLines.Add(1);
            double used=0;
            var size=new Size(w,double.PositiveInfinity);
            Action<FrameworkElement,int> add=(el,number)=>{
                el.Measure(size);
                double height=el.DesiredSize.Height;
                if(used>0 && used+height>h)
                {
                    pages.Add(new List<FrameworkElement>()); firstLines.Add(number); used=0;
                }
                pages.Last().Add(el); used+=height;
            };
            foreach(var b in Book.Chapters[Index].Blocks)
            {
                var line=Line(b,null);
                if(line.Inlines.Count!=0)
                {
                    line.Measure(size);
                    if(line.DesiredSize.Height<=h) add(line,b.Line);
                    else
                    {
                        string plain=string.Concat(b.Parts.Where(p=>p.Kind!="img" || p.Url==null).Select(p=>p.Text));
                        int offset=0;
                        while (offset<plain.Length)
                        {
                            int low=1, high=Math.Min(plain.Length-offset,16384);
                            while(low<high)
                            {
                                int mid=(low+high+1)/2;
                                var sample=Line(b,plain.Substring(offset,mid));
                                sample.Measure(size);
                                if(sample.DesiredSize.Height<=h) low=mid;
                                else high=mid-1;
                            }
                            if(low>1 && char.IsHighSurrogate(plain[offset+low-1])) low--;
                            if(offset+low<plain.Length && low>20)
                            {
                                int space=plain.LastIndexOf(' ',offset+low-1,Math.Min(low,25));
                                if(space>offset) low=space-offset+1;
                            }
                            add(Line(b,plain.Substring(offset,low)),b.Line);
                            offset+=low;
                        }
                    }
                }
                foreach(var part in b.Parts.Where(x=>x.Kind=="img" && x.Url!=null))
                {
                    var image=Book.Images.First(x=>x.File==part.Url);
                    BitmapImage source;
                    if (!decoded.TryGetValue(part.Url,out source))
                    {
                        using(var input=new MemoryStream(image.Data))
                        {
                            source=new BitmapImage();
                            source.BeginInit(); source.CacheOption=BitmapCacheOption.OnLoad;
                            // PNG IHDR dimensions are big-endian. Bound both axes, including tall scans.
                            int iw=image.Data[18]*256+image.Data[19], ih=image.Data[22]*256+image.Data[23];
                            if (iw>=ih) source.DecodePixelWidth=Math.Min(iw,Math.Min(1080,(int)w*2));
                            else source.DecodePixelHeight=Math.Min(ih,Math.Min(1080,(int)h*2));
                            source.StreamSource=input; source.EndInit(); source.Freeze();
                        }
                        decoded[part.Url]=source;
                    }
                    var visual=new Image { Source=source, MaxWidth=w, MaxHeight=h*.52, Margin=new Thickness(0,3,0,14),Stretch=Stretch.Uniform };
                    AutomationProperties.SetName(visual,part.Text);
                    add(visual,b.Line);
                }
            }
            cached=pages;
            DrawPage(body,pages);
        }
        void DrawPage(StackPanel body,List<List<FrameworkElement>> pages)
        {
            page=Math.Max(0,Math.Min(page,pages.Count-1));
            body.Children.Clear();
            foreach(var item in pages[page]) body.Children.Add(item);
            Label("Page").Text=(page+1)+"  /  "+pages.Count;
            Btn("Previous").IsEnabled=page>0;
            Btn("Next").IsEnabled=page+1<pages.Count;
        }
    }
}
