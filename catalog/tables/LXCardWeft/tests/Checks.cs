using System;
using System.Linq;
using System.IO;
using System.Text;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Controls;
using System.Windows.Threading;
using System.Threading;
using LXCardWeft;

public static class Checks
{
    static string work, images, input;
    static int checks;
    static void Expect(bool ok, string what)
    {
        if (!ok) throw new InvalidOperationException(what);
        checks++;
    }
    static string FileOf(string file) { return Path.Combine(work, file); }
    static string Card(string fields)
    {
        return "BEGIN:VCARD\r\nVERSION:2.1\r\n" + fields + "\r\nEND:VCARD\r\n";
    }
    static Book Examine(string body, int page = 65001)
    {
        File.WriteAllBytes(input, Encoding.GetEncoding(page).GetBytes(body));
        return Book.Read(input, "UTF-8");
    }
    static void Rejected(string data, string field)
    {
        var b = Examine(data);
        Expect(!b.Ready && b.Contacts.SelectMany(c=>c.Fields).Any(f=>f.Id==field && f.Code!=""), "Must flag " + field + " in " + data.Substring(0, Math.Min(100,data.Length)));
        bool caught=false;
        try { b.Save(FileOf("blocked.vcf")); } catch (InvalidOperationException) { caught=true; }
        Expect(caught && !File.Exists(FileOf("blocked.vcf")), "Blocked export");
    }
    static string Picture(bool png)
    {
        using (var bmp = new System.Drawing.Bitmap(8, 9))
        using (var stream = new MemoryStream())
        {
            bmp.SetPixel(3,3,System.Drawing.Color.CadetBlue);
            bmp.Save(stream, png ? System.Drawing.Imaging.ImageFormat.Png : System.Drawing.Imaging.ImageFormat.Jpeg);
            return Convert.ToBase64String(stream.ToArray());
        }
    }
    static void Conversion()
    {
        string raw=Card("N;CHARSET=GBK;ENCODING=QUOTED-PRINTABLE:=D5=C5;=C8=\r\n =FD;;;\r\nTEL;HOME;VOICE:202-555-0101\r\nitem2.TEL;TYPE=CELL:+1 202 555 0146\r\nNOTE:Te\\,st\\;one\\\\two\\nfo\r\n ld\r\nX-WEFT:例");
        var b=Examine(raw);
        Expect(b.Ready && b.SourceCount==5 && b.TargetCount==6, "Added FN is counted");
        Expect(b.Text.Contains("N:张;三;;;") && b.Text.Contains("FN:张三") && b.Text.Contains("TEL;TYPE=HOME,VOICE:202-555-0101") && b.Text.Contains("item2.TEL;TYPE=CELL:+1 202 555 0146"), "QP, structured Chinese, group and multiple numbers");
        Expect(b.Text.Contains("NOTE:Te\\,st\\;one\\\\two\\nfold") && b.Text.Contains("X-WEFT:例"), "Escapes and extensions");
        string copy=FileOf("copy.vcf");
        b.Save(copy);
        Expect(File.ReadAllText(copy)==b.Text && File.ReadAllBytes(copy)[0]==66 && b.Text.EndsWith("END:VCARD\r\n") && b.Text.Contains("VERSION:3.0\r\n"),"Actual UTF-8 copy");
        Expect(Book.Read(copy,"UTF-8").Text==b.Text,"Stable second import");
        foreach (var dest in new[]{input,copy}) {
            var baseline=File.ReadAllBytes(dest);
            bool denied=false;
            try { b.Save(dest); } catch (IOException) { denied=true; }
            Expect(denied && baseline.SequenceEqual(File.ReadAllBytes(dest)),"Never replace any file");
        }
        foreach (var pair in new[]{Tuple.Create("GB2312",936), Tuple.Create("GBK",936), Tuple.Create("GB18030",54936), Tuple.Create("BIG5",950),Tuple.Create("UTF-8",65001)})
        {
            b=Examine(Card("FN;CHARSET="+pair.Item1+":青山"),pair.Item2);
            Expect(b.Ready && b.Text.Contains("FN:青山") && b.Text.Contains("N:青山;;;;"),pair.Item1);
        }
        b=Examine(Card("FN:张三"),936);
        Expect(!b.Ready && Book.Read(input,"GB18030").Text.Contains("FN:张三"),"User-selected fallback for unmarked GBK");
        b=Examine(Card("FN:Alex\r\nNOTE;ENCODING=QUOTED-PRINTABLE:a=2Cb=3Bc=0D=0Anext"));
        Expect(b.Ready && b.Text.Contains("NOTE:a\\,b\\;c\\nnext"),"Escape decoded values");
        b=Examine(Card("FN:A\r\nNOTE:"+String.Concat(Enumerable.Repeat("测试🌐",80))));
        Expect(b.Ready && b.Text.Split('\n').All(s=>Encoding.UTF8.GetByteCount(s.TrimEnd('\r'))<=75) && !b.Text.Contains("�"), "75-octet folds including non-BMP");
        var bytes=Encoding.UTF8.GetBytes(Card("FN:青竹")).ToList();
        bytes.InsertRange(bytes.IndexOf(0xe9)+1,new byte[]{13,10,32});
        File.WriteAllBytes(input,bytes.ToArray());
        Expect(Book.Read(input,"UTF-8").Text.Contains("FN:青竹"),"Fold inside character");
        foreach (bool png in new[]{true,false})
        {
            var pic=Picture(png);
            b=Examine(Card("FN:Echo\r\nPHOTO;ENCODING=BASE64;"+(png?"PNG":"JPEG")+":\r\n"+pic.Substring(0,40)+"\r\n "+pic.Substring(40)+"\r\n\r\nTEL:5550147"));
            Expect(b.Ready && b.Text.Replace("\r\n ","").Contains(pic) && b.SourceCount==3,"Full inline image");
            Rejected(Card("FN:E\r\nPHOTO;ENCODING=b:"+pic.Substring(0,pic.Length-12)), "PHOTO");
        }
        var damaged=Convert.FromBase64String(Picture(true));
        damaged[damaged.Length/2]^=1;
        Rejected(Card("FN:E\r\nPHOTO;ENCODING=b:"+Convert.ToBase64String(damaged)), "PHOTO");
        Rejected(Card("FN:E\r\nPHOTO;ENCODING=b:%%%%"),"PHOTO");
        Rejected(Card("FN:E\r\nPHOTO;VALUE=uri:https://example.invalid/p"),"PHOTO");
        Rejected(Card("FN:E\r\nPHOTO;ENCODING=b:SGVsbG8="),"PHOTO");
        Rejected(Card("FN:E\r\nNOTE:<!DOCTYPE test SYSTEM 'file:///no'>"),"NOTE");
        Rejected(Card("FN:A\r\nNOTE;CHARSET=BAD:one"),"NOTE");
        Rejected(Card("FN;ENCODING=QUOTED-PRINTABLE:=ZZ"),"FN");
        Rejected(Card("FN;ENCODING=QUOTED-PRINTABLE:=FF"),"FN");
        Rejected(Card("FN: \r\nTEL:001"),"FN");
        Rejected(Card("FN:A\r\nTEL:---"),"TEL");
        Rejected(Card("FN:A\r\nTEL:123abc"),"TEL");
        Rejected(Card("FN:A")+Card("FN:B\r\nTEL:"),"TEL");
        foreach (string broken in new[]{"","junk",Card("TEL:12345"),Card("FN:A\r\nBAD"),Card("FN:A").Replace("2.1","4.0"), Card("FN:A").Replace("END:VCARD",""),"junk\n"+Card("FN:A"),Card("FN:A\r\nFN:B"),Card("FN:A\r\nNOTE;ENCODING=QUOTED-PRINTABLE:abc=\r\nTEL:5550144")})
            Expect(!Examine(broken).Ready,"Reject incomplete or ambiguous batch");
        b=Examine("\uFEFF"+Card("N:Vale;River;;;\r\nFN:River Vale\r\nNOTE:one\\ntwo\\;three\\,four\\\\end\r\nTEL;TYPE=\"WORK,VOICE\":+1 202 555 0112").Replace("2.1","3.0"));
        Expect(b.Ready && b.TargetCount==4 && b.SourceCount==4 && b.Text.Contains("NOTE:one\\ntwo\\;three\\,four\\\\end"),"v3 and escaped values");
        Rejected(Card("FN:A\r\nNOTE;ENCODING=QUOTED-PRINTABLE:line=\r\n TEL:12345"),"NOTE");
        Rejected(Card("FN:A\r\nPHOTO;TYPE=JPEG;ENCODING=b:"+Picture(true)),"PHOTO");
        Rejected(Card("FN:One\r\nNOTE;ENCODING=QUOTED-PRINTABLE:=3C=21ENTITY=20invalid=3E"),"NOTE");
        Rejected(Card("FN:A\r\nPHOTO:file:///blocked.jpg"),"PHOTO");
        Rejected(Card("FN:A\r\nTEL;ENCODING=7BIT:1234é"),"TEL");
        foreach (var badPath in new[]{@"\\example.invalid\backup\contacts.vcf",FileOf("file.vcf:stream.vcf"),FileOf("bad.txt")}) {
            bool denied=false;
            try {Book.Read(badPath,"UTF-8");} catch(InvalidDataException){denied=true;}
            Expect(denied,"Non-local or invalid path");
        }
        Console.WriteLine("PASS conversion, failure localization, counts, round trip and no overwrite");
    }
    static void Paint(Desk d, string file, int w, int h, int scale=1)
    {
        d.Width=w; d.Height=h;
        d.Measure(new Size(w,h));
        d.Arrange(new Rect(0,0,w,h));
        d.UpdateLayout();
        Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(delegate{}));
        d.UpdateLayout();
        foreach (var control in new Control[]{d.Open,d.English,d.Chinese,d.SaveCopy,d.EncodingChoice})
        {
            if(control.Visibility!=Visibility.Visible || !control.IsDescendantOf(d)) continue;
            var rect=control.TransformToAncestor(d).TransformBounds(new Rect(control.RenderSize));
            Expect(rect.Width>=30 && rect.Height>=26 && rect.X>=0 && rect.Y>=0 && rect.Right<=w+1 && rect.Bottom<=h+1,"Control clipped "+control.Name+" "+rect);
            Expect(!String.IsNullOrWhiteSpace(System.Windows.Automation.AutomationProperties.GetName(control)), "Accessible control");
        }
        if(d.List.SelectedIndex>=0 && d.List.IsDescendantOf(d)){
            var selected=(ListBoxItem)d.List.SelectedItem;
            Expect(selected.IsDescendantOf(d.List) && selected.ActualHeight>0,"Selected contact is realized");
            var pos=selected.TransformToAncestor(d.List).TransformBounds(new Rect(selected.RenderSize));
            Expect(pos.Y>=-1 && pos.Bottom<=d.List.ActualHeight+1,"Selected contact stays visible at "+w+" x "+h+" - "+pos);
        }
        var picture=new RenderTargetBitmap(w*scale,h*scale,96*scale,96*scale,PixelFormats.Pbgra32);
        picture.Render(d);
        if (!String.IsNullOrEmpty(images) && file!=null)
        {
            var encoder=new PngBitmapEncoder();
            encoder.Frames.Add(BitmapFrame.Create(picture));
            using (var output=File.Create(Path.Combine(images,file+".png"))) encoder.Save(output);
        }
    }
    static void Click(Button button)
    {
        Expect(button.IsEnabled,"Expected enabled button "+button.Name);
        button.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
    }
    static void Wait(Desk d)
    {
        DateTime stop=DateTime.UtcNow.AddSeconds(15);
        while(d.Busy && DateTime.UtcNow<stop) {
            Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(delegate{}));
            Thread.Sleep(10);
        }
        Expect(!d.Busy,"Completed work");
    }
    static System.Collections.Generic.IEnumerable<DependencyObject> Descendants(DependencyObject parent)
    {
        for(int i=0;i<VisualTreeHelper.GetChildrenCount(parent);i++){
            var child=VisualTreeHelper.GetChild(parent,i);
            yield return child;
            foreach(var nested in Descendants(child)) yield return nested;
        }
    }
    static void Interface()
    {
        Thread.CurrentThread.CurrentUICulture=new System.Globalization.CultureInfo("zh-CN");
        string prefs=FileOf("preference");
        var d=new Desk(prefs);
        Expect(!d.Zh && !File.Exists(prefs),"English on first run");
        Paint(d,"en",1100,730);
        Paint(d,null,680,410,2);
        var samples=Card("N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=E6=9E=97;=E9=9D=92;;;\r\nTEL;CELL:+1 202 555 0136\r\nTEL;WORK;VOICE:+1 202 555 0174\r\nEMAIL;INTERNET:qing@example.invalid\r\nNOTE:Library\\, East wing")+
            Card("N:Vale;Rowan;;;\r\nFN:Rowan Vale\r\nTEL;HOME:202-555-0124\r\nORG:Sample Studio")+
            Card("FN:苏小雨\r\nTEL;CELL:202-555-0159\r\nNOTE:绘画小组")+
            Card("FN:Robin Park\r\nTEL;WORK:202-555-0142\r\nEMAIL:robin@example.invalid").Replace("2.1","3.0")+
            Card("FN:陈星\r\nTEL:202-555-0134")+Card("FN:Sky Miller\r\nTEL:202-555-0102");
        input=FileOf("Family backup.vcf");
        File.WriteAllText(input,samples);
        d.PickOpen=()=>input;
        Click(d.Open);
        Expect(d.Busy && !d.SaveCopy.IsEnabled,"Busy interlock");
        Wait(d);
        Expect(d.SaveCopy.IsEnabled && d.List.Items.Count==6 && d.Data.SourceCount==19,"Actual GUI import and totals");
        Paint(d,"action",1100,810);
        var kept=d.Data;
        d.PickOpen=()=>null;
        d.PickSave=()=>null;
        Click(d.Open); Click(d.SaveCopy);
        Expect(d.Data==kept && !d.Saved && !d.Busy,"Cancellation keeps preview");
        d.PickOpen=()=>input;
        d.List.SelectedIndex=1;
        Click(d.Chinese);
        Expect(d.Zh && new Desk(prefs).Zh && d.List.SelectedIndex==1 && d.Data.Text.Contains("Rowan Vale"),"Chinese persisted, selection and values kept");
        Paint(d,null,1100,730);
        Paint(d,"compact",720,500,2);
        Click(d.English);
        Expect(!new Desk(prefs).Zh && d.List.SelectedIndex==1,"Back to English");
        Paint(d,null,680,410,2);
        d.PickSave=()=>FileOf("saved.vcf");
        Click(d.SaveCopy); Wait(d);
        Expect(d.Saved && File.ReadAllText(FileOf("saved.vcf"))==d.Data.Text && File.ReadAllText(input)==samples,"Compact GUI export");
        Click(d.SaveCopy); Wait(d);
        Expect(!d.Saved && d.SaveCopy.IsEnabled,"Recoverable save error");
        File.WriteAllText(input,samples+Card("FN:顾云\r\nTEL;HOME:202-555-0173\r\nPHOTO;ENCODING=b:bad!\r\nEMAIL:yun@example.invalid"));
        Click(d.Open); Wait(d);
        Expect(!d.SaveCopy.IsEnabled && !d.Data.Ready,"Bad photo blocks save button");
        Click(d.Chinese);
        Expect(d.List.SelectedIndex==6, "Select the first problem contact on import");
        Paint(d,"zh",1100,810);
        Paint(d,"small",680,410,2);
        File.WriteAllText(input,Card("FN:A\r\nTEL:bad")+Card("FN:B")+Card("FN:C\r\nTEL:bad"));
        Click(d.Open); Wait(d);
        Expect(d.List.SelectedIndex==0,"First problem");
        var next=Descendants(d).OfType<Button>().FirstOrDefault(x=>x.Name=="NextProblem");
        Expect(next!=null,"Jump between problems");
        Click(next);
        Expect(d.List.SelectedIndex==2,"Skip valid entries");
        Click(next);
        Expect(d.List.SelectedIndex==0,"Wrap to first problem");
        File.WriteAllBytes(input,Encoding.GetEncoding(936).GetBytes(Card("FN:张三")));
        Click(d.Open); Wait(d);
        Expect(!d.SaveCopy.IsEnabled,"Unmarked non-UTF8");
        d.EncodingChoice.SelectedIndex=1; Wait(d);
        Expect(d.SaveCopy.IsEnabled && d.Data.Text.Contains("张三"),"Reinspection with manual encoding");
        d.PickSave=()=>FileOf("中文.vcf");
        Click(d.SaveCopy); Wait(d);
        Expect(d.Saved && File.ReadAllText(FileOf("中文.vcf")).Contains("张三"),"Chinese export at compact size");
        File.WriteAllText(prefs,"invalid");
        Expect(!new Desk(prefs).Zh,"Invalid preference");
        var blocked=new Desk(Path.Combine(prefs,"unavailable"));
        Click(blocked.Chinese);
        Expect(blocked.Zh,"Session language if storage unavailable");
        input=FileOf(new string('a',150)+".vcf");
        File.WriteAllText(input,Card("FN:"+new string('字',200)+"\r\nTEL;HOME:000-000-1234"));
        Click(d.Open); Wait(d);
        Paint(d,null,680,410,2);
        Expect(d.SaveCopy.IsEnabled,"Long names stay usable");
        d.PickOpen=()=>FileOf("missing.vcf");
        Click(d.Open); Wait(d);
        Expect(d.Data==null && !d.SaveCopy.IsEnabled,"An unreadable file clears the previous preview");
        d.PickOpen=()=>input;
        Click(d.Open); Wait(d);
        Expect(d.Data!=null && d.SaveCopy.IsEnabled,"Recover after read failure");
        Console.WriteLine("PASS offscreen WPF, both languages, compact 200%, recovery and export");
    }
    public static void Run(string exe, string directory, string shots)
    {
        work=directory; images=shots; input=FileOf("sample.vcf");
        Conversion();
        Interface();
        PrivateDesktop.Launch(exe,work);
        Console.WriteLine("PASS isolated window launch. {0} checks.",checks);
    }
}
