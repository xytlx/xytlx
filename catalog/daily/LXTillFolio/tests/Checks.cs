using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Threading;
using System.Linq;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Controls;
using D=System.Drawing;
using Till;

public static class TillChecks
{
    static int passes;
    static string temp, shots;
    static void Check(bool ok, string label) {
        if (!ok) throw new Exception("Failed: "+label);
        passes++;
    }
    static void Click(Button b) {
        Check(b.IsEnabled && b.Visibility==Visibility.Visible, "available: "+b.Content);
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
    }
    static void Render(Desk d, string name, int w, int h, int scale) {
        d.Measure(new Size(w,h)); d.Arrange(new Rect(0,0,w,h)); d.UpdateLayout();
        var bitmap=new RenderTargetBitmap(w*scale,h*scale,96*scale,96*scale,PixelFormats.Pbgra32);
        bitmap.Render(d);
        if (!String.IsNullOrEmpty(shots) && name!=null) {
            var png=new PngBitmapEncoder();
            png.Frames.Add(BitmapFrame.Create(bitmap));
            using(var stream=File.Create(Path.Combine(shots,name+".png"))) png.Save(stream);
        }
    }
    static string[] tickets={
        "Oat flakes       2 x 3.25   6.50\nRed apples                  4.80\nDiscount                   -1.20\nTOTAL                      10.10",
        "Cocoa powder                8.00\nReturn mug                 -3.00\nRice flour                  2.50\nTOTAL                       7.50",
        "White beans                 2.65\nSea salt                    3.10\nMint tea                    4.60\nTOTAL                      10.35",
        "Organic whole\nwheat pasta                 5.75\nGreen peas                  1.65\nPear juice                  6.00\nTOTAL                      13.40"
    };
    static string[] truth={
        "Oat flakes|2|3.25|6.50;Red apples|||4.80;Discount|||-1.20;10.10",
        "Cocoa powder|||8.00;Return mug|||-3.00;Rice flour|||2.50;7.50",
        "White beans|||2.65;Sea salt|||3.10;Mint tea|||4.60;10.35",
        "Organic whole wheat pasta|||5.75;Green peas|||1.65;Pear juice|||6.00;13.40"
    };
    static string Picture(string text, string id, bool blur, bool chinese) {
        var rows=text.Split('\n');
        string file=Path.Combine(temp,id+" 票.png");
        using(var img=new D.Bitmap(940,220+rows.Length*89))
        using(var font=new D.Font(chinese?"Microsoft YaHei":"Consolas",45,D.GraphicsUnit.Pixel))
        using(var g=D.Graphics.FromImage(img)) {
            g.Clear(D.Color.FromArgb(255,253,245));
            g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            int y=112;
            using (var pen=new D.Pen(D.Color.FromArgb(183,179,155),2)) {
                pen.DashPattern=new float[]{7,6};
                g.DrawLine(pen,52,78,888,78);
                foreach(string s in rows) {
                    if(blur && s.StartsWith("Sea salt")) {
                        using(var line=new D.Bitmap(197,15))
                        using(var small=D.Graphics.FromImage(line)) {
                            small.Clear(D.Color.FromArgb(255,253,245));
                            small.ScaleTransform(.22f,.22f);
                            small.DrawString(s,font,D.Brushes.DimGray,64,0);
                            g.DrawImage(line,0,y,897,68);
                        }
                    } else g.DrawString(s,font,D.Brushes.Black,64,y);
                    y+=89;
                }
                g.DrawLine(pen,52,y+4,888,y+4);
            }
            img.Save(file,System.Drawing.Imaging.ImageFormat.Png);
        }
        return file;
    }
    static string Tsv(string ticket) {
        int n=0;
        var text=new StringBuilder();
        foreach(string s in ticket.Split('\n')) {
            n++;
            text.AppendFormat("5\t1\t1\t1\t{0}\t1\t64\t{1}\t820\t55\t{2}\t{3}\n",n,112+(n-1)*89,n==2?"31.2":"96.4",s);
        }
        return text.ToString();
    }
    static void Core() {
        var book=Ledger.Parse(Tsv(tickets[0]));
        Check(book.Rows.Count==3 && book.Total=="10.10" && book.Sum==10.10m,"exact signed sum");
        Check(book.Rows[0].Qty=="2" && book.Rows[0].Price=="3.25","qty and price");
        Check(book.Rows[1].Unclear && book.Rows[2].Kind=="discount","review reasons");
        Check(!book.Ready && !book.Rows.Any(x=>x.Done),"no automatic confirmation");
        bool capped=false;
        try {Ledger.Parse(String.Join("",Enumerable.Range(1,201).Select(n=>"5\t1\t1\t1\t"+n+"\t1\t10\t"+(30*n)+"\t200\t22\t99\tTest 2.00\n")));}
        catch(InvalidDataException){capped=true;}
        Check(capped,"line count bound");
        bool badRegion=false;
        try {Ledger.Parse(Tsv("Tea 1.00").Replace("\t112\t","\t17000\t"));}
        catch(InvalidDataException){badRegion=true;}
        Check(badRegion,"reject impossible OCR geometry");
        Check(Ledger.Parse(Tsv(tickets[1])).Rows[1].Kind=="return","return");
        Check(Ledger.Parse(Tsv(tickets[3])).Rows[0].Name=="Organic whole wheat pasta","wrap");
        var odd=Ledger.Parse(Tsv("茶叶    8.5?\n退货  -1.00\n合计  7.50"));
        Check(odd.Rows.Count==2 && odd.Rows[0].Amount=="" && odd.Rows[1].Kind=="return","no invented amount");
        Check(!odd.Rows[0].Confirm(),"invalid row");
        var uncertain=Ledger.Parse(Tsv("苹果 3.50\n牛奶 4.00\n合计 “7.50"));
        Check(uncertain.Rows.Count==2 && uncertain.Total=="" && !uncertain.Ready,"ambiguous printed total is not an item or a guess");
        var parts=Ledger.Parse(Tsv("Tea 1.00\nTOTAL 1.00").Replace("96.4","-1"));
        Check(parts.Rows[0].Unclear && !parts.Ready,"missing confidence");
        var ordinary=Ledger.Parse(Tsv("虾仁 2 × 4.50 9.00\n合计 9.00"));
        Check(ordinary.Total=="9.00" && ordinary.Rows.Single().Valid,"CJK quantity and total");
        Check(Ledger.Parse(Tsv("Sugar  2 x 3.00  5.50")).Rows[0].Valid==false,"multiplication");
        Check(!new Line{Name="A",Amount="3.456"}.Valid,"precision");
        Check(!new Line{Name="A",Amount="1,200.30"}.Valid,"ambiguous grouping");
        Check(!new Line{Name="A",Amount="1e8"}.Valid,"scientific");
        Check(!Engine.Allowed("tesseract.exe") && !Engine.Allowed(@"\\host\share\tesseract.exe"),"no search or network path");
        string csv=Path.Combine(temp,"guard.csv");
        bool denied=false;
        try { book.Write(csv,false); } catch (InvalidOperationException) { denied=true; }
        Check(denied && !File.Exists(csv),"guard before writing");
        book.Rows[0].Name="  =1,\"鲜\"";
        foreach(var row in book.Rows) Check(row.Confirm(),"explicit confirm");
        book.Total="10.11";
        Check(!book.Ready,"one cent mismatch");
        book.Total="10.10";
        book.Write(csv,false);
        var raw=File.ReadAllText(csv);
        Check(raw.Contains("'  =1,\"\"鲜\"\"") && raw.Contains("-1.20"),"spreadsheet protection");
        denied=false;
        try { book.Write(csv,true); } catch(IOException){denied=true;}
        Check(denied && raw==File.ReadAllText(csv),"never overwrite");
        book.Rows[0].Name="changed";
        Check(!book.Ready,"edit clears review");
        Check(Ledger.Parse("not tsv").Rows.Count==0,"bad data");
        Console.WriteLine("PASS parser, exact money, review, CSV, paths");
    }

