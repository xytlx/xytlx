using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows;

namespace Till
{
    public class Line
    {
        string name="", qty="", price="", amount="";
        public string Name { get{return name;} set{if(name!=value) Done=false; name=value;} }
        public string Qty { get{return qty;} set{if(qty!=value) Done=false; qty=value;} }
        public string Price { get{return price;} set{if(price!=value) Done=false; price=value;} }
        public string Amount { get{return amount;} set{if(amount!=value) Done=false; amount=value;} }
        public bool Done {get; private set;}
        public Rect Box=Rect.Empty;
        public bool Unclear;
        public string Source="";
        public string Kind {
            get {
                if (Regex.IsMatch(Name,@"退货|退款|\b(return|refund)\b",RegexOptions.IgnoreCase)) return "return";
                if (Regex.IsMatch(Name,@"折扣|优惠|立减|\b(discount|coupon|saving[s]?)\b",RegexOptions.IgnoreCase)) return "discount";
                return Amount.StartsWith("-")?"negative":"item";
            }
        }
        public static decimal? Number(string value, bool quantity=false) {
            decimal v;
            if (String.IsNullOrEmpty(value) || value.Length>15 ||
                !Regex.IsMatch(value,quantity?@"^-?[0-9]{1,6}(\.[0-9]{1,3})?\z":@"^-?[0-9]{1,10}(\.[0-9]{1,2})?\z")
                || !Decimal.TryParse(value, NumberStyles.AllowLeadingSign|NumberStyles.AllowDecimalPoint,CultureInfo.InvariantCulture,out v)) return null;
            return v;
        }
        public bool Valid {
            get {
                var a=Number(Amount);
                if(String.IsNullOrWhiteSpace(Name) || Name.Length>240 || Name.Any(Char.IsControl) || !a.HasValue) return false;
                if(Qty=="" && Price=="") return true;
                var q=Number(Qty,true); var p=Number(Price);
                return q.HasValue && p.HasValue && q.Value!=0 && Decimal.Round(q.Value*p.Value,2,MidpointRounding.AwayFromZero)==a;
            }
        }
        public bool Confirm(){return Done=Valid;}
    }

    public class Ledger
    {
        public readonly List<Line> Rows=new List<Line>();
        public string Total="";
        public static string Money(decimal value){return value.ToString("0.00",CultureInfo.InvariantCulture);}
        public decimal Sum { get{return Rows.Sum(r=>Line.Number(r.Amount)??0);} }
        public bool Complete { get{return Rows.All(r=>Line.Number(r.Amount).HasValue);} }
        public bool Ready { get{return Rows.Count>0 && Rows.All(r=>r.Done && r.Valid) && Line.Number(Total)==Sum;} }

        sealed class Fragment
        {
            public string Key, Text;
            public Rect Box;
            public bool Weak;
        }
        // Only level-five words contribute geometry. Keep the full original for review.
        static List<Fragment> Read(string tsv) {
            var result=new List<Fragment>();
            using(var reader=new StringReader(tsv)) {
                string s;
                while((s=reader.ReadLine())!=null) {
                    var p=s.Split(new[]{'\t'},12);
                    if(p.Length!=12 || p[0]!="5" || String.IsNullOrWhiteSpace(p[11])) continue;
                    int x,y,w,h; double confidence;
                    if(!Int32.TryParse(p[6],out x)||!Int32.TryParse(p[7],out y)||!Int32.TryParse(p[8],out w)||!Int32.TryParse(p[9],out h)
                        || x<0 || y<0 || w<=0 || h<=0 || x>16000 || y>16000 || w>16000 || h>16000 || x+w>16000 || y+h>16000) throw new InvalidDataException();
                    var key=String.Join("/",p,1,4);
                    var box=new Rect(x,y,w,h);
                    bool weak=!Double.TryParse(p[10],NumberStyles.Float,CultureInfo.InvariantCulture,out confidence)
                        || !(confidence>=85 && confidence<=100);
                    var last=result.LastOrDefault();
                    if(last!=null && key==last.Key) {
                        if(last.Text.Length+p[11].Length>1000) throw new InvalidDataException();
                        last.Text+=" "+p[11].Trim();
                        last.Weak|=weak;
                        last.Box.Union(box);
                    } else {
                        if(result.Count>=200 || p[11].Length>1000) throw new InvalidDataException();
                        result.Add(new Fragment{Key=key,Text=p[11].Trim(),Box=box,Weak=weak});
                    }
                }
            }
            return result;
        }

