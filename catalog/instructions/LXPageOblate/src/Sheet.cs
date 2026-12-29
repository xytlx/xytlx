using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;
using System.Windows.Automation;

namespace PagePack {
    public sealed partial class Desk {
        static readonly Brush Orange=Color("#9AB8F6"), Main=Color("#F5F4FF"), Muted=Color("#BFC1DD"),
            Surface=Color("#242541"), Line=Color("#474968"), Purple=Color("#494375"),
            Chosen=Color("#2B323A"), Outline=Color("#B1A1FF"), Ink=Color("#1A2027"), Warn=Color("#D3B4F8");
        sealed class Cell {
            public Grid Root;
            public Button Tile,Zoom;
            public TextBlock Label,Check;
            public Image Image;
        }
        readonly Cell[] cells=new Cell[6];
        void BuildTiles() {
            for(int i=1;i<=6;i++) {
                int offset=i-1;
                var cell=cells[offset]=new Cell();
                var root=cell.Root=new Grid {Margin=new Thickness(8)};
                var tile=cell.Tile=new Button {Padding=new Thickness(0),BorderThickness=new Thickness(2),
                    VerticalContentAlignment=VerticalAlignment.Stretch,HorizontalContentAlignment=HorizontalAlignment.Stretch};
                tile.Click+=(s,e)=>Toggle(Start+offset);
                var body=new Grid();
                body.RowDefinitions.Add(new RowDefinition());
                body.RowDefinitions.Add(new RowDefinition {Height=new GridLength(42)});
                cell.Image=new Image {Margin=new Thickness(12,13,12,0),Stretch=Stretch.Uniform};
                RenderOptions.SetBitmapScalingMode(cell.Image,BitmapScalingMode.HighQuality);
                body.Children.Add(cell.Image);
                var footer=new StackPanel {Orientation=Orientation.Horizontal,Margin=new Thickness(13,0,0,0),VerticalAlignment=VerticalAlignment.Center};
                cell.Check=new TextBlock {FontFamily=new FontFamily("Segoe UI Symbol"),FontSize=16,VerticalAlignment=VerticalAlignment.Center};
                cell.Label=new TextBlock {FontSize=14,FontWeight=FontWeights.SemiBold,Margin=new Thickness(8,0,0,0),VerticalAlignment=VerticalAlignment.Center};
                footer.Children.Add(cell.Check);footer.Children.Add(cell.Label);
                Grid.SetRow(footer,1);body.Children.Add(footer);tile.Content=body;root.Children.Add(tile);
                var lens=cell.Zoom=new Button {Style=(Style)View.FindResource("flat"),Width=38,Height=34,Padding=new Thickness(0),
                    HorizontalAlignment=HorizontalAlignment.Right,VerticalAlignment=VerticalAlignment.Bottom,Margin=new Thickness(0,0,5,5)};
                lens.Content=new Path {Data=Geometry.Parse("M14 8 A6 6 0 1 1 2 8 A6 6 0 1 1 14 8 M12 12 L18 18 M5 8 H11 M8 5 V11"),
                    Stroke=Main,StrokeThickness=1.65};
                lens.Click+=(s,e)=>Inspect(Start+offset);
                root.Children.Add(lens);Get<Panel>("Tiles").Children.Add(root);
                View.RegisterName("Tile"+i,tile);View.RegisterName("Zoom"+i,lens);
            }
            for(int i=1;i<=12;i++) {
                int offset=i-1;
                var b=new Button {Style=(Style)View.FindResource("tiny"),FontFamily=new FontFamily("Consolas"),
                    FontSize=16,FontWeight=FontWeights.Bold};
                b.Click+=(s,e)=>Toggle(((Start-1)/12)*12+1+offset);
                Get<Panel>("Track").Children.Add(b);
                View.RegisterName("Rail"+i,b);
            }
        }
        void Active(Button b,bool on) {
            b.Background=on?Purple:Surface;b.BorderBrush=on?Outline:Line;
            AutomationProperties.SetItemStatus(b,on?L("Selected","已选"):L("Not selected","未选"));
        }
        string Page(int n) {return L("Page "+n.ToString("D2"),"第 "+n.ToString("D2")+" 页");}
        void DrawSheet() {
            Visible("Badge",sample);Visible("Detail",detail>0);Visible("Tiles",detail==0);
            Text("File",book==null?"LXPageOblate":book.Name);
            Get<TextBlock>("File").ToolTip=book==null?null:book.Name;
            Text("Summary",Pages==0?L("Open a PDF or load the sample.","打开 PDF 或载入示例。"):
                L(Pages+(Pages==1?" page":" pages")+"   /   Click to select or magnify to inspect",Pages+" 页   /   点选页面，使用放大镜查看细节"));
            Text("Sheet",Pages==0?"—":Start+" – "+Math.Min(Start+5,Pages)+"  /  "+Pages);
            Btn("Next").IsEnabled=!Busy && Start+5<Pages;
            Btn("Previous").IsEnabled=!Busy && Start>1;
            for(int i=0;i<cells.Length;i++) {
                var c=cells[i];int n=i+Start;
                c.Root.Visibility=i<sheet.Count?Visibility.Visible:Visibility.Hidden;
                c.Image.Source=i<sheet.Count?sheet[i]:null;
                bool on=picked.Contains(n);
                c.Tile.Background=on?Color("#302C43"):Surface;
                c.Tile.BorderBrush=on?Orange:Color("#343653");
                c.Check.Text=on?"☑":"☐";c.Check.Foreground=on?Orange:Muted;
                c.Label.Text=Page(n);c.Label.Foreground=on?Orange:Main;
                Label(c.Zoom,L("Inspect ","放大查看 ")+Page(n));
                Label(c.Tile,(on?L("Deselect ","取消选择 "):L("Select ","选择 "))+Page(n));
                AutomationProperties.SetName(c.Image,Page(n));
            }
            for(int i=1;i<=12;i++) {
                int n=((Start-1)/12)*12+i;
                var b=Btn("Rail"+i);
                b.Visibility=n<=Pages?Visibility.Visible:Visibility.Hidden;
                bool on=picked.Contains(n);
                b.Background=on?Orange:Surface;
                b.Foreground=on?Ink:Muted;
                b.BorderBrush=on?Orange:n>=Start && n<Start+6?Color("#8479C0"):Line;
                b.Content=n.ToString("D2");
                Label(b,(on?L("Deselect ","取消选择 "):L("Select ","选择 "))+Page(n));
            }
            Btn("ToggleDetail").Content=(picked.Contains(detail)?L("Deselect ","取消选择 "):L("Select ","选择 "))+Page(detail);
            Text("Picked",L(Selected+" of "+Pages+" selected","已选 "+Selected+" / "+Pages+" 页"));
        }
        void Refresh() {
            DrawSheet();
            foreach(var key in new[]{"Open","Example","Tiles","Track","Options","Detail"})
                Get<FrameworkElement>(key).IsEnabled=!Busy;
            Active(Btn("Light"),edge==1200);Active(Btn("Normal"),edge==1800);Active(Btn("Fine"),edge==2600);
            bool limit=Selected>Pack.Limit;
            Text("Hint",formatError?L("Use unique pages within 1–"+Pages+". Check for overlaps.","请输入 1–"+Pages+" 内不重复的页码，检查范围重叠。"):
                limit?L("Choose up to 60 pages per ZIP.","每个 ZIP 最多选择 60 页。"):
                L("1, 3-5 for ranges   ·   1-9/2 for every other page","例如 1, 3-5 选范围，1-9/2 隔页抽选"));
            Get<TextBlock>("Hint").Foreground=formatError || limit?Warn:Muted;
            Text("Resolution",edge==1200?L("Compact images for a quick review.","适合快速浏览，文件较小。"):
                edge==1800?L("Balanced for charts and tables.","适合查看图表和表格。"):L("Fine detail for small print and labels.","适合检查小字和图表标注。"));
            bool complete=State=="done";
            double mib=Selected==0 || Busy?0:book.EstimateMiB(picked,edge);
            Text("SizeTitle",complete?L("Saved ZIP","实际 ZIP 大小"):L("Estimated ZIP","预计 ZIP 大小"));
            Text("Estimate",complete?(savedBytes/1048576d).ToString("0.00")+" MiB":
                Selected==0 || Busy || limit?"—":"≈ "+mib.ToString("0.00")+" MiB");
            Text("Caveat",complete?L("Source order preserved. Extract to review.","已按原页序导出，请解压查看。"):
                L("Based on previews. Scans can be larger.","根据缩略图估算，扫描件可能更大。"));
            Text("ExportLabel",L("Export ZIP","导出 ZIP"));
            Btn("Save").IsEnabled=!Busy && !limit && Selected>0;
            Visible("Cancel",Busy);
            Btn("Cancel").IsEnabled=Busy && !job.IsCancellationRequested;
            Visible("Reveal",State=="done");Visible("Privacy",!Busy && State!="done");
            Status();
        }
        void Status() {
            bool issue=false;
            string s;
            switch(State) {
                case "empty": s=L("Choose a PDF to start.","请选择 PDF。");break;
                case "loading": s=L("Rendering previews locally…","正在本机渲染预览…");break;
                case "export": s=L("Writing PNGs  ·  ","正在写入 PNG  ·  ")+done+" / "+total;break;
                case "done":
                    s=L("ZIP saved   ·   ","ZIP 已保存   ·   ")+System.IO.Path.GetFileName(saved)+"   ·   "+(savedBytes/1048576d).ToString("0.00")+" MiB   ·   "+
                        L("Extract to open index.md and "+total+" PNGs.","解压后查看 index.md 和 "+total+" 张 PNG。");
                    break;
                case "cancel": s=L("Cancelled. The source is unchanged.","操作已取消，源文件未变。");break;
                case "protected": issue=true;s=L("Protected PDF. Choose an unprotected copy you may use.","PDF 受保护。请选择有权使用且未加密的副本。");break;
                case "large": issue=true;s=L("File or page outside supported limits. See Help and choose a smaller PDF.","文件或页面超过支持范围，请查看帮助并选择较小的 PDF。");break;
                case "exists": issue=true;s=L("That name is taken. Export again using a new ZIP name.","文件名已存在，请换一个新名称重新导出。");break;
                case "limit": issue=true;s=L("Pack too large. Choose fewer pages or smaller images.","包体积过大，请减少页数或降低清晰度。");break;
                case "destination": issue=true;s=L("Check disk space and choose a new ZIP in a writable folder.","请检查磁盘空间，在可写文件夹中选择新 ZIP 文件名。");break;
                case "ready": s=sample?L("Sample PDF   ·   Try a selection or open your own PDF.","当前为示例 PDF   ·   可试选页面或打开自己的 PDF。"):
                    L("Ready   ·   Images follow the original PDF order.","已就绪   ·   图像按原 PDF 顺序导出。");break;
                default: issue=true;s=L("Cannot read this PDF. Check for damage or protection and try another file.","无法读取此 PDF。请检查文件是否损坏或受保护，并尝试其他文件。");break;
            }
            if(Busy && job.IsCancellationRequested) s=L("Cancelling after this page…","当前页完成后取消…");
            else if(!Busy && State=="ready" && Selected==0) s=formatError?L("Fix the page range to export.","请修正页码后再导出。"):L("Select a page to export.","请至少选一页再导出。");
            if(volatileLanguage) s+=L("   ·   Language kept for this session only.","   ·   语言选择仅本次有效。");
            Text("Status",s);
            Get<Ellipse>("Lamp").Fill=issue?Warn:Busy?Orange:Color("#6BDAC4");
            Get<TextBlock>("Status").Foreground=issue?Warn:Main;
        }
    }
}