    static void Gui(string ocr) {
        var pref=Path.Combine(temp,"settings","language");
        var d=new Desk(pref);
        Check(!d.Zh,"English default");
        Render(d,"en",1140,740,1);
        Render(d,"small-start",696,424,2);
        var layout=(Grid)d.Children[0];
        Check(((ScrollViewer)layout.FindName("Guide")).ScrollableHeight<1,"compact guide fits");
        Click(d.Chinese);
        Check(d.Zh && new Desk(pref).Zh,"Chinese persisted");
        Click(d.English);
        Check(!new Desk(pref).Zh,"English persisted");
        File.WriteAllText(pref,"xx");
        Check(!new Desk(pref).Zh,"corrupt preference");
        var blocked=new Desk(Path.Combine(pref,"lang"));
        Click(blocked.Chinese);
        Check(blocked.Zh,"session only");
        var file=Picture(tickets[0],"case",false,false);
        var oversized=Path.Combine(temp,"size.png");
        using(var buffer=File.Create(oversized))buffer.SetLength(20*1024*1024+1);
        Check(!d.Open(oversized),"file size bound");
        string jpg=Path.Combine(temp,"image.jpg");
        using(var copy=new D.Bitmap(file)) copy.Save(jpg,System.Drawing.Imaging.ImageFormat.Jpeg);
        Check(d.Open(jpg) && d.Photo.PixelWidth==940,"JPEG");
        Check(d.Open(file),"open");
        Check(!d.Save.IsEnabled,"no blank export");
        var original=File.ReadAllBytes(file);
        bool invalid=false;
        try{ Engine.Recognize(d.Photo,"tesseract.exe"); }catch(InvalidDataException){invalid=true;}
        Check(invalid,"reject relative OCR before process launch");
        Render(d,"manual",1140,740,1);
        Click(d.Add);
        d.Item.Text="Oat flakes"; d.Amount.Text="6.50";
        Click(d.Accept);
        Check(d.Book.Rows[0].Done,"manual");
        d.Qty.Text="2"; Click(d.Accept); Check(!d.Book.Rows[0].Done,"mismatch stays pending");
        d.Price.Text="3.25"; Click(d.Accept); Check(d.Book.Rows[0].Done,"price repaired");
        Click(d.Remove);
        Check(d.Book.Rows.Count==0,"remove");
        Click(d.Undo);
        Check(d.Book.Rows.Count==1,"undo");
        var bad=Path.Combine(temp,"broken.jpg");
        File.WriteAllText(bad,"bad jpeg data");
        Check(!d.Open(bad) && d.Book.Rows.Count==1,"preserve after bad image");
        Render(d,"error",1140,740,1);
        d.Apply(Ledger.Parse(Tsv(tickets[0])));
        Render(d,null,696,424,2);
        Check(d.SelectAt(100,218) && d.Index==1 && d.Highlight.Visibility==Visibility.Visible,"image picks line");
        d.Select(0); Click(d.Accept);
        Check(d.Index==1 && d.Book.Rows[0].Done,"advance");
        d.Item.Text="红苹果";
        Click(d.Chinese);
        Check(d.Item.Text=="红苹果" && d.Index==1 && d.Book.Rows[0].Done && !d.Save.IsEnabled,"state across language");
        Render(d,"small-zh",696,424,2);
        Click(d.Accept); Click(d.Accept);
        Check(d.Save.IsEnabled,"all confirmed");
        d.Total.Text="10.20"; Check(!d.Save.IsEnabled,"mismatch");
        d.Total.Text="10.10";
        d.Amount.Text="-1.21"; Check(!d.Save.IsEnabled,"edit");
        d.Amount.Text="-1.20"; Click(d.Accept);
        Render(d,"small-complete",696,424,2);
        Check(d.Save.IsEnabled && d.Save.ActualWidth>60 && d.Accept.ActualHeight>24,"compact actions");
        string path=Path.Combine(temp,"checked.csv");
        Check(d.Export(path) && File.ReadAllText(path).Contains("红苹果") && File.ReadAllText(path).StartsWith("商品"),"Chinese CSV");
        Check(!d.Export(path) && File.ReadAllBytes(file).SequenceEqual(original),"prevent overwrite and keep original");
        Click(d.English);
        d.Apply(Ledger.Parse(Tsv(tickets[2].Replace("3.10","3.16"))));
        Click(d.Accept);Click(d.Accept);Click(d.Accept);
        Check(!d.Save.IsEnabled && ((TextBlock)layout.FindName("Match")).Text.Contains("0.06"),"six cent mismatch");
        d.Select(1); d.Amount.Text="3.10";
        Check(!d.Save.IsEnabled,"reconfirm correction");
        Click(d.Accept); Check(d.Save.IsEnabled,"difference resolved");
        string large=tickets[0].Replace("TOTAL                      10.10",
            "Mint tea                    4.60\nReturn mug                 -3.00\nRice flour                  2.50\nPear juice                  6.00\nTOTAL                      20.20");
        Check(d.Open(Picture(large,"review",false,false)),"review image");
        d.Busy(true); Render(d,"processing",1140,740,1); d.Busy(false);
        d.Apply(String.IsNullOrEmpty(ocr)?Ledger.Parse(Tsv(large)):Engine.Recognize(d.Photo,ocr));
        Check(d.Book.Rows.Count>=3,"preview items");
        Click(d.Accept); Click(d.Accept);
        Render(d,"action",1140,740,1);
        Render(d,"small-en",696,424,2);
        Render(d,"desktop200",720,500,2);
        Check(d.Highlight.ActualHeight>3 && d.Highlight.ActualWidth>50,"real highlighted area");
        Click(d.Chinese); d.Select(4);
        string chinese="苹果                    3.50\n牛奶                    4.00\n橙汁                    5.00\n红茶                    6.00\n折扣                   -1.00\n合计                   17.50";
        Check(d.Open(Picture(chinese,"review-cn",false,true)),"Chinese receipt");
        var c=String.IsNullOrEmpty(ocr)?Ledger.Parse(Tsv(chinese)):Engine.Recognize(d.Photo,ocr);
        Console.WriteLine("Chinese receipt: "+String.Join(" / ",c.Rows.Select(x=>x.Source))+" / "+c.Total);
        d.Apply(c);
        Check(c.Rows.Count==5,"Chinese items");
        string[] cnNames={"苹果","牛奶","橙汁","红茶","折扣"};
        string[] cnAmounts={"3.50","4.00","5.00","6.00","-1.00"};
        for(int i=0;i<cnNames.Length;i++) {
            d.Select(i);
            if(i==2) Render(d,"zh-draft",1140,740,1);
            d.Item.Text=cnNames[i]; d.Amount.Text=cnAmounts[i]; Click(d.Accept);
        }
        d.Total.Text="17.50"; d.Select(2);
        Check(d.Save.IsEnabled && d.Item.Text=="橙汁","Chinese correction");
        Render(d,"zh",1140,740,1);
        d.Item.Text="修改"; Check(!d.Save.IsEnabled,"reconfirm Chinese label");
        d.Item.Text="橙汁"; Click(d.Accept);
        Check(d.Export(Path.Combine(temp,"zh.csv")),"Chinese OCR export");
        Click(d.English);
        Click(d.ZoomIn); Check(d.Zoom>1,"zoom");
        Click(d.ZoomOut); Check(d.Zoom==1,"fit");
        Console.WriteLine("PASS GUI offscreen, compact layout, languages, recovery and export");
    }