        static readonly Regex Tail=new Regex(@"(?:^|\s|(?<=[\u3400-\u9fff]))(?<m>[-−]?\s*[$¥￥]?\s*[0-9]{1,10}[.,][0-9]{2})$",RegexOptions.CultureInvariant,TimeSpan.FromMilliseconds(150));
        static readonly Regex Detail=new Regex(@"(?:^|\s)(?<q>-?[0-9]{1,6}(?:[.,][0-9]{1,3})?)\s*[xX×@*]\s*[$¥￥]?\s*(?<p>-?[0-9]{1,10}[.,][0-9]{2})$");
        static string Clean(string v){return Regex.Replace(v,@"[\s$¥￥]","").Replace('−','-').Replace(',','.');}
        public static Ledger Parse(string tsv) {
            var book=new Ledger();
            var lines=Read(tsv);
            for(int i=0;i<lines.Count;i++) {
                var f=lines[i];
                var row=new Line{Box=f.Box,Unclear=f.Weak,Source=f.Text};
                string text=Regex.Replace(f.Text,@"(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])","");
                var m=Tail.Match(text);
                var label=(m.Success?text.Substring(0,m.Index):text).Trim().TrimEnd(':','：').Trim();
                if(m.Success) row.Amount=Clean(m.Groups["m"].Value);
                if(Regex.IsMatch(label,@"^(grand\s*total|total|amount due|合计|总计|实付|应付)$",RegexOptions.IgnoreCase)) {
                    book.Total=row.Amount;
                    continue;
                }
                if(!m.Success && Regex.IsMatch(text,@"^(grand\s*total|total|amount due|合计|总计|实付|应付)[\s:：]+[^\p{L}]*$",RegexOptions.IgnoreCase)) {
                    book.Total="";
                    continue;
                }
                var detail=Detail.Match(label);
                if(detail.Success) {
                    row.Price=Clean(detail.Groups["p"].Value);
                    row.Qty=Clean(detail.Groups["q"].Value);
                    label=label.Substring(0,detail.Index).Trim();
                }
                row.Name=label;
                // Wrap only bare text above a priced line. Ambiguous joins always need review.
                var prior=book.Rows.LastOrDefault();
                if(prior!=null && m.Success && prior.Amount=="" && prior.Price=="" &&
                    Regex.IsMatch(prior.Name,@"^[\p{L} '\-]+$") && prior.Name.Length<=100) {
                    row.Name=(prior.Name+" "+row.Name).Trim();
                    row.Source=prior.Source+" / "+row.Source;
                    row.Box.Union(prior.Box);
                    row.Unclear=true;
                    book.Rows.RemoveAt(book.Rows.Count-1);
                }
                if(!row.Valid) row.Unclear=true;
                book.Rows.Add(row);
            }
            return book;
        }

        static string Cell(string name) {
            if(Regex.IsMatch(name,@"^[\s\p{Cf}]*[=+\-@＝＋－＠]")) name="'"+name;
            return "\""+name.Replace("\"","\"\"")+"\"";
        }
        public void Write(string path,bool zh) {
            if(!Ready) throw new InvalidOperationException();
            if(!Engine.Local(path) || !String.Equals(Path.GetExtension(path),".csv",StringComparison.OrdinalIgnoreCase)) throw new IOException();
            var data=new StringBuilder(zh?"商品,数量,单价,小计\r\n":"Item,Quantity,Unit price,Amount\r\n");
            foreach(var row in Rows) data.AppendLine(String.Join(",",Cell(row.Name),row.Qty,row.Price,Money(Line.Number(row.Amount).Value)));
            byte[] bytes=Encoding.UTF8.GetBytes("\uFEFF"+data);
            using(var stream=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                stream.Write(bytes,0,bytes.Length);
        }
    }
}
