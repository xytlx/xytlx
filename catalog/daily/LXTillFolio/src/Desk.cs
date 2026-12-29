using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Microsoft.Win32;

namespace Till
{
    public sealed class Desk:Grid
    {
        readonly Grid root;
        readonly string preference;
        readonly List<FrameworkElement> labels=new List<FrameworkElement>();
        public bool Zh { get; private set; }
        public Ledger Book { get; private set; }
        public BitmapSource Photo {get;private set;}
        public int Index {get;private set;}
        public double Zoom {get;private set;}
        public bool Working {get;private set;}
        public bool Dirty {get;private set;}
        public readonly Button English,Chinese,Accept,Save,Add,Remove,Undo,ZoomIn,ZoomOut;
        public readonly TextBox Item,Qty,Price,Amount,Total;
        public readonly Border Highlight;
        readonly ListBox list;
        readonly Grid sheet;
        readonly ScrollViewer viewport;
        string noticeEn,noticeZh, lastEngine;
        Line removed;
        int removedAt;
        bool updating,small;
        Line Current {get{return Index>=0 && Index<Book.Rows.Count?Book.Rows[Index]:null;}}
        public string T(string en,string zh){return Zh?zh:en;}
        TElement El<TElement>(string id) where TElement:FrameworkElement {return (TElement)root.FindName(id);}
        Button Btn(string id){return El<Button>(id);}
        TextBlock Text(string id){return El<TextBlock>(id);}
        static Brush Ink(string color){var b=(SolidColorBrush)new BrushConverter().ConvertFromString(color); b.Freeze();return b;}
        static void Show(UIElement el,bool visible){el.Visibility=visible?Visibility.Visible:Visibility.Collapsed;}
        static void Hint(FrameworkElement element,string message) {
            AutomationProperties.SetName(element,message);
            element.ToolTip=message;
        }
        public static Stream Resource(string key){return typeof(Desk).Assembly.GetManifestResourceStream(key);}
        public Desk(string pref) {
            preference=pref;
            try { Zh=File.Exists(pref) && new FileInfo(pref).Length<32 && File.ReadAllText(pref).Trim()=="zh-CN"; } catch { Zh=false; }
            using(var stream=Resource("layout")) root=(Grid)XamlReader.Load(stream);
            Children.Add(root);
            using(var stream=Resource("icon")) {
                var frames=new IconBitmapDecoder(stream,BitmapCreateOptions.None,BitmapCacheOption.OnLoad).Frames;
                El<Image>("Mark").Source=frames.OrderByDescending(x=>x.PixelWidth).First();
            }
            Visit(root);
            English=Btn("English");Chinese=Btn("Chinese"); Accept=Btn("Accept"); Save=Btn("Save");
            Add=Btn("Add");Remove=Btn("Remove");Undo=Btn("Undo");ZoomIn=Btn("ZoomIn");ZoomOut=Btn("ZoomOut");
            Item=El<TextBox>("Item"); Qty=El<TextBox>("Qty"); Price=El<TextBox>("Price");
            Amount=El<TextBox>("Amount"); Total=El<TextBox>("Total");
            Highlight=El<Border>("Highlight");list=El<ListBox>("Lines");
            sheet=El<Grid>("Sheet");viewport=El<ScrollViewer>("Viewport");
            Book=new Ledger();Index=-1;Zoom=1;
            English.Click+=(s,e)=>LanguageTo(false);
            Chinese.Click+=(s,e)=>LanguageTo(true);
            Btn("OpenFile").Click+=Choose;
            Btn("Replace").Click+=Choose;
            Btn("Help").Click+=(s,e)=>Help();
            Btn("Dismiss").Click+=(s,e)=>ClearNotice();
            Btn("Scan").Click+=Scan;
            ZoomIn.Click+=(s,e)=>ZoomTo(Zoom*1.5);
            ZoomOut.Click+=(s,e)=>ZoomTo(Zoom/1.5);
            Btn("Fit").Click+=(s,e)=>ZoomTo(1);
            sheet.MouseLeftButtonDown+=(s,e)=>{
                Point p=e.GetPosition(sheet);
                if(Photo!=null) SelectAt(p.X*Photo.PixelWidth/sheet.Width,p.Y*Photo.PixelHeight/sheet.Height);
            };
            viewport.SizeChanged+=(s,e)=>Place(true);
            SizeChanged+=(s,e)=>Layout();
            El<FrameworkElement>("Meter").SizeChanged+=(s,e)=>Summary();
            list.SelectionChanged+=(s,e)=>{if(!updating && list.SelectedIndex>=0) Select(list.SelectedIndex);};
            foreach(TextBox box in new[]{Item,Qty,Price,Amount,Total}) box.TextChanged+=Edit;
            Add.Click+=(s,e)=>AddLine();
            Undo.Click+=(s,e)=>{
                if(removed==null)return;
                var i=Math.Min(removedAt,Book.Rows.Count);
                Book.Rows.Insert(i,removed); removed=null;
                Dirty=true;ClearNotice();Rebuild(i);
            };
            Remove.Click+=(s,e)=>{
                if(Current==null)return;
                removed=Current;removedAt=Index;Book.Rows.RemoveAt(Index);
                Dirty=true;ClearNotice();Rebuild(Math.Min(Index,Book.Rows.Count-1));
            };
            Accept.Click+=(s,e)=>Confirm();
            Save.Click+=(s,e)=>SaveAs();
            PreviewKeyDown+=Keys;
            Translate();
            Layout();
        }
        void Visit(DependencyObject node) {
            var item=node as FrameworkElement;
            if(item!=null && item.Tag is string) labels.Add(item);
            foreach(var child in LogicalTreeHelper.GetChildren(node))
                if(child is DependencyObject) Visit((DependencyObject)child);
        }
        void LanguageTo(bool zh) {
            Zh=zh;
            Translate();
            try {
                Directory.CreateDirectory(Path.GetDirectoryName(preference));
                File.WriteAllText(preference,zh?"zh-CN":"en");
            } catch {
                Notice("Language changed for this session. Preferences could not be saved.","无法写入偏好。本次使用仍可切换语言。");
            }
        }
        void Translate() {
            root.Language=XmlLanguage.GetLanguage(Zh?"zh-CN":"en");
            foreach(var el in labels) {
                var parts=((string)el.Tag).Split('|');
                string value=parts[Zh?1:0];
                if(el is Button) ((Button)el).Content=value;
                else ((TextBlock)el).Text=value;
            }
            foreach(var b in new[]{Chinese,English}) {
                bool selected=(b==Chinese)==Zh;
                b.Background=selected?Ink("#185643"):Brushes.Transparent;
                b.Foreground=selected?Brushes.White:Ink("#174E41");
                AutomationProperties.SetName(b,b.Content+(selected?T(", active","，当前语言"):""));
            }
            foreach(TextBox box in new[]{Item,Qty,Price,Amount,Total}) AutomationProperties.SetLabeledBy(box,Text(box.Name+"Label"));
            Hint(ZoomIn,T("Zoom in","放大"));
            Hint(ZoomOut,T("Zoom out","缩小"));
            Hint(Btn("Dismiss"),T("Dismiss message","关闭提示"));
            Hint(Total,T("Compare this amount with the total printed on the original.","请与原图上的实付总额核对。"));
            Hint(Undo,T("Restore last removed line","恢复上次删除的行"));
            AutomationProperties.SetName(list,T("Receipt lines","小票明细"));
            AutomationProperties.SetName(viewport,T("Original receipt image","原始小票图片"));
            Text("Message").Text=T(noticeEn,noticeZh);
            Display();
            for(int i=0;i<Book.Rows.Count;i++) Paint(i);
            Summary();
        }
        void Layout() {
            small=ActualWidth<950 || ActualHeight<615;
            El<DockPanel>("Header").Margin=small?new Thickness(11,4,9,4):new Thickness(24,14,24,14);
            Show(Text("Subtitle"),!small);
            Text("Brand").FontSize=small?18:23;
            El<Image>("Mark").Width=El<Image>("Mark").Height=small?30:37;
            El<Viewbox>("Illustration").Height=small?132:210;
            El<StackPanel>("Steps").Margin=small?new Thickness(24,12,20,12):new Thickness(56,24,56,24);
            Text("Welcome").FontSize=small?23:34;
            Text("Welcome").Margin=new Thickness(0,6,0,small?12:30);
            Text("Privacy").Margin=new Thickness(0,small?10:36,0,0);
            foreach(var divider in El<StackPanel>("Steps").Children.OfType<Border>())
                divider.Margin=new Thickness(0,small?8:20,0,small?8:20);
            El<Grid>("Source").Margin=small?new Thickness(7,2,7,5):new Thickness(14,8,14,12);
            Show(Text("ScanNote"),!small);
            El<DockPanel>("LineBar").Margin=small?new Thickness(10,3,10,2):new Thickness(22,18,22,10);
            El<DockPanel>("Meter").Margin=small?new Thickness(10,0,10,3):new Thickness(22,0,22,12);
            Text("ItemsTitle").FontSize=small?18:25;
            El<Border>("Editor").Padding=small?new Thickness(10,4,10,4):new Thickness(22,12,22,12);
            El<DockPanel>("Actions").Margin=new Thickness(0,small?4:10,0,0);
            El<StackPanel>("Base").Margin=small?new Thickness(10,4,10,4):new Thickness(22,13,22,16);
            Text("Reason").Margin=new Thickness(0,0,0,small?2:7);
            Text("Match").Margin=new Thickness(0,small?2:7,0,0);
            Text("Sum").FontSize=small?17:22;
            foreach(var box in new[]{Item,Qty,Price,Amount,Total}) {
                box.Height=small?29:34;
                box.Padding=small?new Thickness(2,0,2,0):new Thickness(6,1,6,1);
                box.FontSize=small?14:15;
            }
            for(int i=0;i<Book.Rows.Count;i++) Paint(i);
            Place(true);Summary();
        }
        void Notice(string en,string zh) {
            El<Border>("Notice").Background=Ink("#B0F2F8");noticeEn=en;noticeZh=zh;Text("Message").Text=T(en,zh);
            Show(El<Border>("Notice"),true);
        }
        void ClearNotice(){Show(El<Border>("Notice"),false);}
        void Help() {
            MessageBox.Show(T(
                "Open one upright JPG or PNG (20 MB, 20 million pixels, 16,000 per side). Use only your own images.\n\nChoose a trusted Tesseract 5 program with eng or chi_sim in its tessdata folder, or add lines manually. A scan can miss, split or join lines. Select a line in the list or photo. Add missing items and remove non-items.\n\nCheck signs on discounts and returns. Use a dot for decimals. Enter both quantity and unit price, or leave both empty. Include tax separately only if excluded from item prices.\n\nConfirm each line and check the printed total before saving a new CSV. Edits stay in memory until you save.\n\nCtrl+O  Open     Ctrl+N  Add line     Enter  Confirm     Ctrl+S  Save",
                "打开一张正向 JPG 或 PNG（20 MB、2000 万像素、单边 16000 像素以内）。只用自己的图片。\n\n选择可信的 Tesseract 5 程序，旁边的 tessdata 目录需有 eng 或 chi_sim。也可手动添加。识别可能漏行、拆行或合并。点选图片或列表中的行，补录漏项、删除非商品行。\n\n核实折扣与退货的正负号。小数用点。数量和单价一起填写或同时留空。仅当明细未含税时单列税费。\n\n逐行确认并对照原图核实票面实付总额，然后另存新 CSV。保存前仅在内存中编辑。\n\nCtrl+O 打开　Ctrl+N 加一行　Enter 确认　Ctrl+S 保存"),"LXTillFolio");
        }
        void Keys(object sender,KeyEventArgs e) {
            if(Working)return;
            if(Keyboard.Modifiers==ModifierKeys.Control) {
                if(e.Key==Key.O) Choose(this,null);
                else if(e.Key==Key.N && Photo!=null) AddLine();
                else if(e.Key==Key.S && Book.Ready) SaveAs();
                else return;
            } else if(e.Key==Key.Enter && (list.IsKeyboardFocusWithin || (e.OriginalSource is TextBox && e.OriginalSource!=Total))) Confirm();
            else return;
            e.Handled=true;
        }
        public bool Ask(string en,string zh){
            return MessageBox.Show(T(en,zh),"LXTillFolio",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)==MessageBoxResult.Yes;
        }
        void Choose(object sender,RoutedEventArgs args) {
            var picker=new OpenFileDialog{Title=T("Open your receipt","打开自己的小票"),Filter=T("Receipt image","小票图片")+"|*.png;*.jpg;*.jpeg",CheckFileExists=true};
            if(picker.ShowDialog()!=true)return;
            if(Dirty && !Ask("Discard current edits and open another image?","放弃当前修改并打开另一张图片？"))return;
            Open(picker.FileName);
        }
        public bool Open(string path) {
            BitmapSource photo;
            try {photo=Engine.Load(path);}
            catch {
                Notice("Can't read this image. Choose a local JPG or PNG under 20 MB and 20 MP.","图片无法读取。请选择 20 MB、2000 万像素以内的本机 JPG 或 PNG。");
                return false;
            }
            Photo=photo;
            El<Image>("PhotoView").Source=Photo;
            Zoom=1; Apply(new Ledger());Dirty=false;
            Place(false);
            return true;
        }
        public void Busy(bool value) {
            Working=value;
            Display();
        }
        async void Scan(object sender,RoutedEventArgs args) {
            if(Working || Photo==null)return;
            var picker=new OpenFileDialog{Title=T("Choose your trusted Tesseract 5 executable","选择可信的 Tesseract 5 程序"),Filter="Tesseract 5|tesseract.exe",CheckFileExists=true};
            if(lastEngine!=null) picker.FileName=lastEngine;
            if(picker.ShowDialog()!=true)return;
            string exe=picker.FileName;
            try {
                if(!Engine.Allowed(exe))throw new InvalidDataException();
                if(!Ask("Run this program and pass it the current receipt image?\n\n"+exe+"\n\nOnly approve an installation you trust. A successful scan replaces the current lines.",
                        "运行以下程序并传入当前小票图片？\n\n"+exe+"\n\n仅允许可信安装。识别成功将替换当前明细。"))return;
                lastEngine=exe;
                ClearNotice();Busy(true);
                var result=await Task.Run(()=>Engine.Recognize(Photo,exe));
                Apply(result);
            } catch {
                Notice("Scan failed. Check Tesseract 5 and its eng or chi_sim data, or add lines manually.","识别失败。请检查 Tesseract 5 和 eng 或 chi_sim 语言包，也可手动添加。");
            } finally { Busy(false); }
        }
        public void Apply(Ledger book) {
            Book=book;removed=null;Dirty=book.Rows.Count>0;
            ClearNotice();updating=true;Total.Text=book.Total;updating=false;
            Rebuild(book.Rows.Count==0?-1:0);
        }
        void Rebuild(int at) {
            updating=true;
            list.Items.Clear();
            for(int i=0;i<Book.Rows.Count;i++) {
                list.Items.Add(new ListBoxItem());
                Paint(i);
            }
            updating=false;
            Select(at);
        }
        void Display() {
            bool opened=Photo!=null;
            Show(El<Grid>("Intro"),!opened);Show(El<ScrollViewer>("Guide"),!opened);
            Show(Btn("Replace"),opened);Show(El<Grid>("Source"),opened);Show(El<Grid>("Work"),opened);
            Btn("Replace").IsEnabled=!Working;
            Btn("Scan").IsEnabled=!Working;
            Btn("Scan").Content=Working?T("Reading…","识别中…"):T("Read with Tesseract","用 Tesseract 识别");
            El<Grid>("Work").IsEnabled=!Working;
            Show(El<ScrollViewer>("StartManual"),Current==null);
            Show(El<Border>("Editor"),Current!=null);
            Show(Undo,removed!=null);
            Show(El<StackPanel>("Base"),Current!=null);
        }