    static int keys;
    static bool timing;
    static void Delay(int ms) { if(timing) Thread.Sleep(ms); }
    static void Enter(TextBox input,string correct) {
        if(input.Text==correct) return;
        if(input.Text!="") { keys++; Delay(80); input.Clear(); }
        foreach(var c in correct) { input.AppendText(c.ToString()); keys++; Delay(80); }
    }
    static long Trial(string ocr,string file,int i,bool assisted,out int rawErrors,out int finalErrors) {
        string[] goal=truth[i].Split(';');
        rawErrors=0; finalErrors=0; keys=0;
        var d=new Desk(Path.Combine(temp,"benchmark"));
        Render(d,null,920,640,1);
        var clock=Stopwatch.StartNew();
        Check(d.Open(file),"fixture");
        if(assisted) {
            Delay(900); // Allow extra time for approving an already located engine.
            d.Apply(Engine.Recognize(d.Photo,ocr));
            Console.WriteLine("OCR "+String.Join(" ; ",d.Book.Rows.Select(r=>r.Source))+" / "+d.Total.Text);
            Check(d.Book.Rows.Count==goal.Length-1,"fixture segmentation");
        }
        for(int j=0;j<goal.Length-1;j++) {
            if(!assisted) { Delay(180); Click(d.Add); }
            d.Select(j);
            var boxes=new[]{d.Item,d.Qty,d.Price,d.Amount};
            var wanted=goal[j].Split('|');
            for(int k=0;k<4;k++) {
                if(boxes[k].Text!=wanted[k]) rawErrors++;
                Enter(boxes[k],wanted[k]);
            }
            Delay(350); Click(d.Accept);
            Check(d.Book.Rows[j].Done,"confirm correction");
        }
        if(d.Total.Text!=goal.Last()) rawErrors++;
        Enter(d.Total,goal.Last());
        Delay(300);
        string path=Path.Combine(temp,(assisted?"scan":"type")+i+".csv");
        Check(d.Export(path),"export");
        clock.Stop();
        var csv=File.ReadAllLines(path);
        for(int j=0;j<goal.Length-1;j++) {
            var values=csv[j+1].Split(',');
            for(int k=0;k<4;k++) if(values[k].Trim('"')!=goal[j].Split('|')[k]) finalErrors++;
        }
        if(d.Total.Text!=goal.Last()) finalErrors++;
        Console.WriteLine("{0} {1}: {2} ms, {3} keys, {4} initial differences, {5} final errors",i+1,assisted?"scan":"type",clock.ElapsedMilliseconds,keys,rawErrors,finalErrors);
        return clock.ElapsedMilliseconds;
    }
    public static void Run(string work,string engine,string output,bool benchmark) {
        temp=work; shots=output; timing=benchmark;
        Core();
        Gui(engine);
        if(!String.IsNullOrEmpty(engine)) {
            var cn=Engine.Recognize(Engine.Load(Picture("苹果     3.50\n牛奶     4.00\n合计     7.50","cn",false,true)),engine);
            Console.WriteLine("Chinese: "+String.Join(" / ",cn.Rows.Select(x=>x.Source))+" / "+cn.Total);
            Check(cn.Rows.Any(r=>r.Name.Contains("苹果") || r.Name.Contains("牛奶")),"Chinese text");
            long manual=0, scan=0;
            int a,b,diffs=0,mErrors=0,sErrors=0;
            for(int i=0;i<tickets.Length;i++) {
                var file=Picture(tickets[i],"trial"+i,i==2,false);
                manual+=Trial(engine,file,i,false,out a,out b);mErrors+=b;
                scan+=Trial(engine,file,i,true,out a,out b);diffs+=a;sErrors+=b;
            }
            Console.WriteLine("TOTALS manual/scan {0}/{1} ms. Raw OCR differences {2}/52. Final errors {3}/52 vs {4}/52.",manual,scan,diffs,mErrors,sErrors);
            Check(mErrors==0 && sErrors==0,"output fields");
            if(timing) Check(scan<manual,"paced replay time gate");
        } else Console.WriteLine("SKIP external OCR and timing (no -OcrExe)");
        Console.WriteLine("PASS "+passes+" checks");
    }
}
