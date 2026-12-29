using System;
using System.IO;
using System.Linq;
using System.Globalization;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Input;

namespace Kalmia {
    public partial class Desktop {
        sealed class Row {
            public int Start,Count,Group;
            public double Y,Height;
        }
        readonly List<Row> rows=new List<Row>();
        readonly Dictionary<int,BitmapSource> cache=new Dictionary<int,BitmapSource>();
        readonly Queue<int> order=new Queue<int>();
        readonly Dictionary<int,Image> visible=new Dictionary<int,Image>();
        readonly Dictionary<int,TextBlock> faults=new Dictionary<int,TextBlock>();
        bool loading;
        double width,cell;
        public int CacheCount {get{return cache.Count;}}
        public bool Ready {get{return scan==null && !loading;}}
        static readonly Dictionary<string,SolidColorBrush> inks=new Dictionary<string,SolidColorBrush>();
        static SolidColorBrush Brush(string hex){
            SolidColorBrush b;
            if(!inks.TryGetValue(hex,out b)){
                b=(SolidColorBrush)new BrushConverter().ConvertFromString(hex);b.Freeze();inks.Add(hex,b);
            }
            return b;
        }
        void DrawCalendar(){
            bool old=updating;updating=true;
            DateTime? when=Data.Items[Selected].When;
            int y=when.HasValue?when.Value.Year:year.SelectedItem==null?0:(int)year.SelectedItem;
            if(y!=0)year.SelectedItem=y;
            var months=Get<System.Windows.Controls.Primitives.UniformGrid>("Months");months.Children.Clear();
            var totals=new int[12];var first=new int[12];var daily=new int[12,15];
            foreach(var p in Data.Items.Take(Data.Dated).Select((item,i)=>new {item,i})){
                var d=p.item.When.Value;
                if(d.Year!=y)continue;
                int m=d.Month-1;
                if(totals[m]++==0)first[m]=p.i;
                daily[m,Math.Min(14,(d.Day-1)/2)]++;
            }
            int max=Math.Max(1,daily.Cast<int>().Max());
            for(int m=0;m<12;m++){
                bool active=when.HasValue && when.Value.Month==m+1;
                var stock=new StackPanel();
                var name=Zh?(m+1)+"月":CultureInfo.InvariantCulture.DateTimeFormat.AbbreviatedMonthNames[m];
                var chart=new System.Windows.Controls.Primitives.UniformGrid{Columns=15,Rows=1,Height=28,Margin=new Thickness(0,4,0,2)};
                for(int j=0;j<15;j++)chart.Children.Add(new Border{Height=daily[m,j]==0?1:3+25.0*daily[m,j]/max,
                    Background=Brush(daily[m,j]==0?"#4E688A":active?"#77FFDA":"#8FAEFF"),
                    VerticalAlignment=VerticalAlignment.Bottom,Margin=new Thickness(0,0,1,0)});
                stock.Children.Add(new TextBlock{Text=name,FontSize=13,HorizontalAlignment=HorizontalAlignment.Center});
                stock.Children.Add(chart);
                stock.Children.Add(new TextBlock{Text=totals[m].ToString(),FontSize=12,HorizontalAlignment=HorizontalAlignment.Center});
                var button=new Button{Content=stock,Padding=new Thickness(4,2,4,2),Margin=new Thickness(1,0,1,0),Foreground=Brush("#F5FAFF"),
                    Background=Brush(active?"#264E89":"#122746"),BorderBrush=Brush(active?"#649CFD":"#122746"),IsEnabled=totals[m]>0};
                int target=first[m];
                button.Click+=(s,e)=>Select(target);
                stock.SetBinding(FrameworkElement.WidthProperty,new System.Windows.Data.Binding("ActualWidth"){Source=button,Converter=new Inset()});
                button.ToolTip=T("Month",Zh?(m+1).ToString():name,totals[m]);A11y(button,(string)button.ToolTip);
                months.Children.Add(button);
            }
            int missing=Data.Items.Count-Data.Dated;
            B("Undated").Content=T("Undated")+"\n"+missing;
            B("Undated").IsEnabled=missing>0;
            B("Undated").Background=Brush(!when.HasValue?"#264E89":"#213E65");
            updating=old;
        }
        sealed class Inset:System.Windows.Data.IValueConverter{
            public object Convert(object v,Type t,object p,CultureInfo c){return Math.Max(1,(double)v-12);}
            public object ConvertBack(object v,Type t,object p,CultureInfo c){throw new NotSupportedException();}
        }
        void Layout(bool scroll){
            if(sheet.ViewportWidth<=0)return;
            width=sheet.ViewportWidth;int cols=Math.Max(2,(int)((width-28)/176));
            cell=Math.Floor((width-40-10*(cols-1))/cols);
            double height=Math.Floor(cell*.654)+36;
            rows.Clear();
            double y=0;
            for(int k=0;k<=Book.Groups.Count;k++){
                bool missing=k==Book.Groups.Count;
                int start=missing?Data.Dated:Book.Groups[k],end=missing?Data.Items.Count:Book.End(k);
                if(start==end)continue;
                rows.Add(new Row{Start=start,Group=missing?-1:k,Y=y,Height=55});y+=55;
                for(int i=start;i<end;i+=cols){
                    rows.Add(new Row{Start=i,Count=Math.Min(cols,end-i),Y=y,Height=height});
                    y+=height;
                }
                y+=5;
            }
            page.Height=y+15;
            if(scroll)Reveal(true);
            Paint();
        }
        int RowOf(){
            return rows.FindIndex(r=>Selected>=r.Start && Selected<r.Start+r.Count);
        }
        int Vertical(int direction){
            int r=RowOf();if(r<0)return Selected;
            for(int i=r+direction;i>=0 && i<rows.Count;i+=direction)if(rows[i].Count>0)
                return rows[i].Start+Math.Min(rows[i].Count-1,Selected-rows[r].Start);
            return Selected;
        }
        void Reveal(bool force){
            int r=RowOf();if(r<0)return;
            var row=rows[r];
            double top=r>0 && rows[r-1].Count==0?rows[r-1].Y:row.Y;
            if(force || top<sheet.VerticalOffset || row.Y>=sheet.VerticalOffset+sheet.ViewportHeight)sheet.ScrollToVerticalOffset(top);
            else if(row.Y+row.Height>sheet.VerticalOffset+sheet.ViewportHeight)
                sheet.ScrollToVerticalOffset(row.Y+row.Height-sheet.ViewportHeight+6);
        }
        void Put(FrameworkElement item,double x,double y){
            Canvas.SetLeft(item,x);Canvas.SetTop(item,y);page.Children.Add(item);
        }
        void Paint(){
            if(width<100 || Book==null)return;
            page.Children.Clear();visible.Clear();faults.Clear();
            double from=sheet.VerticalOffset-30,until=sheet.VerticalOffset+sheet.ViewportHeight+30;
            foreach(var row in rows){
                if(row.Y>until)break;
                if(row.Y+row.Height<from)continue;
                if(row.Count==0)Header(row);
                else for(int i=0;i<row.Count;i++)Tile(row,i);
            }
            Pump();
        }
        void Header(Row row){
            int k=row.Group,end=k<0?Data.Items.Count:Book.End(k);
            var header=new DockPanel{Width=width-40,Height=35};
            var count=new TextBlock{Text=T("Count",end-row.Start),Foreground=Brush("#4C6384"),VerticalAlignment=VerticalAlignment.Center};
            DockPanel.SetDock(count,Dock.Right);header.Children.Add(count);
            string range="";
            if(k>=0){
                var a=Data.Items[row.Start].When.Value;var b=Data.Items[end-1].When.Value;
                range=a.ToString(Zh?"yyyy年M月d日  HH:mm":"MMM d, yyyy   HH:mm",CultureInfo.InvariantCulture)+" – "+
                    b.ToString(a.Date==b.Date?"HH:mm":a.Year!=b.Year?"yyyy-MM-dd HH:mm":Zh?"M月d日  HH:mm":"MMM d   HH:mm",CultureInfo.InvariantCulture);
            }
            var date=new TextBlock{Text=range,ToolTip=range,Foreground=Brush("#476080"),VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(15,0,18,0)};
            DockPanel.SetDock(date,Dock.Right);header.Children.Add(date);
            header.Children.Add(new Border{Width=4,Height=20,CornerRadius=new CornerRadius(2),Background=Brush(Book.Index(Selected)==k?"#194BD6":"#93ABCE"),Margin=new Thickness(0,0,10,0)});
            header.Children.Add(new TextBlock{Text=EventName(k),FontWeight=FontWeights.SemiBold,FontSize=18,TextTrimming=TextTrimming.CharacterEllipsis,VerticalAlignment=VerticalAlignment.Center});
            Put(header,20,row.Y+10);
        }
        void Tile(Row row,int col){
            int i=row.Start+col;
            var p=Data.Items[i];bool active=i==Selected;
            var tile=new Grid{Width=cell,Height=row.Height-9,Cursor=Cursors.Hand,ToolTip=p.Key,Background=Brush(active?"#DFE9FF":"#F6F8FD")};
            tile.RowDefinitions.Add(new RowDefinition());tile.RowDefinitions.Add(new RowDefinition{Height=new GridLength(25)});
            var image=new Image{Stretch=Stretch.UniformToFill};
            var box=new Grid{ClipToBounds=true,Background=Brush("#DFE7F4")};
            box.Children.Add(image);
            var error=new TextBlock{Text=T("LoadError"),TextWrapping=TextWrapping.Wrap,Margin=new Thickness(8),VerticalAlignment=VerticalAlignment.Center,Visibility=Visibility.Collapsed};
            box.Children.Add(error);
            var edge=new Border{BorderThickness=new Thickness(active?3:0),BorderBrush=Brush("#194BD6"),Child=box};
            tile.Children.Add(edge);
            var caption=new DockPanel{Margin=new Thickness(4,2,4,1)};
            if(p.When.HasValue){
                var time=new TextBlock{Text=p.When.Value.ToString("HH:mm:ss",CultureInfo.InvariantCulture),FontSize=12,Foreground=Brush(active?"#1543BA":"#42597D")};
                DockPanel.SetDock(time,Dock.Right);caption.Children.Add(time);
            }
            caption.Children.Add(new TextBlock{Text=Path.GetFileName(p.Key),TextTrimming=TextTrimming.CharacterEllipsis,FontSize=12,Margin=new Thickness(0,0,6,0),Foreground=Brush(active?"#1439A2":"#2D476A"),FontWeight=active?FontWeights.SemiBold:FontWeights.Normal});
            Grid.SetRow(caption,1);tile.Children.Add(caption);
            tile.MouseLeftButtonDown+=(s,e)=>{
                if(e.ClickCount==2 && Selected==i)Zoom();else Select(i);
                e.Handled=true;
            };
            A11y(tile,p.Key);Put(tile,20+col*(cell+10),row.Y);
            visible.Add(i,image);faults.Add(i,error);
            if(cache.ContainsKey(i))Fill(i);
        }
        void ClearImages(){
            order.Clear();cache.Clear();visible.Clear();faults.Clear();rows.Clear();
            page.Children.Clear();sheet.ScrollToTop();width=0;
        }
        void Fill(int i){
            if(!visible.ContainsKey(i))return;
            visible[i].Source=cache[i];
            faults[i].Visibility=cache[i]==null?Visibility.Visible:Visibility.Collapsed;
        }
        void ShowImage(){
            BitmapSource src;
            bool has=cache.TryGetValue(Selected,out src);
            Get<Image>("Preview").Source=src;
            Label("NoPreview").Text=has && src==null?T("LoadError"):"";
        }
        // One decode in flight. Re-read the current viewport after every await.
        async void Pump(){
            if(loading)return;
            loading=true;
            try{
                while(!closed){
                    var data=Data;
                    int pick=Selected;
                    if(cache.ContainsKey(pick)){
                        pick=-1;
                        foreach(int i in visible.Keys)if(!cache.ContainsKey(i) && visible[i].Source==null && faults[i].Visibility!=Visibility.Visible){pick=i;break;}
                    }
                    if(pick<0)break;
                    BitmapSource image=null;
                    try{image=await Task.Run(()=>Photos.Load(data.Items[pick],540));}catch(Exception){}
                    if(data!=Data || closed)continue;
                    if(order.Count>=96){
                        int old=order.Dequeue();cache.Remove(old);
                    }
                    order.Enqueue(pick);cache[pick]=image;Fill(pick);
                    if(pick==Selected)ShowImage();
                }
            }finally{loading=false;}
        }
        void Zoom(){
            if(!CheckDraft())return;
            var view=new Window{Owner=View,Title=Label("Filename").Text,WindowStartupLocation=WindowStartupLocation.CenterOwner,
                Width=View.ActualWidth*.89,Height=View.ActualHeight*.9,Background=Brush("#0E1E35"),MinHeight=350,MinWidth=520};
            var body=new DockPanel{Margin=new Thickness(16)};
            var commands=new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Center,Margin=new Thickness(0,12,0,0)};
            DockPanel.SetDock(commands,Dock.Bottom);body.Children.Add(commands);
            var frame=new Image{Stretch=Stretch.Uniform};body.Children.Add(frame);view.Content=body;
            Action<int> move=step=>{
                if(Selected+step<0 || Selected+step>=Data.Items.Count)return;
                Select(Selected+step);
                try{frame.Source=Photos.Load(Data.Items[Selected],2000);view.Title=Data.Items[Selected].Key;}
                catch(Exception){frame.Source=null;view.Title=T("LoadError");}
            };
            foreach(string key in new[]{"Previous","Next","Close"}){
                var b=new Button{Content=T(key),Padding=new Thickness(12,5,12,5),Margin=new Thickness(4)};
                b.Click+=(s,e)=>{if(key=="Close")view.Close();else move(key=="Previous"?-1:1);};commands.Children.Add(b);
            }
            view.PreviewKeyDown+=(s,e)=>{
                if(e.Key==Key.Escape)view.Close();
                if(e.Key==Key.Left || e.Key==Key.Right){move(e.Key==Key.Left?-1:1);e.Handled=true;}
            };
            move(0);view.ShowDialog();
        }
    }
}