        void AddLine() {
            if(Book.Rows.Count>=200){Notice("Limit reached. Review up to 200 lines at a time.","单次最多核对 200 行。");return;}
            ClearNotice();Dirty=true;
            int at=Index+1;
            // A new manual line follows the selected one.
            Book.Rows.Insert(at,new Line());
            Rebuild(at);
            if(IsLoaded) Item.Focus();
        }
        void Edit(object sender,TextChangedEventArgs args) {
            if(updating)return;
            ClearNotice();Dirty=true;Book.Total=Total.Text;
            if(Current!=null && sender!=Total) {
                Current.Name=Item.Text;Current.Qty=Qty.Text;Current.Price=Price.Text;Current.Amount=Amount.Text;
                Paint(Index);
            }
            Summary();
        }
        void Confirm() {
            if(Current==null)return;
            if(!Current.Confirm()) {
                Notice(Trouble(false),Trouble(true));
                return;
            }
            ClearNotice();Dirty=true;Paint(Index);
            int next=Book.Rows.FindIndex(Index+1,x=>!x.Done);
            if(next<0) next=Book.Rows.FindIndex(x=>!x.Done);
            if(next>=0) Select(next);
            else Summary();
        }
        string Trouble(bool zh) {
            if(String.IsNullOrWhiteSpace(Item.Text) || Item.Text.Any(Char.IsControl) || Item.Text.Length>240)
                return zh?"请填写商品名，限 240 字，不含制表符。":"Enter an item name, up to 240 characters without tabs.";
            if(!Line.Number(Amount.Text).HasValue)
                return zh?"小计请用数字，最多两位小数，例如 -1.20。":"Enter an amount with up to two decimals, such as -1.20.";
            return zh?"请核对数量 × 单价和小计，或同时留空数量与单价。":"Check quantity × price against the amount, or clear both quantity and price.";
        }
        string Reason(Line r) {
            if(r.Done)return T("Confirmed","已确认");
            var reasons=new List<string>();
            if(r.Kind=="return")reasons.Add(T("Return","退货"));
            if(r.Kind=="discount")reasons.Add(T("Discount","折扣"));
            if(r.Kind=="negative")reasons.Add(T("Negative amount","负数金额"));
            if(r.Unclear)reasons.Add(T("Unclear","识别存疑"));
            if(reasons.Count==0)reasons.Add(T("Review","待确认"));
            return String.Join(" · ",reasons);
        }
        void Paint(int i) {
            var row=Book.Rows[i]; var node=(ListBoxItem)list.Items[i];
            string name=String.IsNullOrWhiteSpace(row.Name)?T("New item","新商品"):row.Name;
            string amount=row.Amount==""?"—":row.Amount;
            string status=Reason(row);
            var outer=new DockPanel{LastChildFill=true,Margin=new Thickness(small?5:11,small?5:9,small?4:11,small?5:9)};
            var number=new TextBlock{
                Text=row.Done?"✓":(i+1).ToString("00"),FontSize=14,FontWeight=FontWeights.Bold,
                Foreground=Ink(row.Done?"#13674B":"#596D61"),FontFamily=new FontFamily("Segoe UI"),
                VerticalAlignment=VerticalAlignment.Center,Width=small?31:38
            };
            outer.Children.Add(number);
            var value=new TextBlock{Text=amount,FontFamily=new FontFamily("Consolas"),FontSize=small?15:17,
                VerticalAlignment=VerticalAlignment.Center,Foreground=Ink(amount.StartsWith("-")?"#1F50B4":"#1A3D32"),
                FontWeight=FontWeights.Bold,TextTrimming=TextTrimming.CharacterEllipsis,MaxWidth=small?95:148};
            DockPanel.SetDock(value,Dock.Right);outer.Children.Add(value);
            var state=new TextBlock{Text=status,Foreground=Ink(row.Done?"#13674B":"#124DC3"),
                Width=small?78:121,VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(4,0,8,0),
                FontSize=13,TextTrimming=TextTrimming.CharacterEllipsis};
            DockPanel.SetDock(state,Dock.Right);outer.Children.Add(state);
            var product=new TextBlock{Text=name,FontSize=small?14:15,FontWeight=FontWeights.SemiBold,
                TextTrimming=TextTrimming.CharacterEllipsis,Foreground=Ink("#1E3E33"),VerticalAlignment=VerticalAlignment.Center};
            outer.Children.Add(product);
            node.Content=new Border{Child=outer,BorderThickness=new Thickness(0,0,0,1),BorderBrush=Ink("#DBE0E5")};
            Hint(node,String.Join("   ",(i+1).ToString(),name,status,amount)+(row.Source==""?"":"\n"+row.Source));
        }
        void Summary() {
            int count=Book.Rows.Count, done=Book.Rows.Count(x=>x.Done);
            Text("Count").Text=done+" / "+count+T(" checked"," 已核");
            var bar=El<Border>("Progress");
            bar.Width=count==0?0:Math.Max(0,El<DockPanel>("Meter").ActualWidth-Text("Count").ActualWidth-12)*done/count;
            Save.IsEnabled=Book.Ready;
            if(Current==null)return;
            var r=Current;
            var reason=Text("Reason");
            reason.Text=T("Line ","第 ")+(Index+1).ToString("00")+T("   /   "," 行   /   ")+Reason(r);
            if(!r.Done && (r.Kind=="discount" || r.Kind=="return" || r.Kind=="negative"))
                reason.Text+=T("  ·  Check the sign","  ·  核对正负号");
            else if(!r.Done && !r.Box.IsEmpty)
                reason.Text+=T("  ·  Compare with the image","  ·  对照原图");
            else if(r.Box.IsEmpty && !r.Done)reason.Text+=T("  ·  Qty and unit price are optional","  ·  数量和单价可一同留空");
            reason.Foreground=Ink(r.Done?"#17604B":"#1248B6");
            reason.ToolTip=reason.Text+"\n"+r.Source;
            var sum=Text("Sum");
            sum.Text=Book.Complete?Ledger.Money(Book.Sum):"—";
            sum.ToolTip=sum.Text;
            var total=Line.Number(Book.Total);
            var label=Text("Match");
            label.Foreground=Ink("#194BB0");
            if(!Book.Complete) label.Text=T("Fill in every line amount.","请补全每行小计。");
            else if(!total.HasValue) label.Text=T("Enter the total printed on the receipt.","请输入票面实付总额。");
            else if(total.Value!=Book.Sum)
                label.Text=T("Difference ","差额 ")+Ledger.Money(Book.Sum-total.Value)+T("  ·  Check missing lines and signs.","  ·  请检查漏行和正负号。");
            else {
                label.Text=Book.Ready?T("✓  Totals match. Check the photo before saving.","✓  合计相符。请最后对照原图再保存。"):
                    T("Totals match. Confirm each line to save.","合计相符。请逐行确认后保存。");
                label.Foreground=Ink("#196148");
            }
        }
        public void Select(int i) {
            if(i < -1 || i>=Book.Rows.Count)return;
            Index=i;
            updating=true;
            list.SelectedIndex=i;
            if(Current!=null) {
                Item.Text=Current.Name;Qty.Text=Current.Qty;Price.Text=Current.Price;Amount.Text=Current.Amount;
                list.ScrollIntoView(list.Items[i]);
            }
            updating=false;
            ClearNotice();Display();Summary();Place(true);
        }
        public bool SelectAt(double x,double y) {
            int at=Book.Rows.FindIndex(r=>!r.Box.IsEmpty && r.Box.Contains(x,y));
            if(at<0)return false;
            Select(at);return true;
        }
        void ZoomTo(double z){Zoom=Math.Min(8,Math.Max(1,z));Place(true);}
        void Place(bool scroll) {
            Show(Highlight,false);
            if(Photo==null || viewport.ActualWidth<5 || viewport.ActualHeight<5)return;
            double scale=Math.Min((viewport.ActualWidth-3)/Photo.PixelWidth,(viewport.ActualHeight-3)/Photo.PixelHeight)*Zoom;
            sheet.Width=Photo.PixelWidth*scale;sheet.Height=Photo.PixelHeight*scale;
            ZoomIn.IsEnabled=Zoom<8;ZoomOut.IsEnabled=Zoom>1;
            if(Current==null || Current.Box.IsEmpty)return;
            var box=Current.Box;
            Highlight.Width=box.Width*scale+12;Highlight.Height=box.Height*scale+8;
            Canvas.SetLeft(Highlight,box.X*scale-6);
            Canvas.SetTop(Highlight,box.Y*scale-4);
            Show(Highlight,true);
            if(scroll && Zoom>1) {
                viewport.ScrollToVerticalOffset(Math.Max(0,(box.Y+box.Height/2)*scale-viewport.ActualHeight/2));
                viewport.ScrollToHorizontalOffset(Math.Max(0,(box.X+box.Width/2)*scale-viewport.ActualWidth/2));
            }
        }
        void SaveAs() {
            if(!Book.Ready)return;
            if(!Ask("Does "+Ledger.Money(Book.Sum)+" match the original? Check for missing items before saving a new CSV.",
                    "请对照原图核实总额 "+Ledger.Money(Book.Sum)+"，确认没有漏项后另存新 CSV。是否继续？"))return;
            var save=new SaveFileDialog{Title=T("Save a new CSV","另存新 CSV"),Filter="CSV|*.csv",DefaultExt=".csv",AddExtension=true,
                FileName=T("Receipt","购物小票")+".csv",OverwritePrompt=false};
            if(save.ShowDialog()==true) Export(save.FileName);
        }
        public bool Export(string path) {
            try {Book.Write(path,Zh);}
            catch {
                Notice("Could not save. Use a new local CSV name and a writable folder.","保存失败。请在可写的本机文件夹使用新的 CSV 文件名。");
                return false;
            }
            Dirty=false;
            Notice("CSV saved. Your original image is unchanged.","CSV 已保存，原图保持不变。");
            El<Border>("Notice").Background=Ink("#D5EAD5");
            return true;
        }
    }
}
