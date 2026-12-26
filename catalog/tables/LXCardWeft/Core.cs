using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Media.Imaging;

namespace LXCardWeft
{
    public sealed class Field
    {
        public string Id, From, To, Value, Header, Code = "", EncodingName = "";
        public int Line;
        public bool Added { get { return Line == 0 && Code == ""; } }
        public bool Changed { get { return !String.Equals(From, To, StringComparison.Ordinal); } }
    }

    public sealed class Contact
    {
        public readonly List<Field> Fields = new List<Field>();
        public string Version = "", Name = "";
        public int Start;
        public bool Ready { get { return Fields.All(f=>f.Code==""); } }
        public int Before { get { return Fields.Count(f=>f.Line>0 && f.Id!="VERSION" && f.Id!="VCARD"); } }
        public int After { get { return Fields.Count(f=>f.To!=null); } }
        public int Phones { get { return Fields.Count(f=>f.Id=="TEL"); } }
        public void Fail(int at, string id, string code, string raw)
        {
            Fields.Add(new Field{Id=id, Code=code, From=raw, Line=at});
        }
    }

    public sealed class Book
    {
        const int Limit = 16*1024*1024;
        static readonly Encoding Octets = Encoding.GetEncoding(28591);
        static readonly Encoding Utf8 = new UTF8Encoding(false,true);
        static readonly Regex Token = new Regex(@"\A[A-Za-z0-9-]+\z");
        static readonly Regex Phone = new Regex(@"\A\+?[0-9 ()*/#.-]+(?:[xX][0-9]+)?\z");
        public readonly List<Contact> Contacts = new List<Contact>();
        public string Text { get; private set; }
        public bool Ready { get { return Contacts.Count>0 && Contacts.All(c=>c.Ready); } }
        public int SourceCount { get { return Contacts.Sum(c=>c.Before); } }
        public int TargetCount { get { return Contacts.Sum(c=>c.After); } }

        static void CheckPath(string path)
        {
            if (String.IsNullOrWhiteSpace(path) || !Regex.IsMatch(path,@"\A[A-Za-z]:[\\/]") ||
                path.IndexOf(':',2)>=0 || !Path.GetExtension(path).Equals(".vcf",StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException();
            var full=Path.GetFullPath(path);
            var drive=new DriveInfo(Path.GetPathRoot(full));
            if (drive.DriveType!=DriveType.Fixed && drive.DriveType!=DriveType.Removable)
                throw new InvalidDataException();
            var parents=new Stack<string>();
            for(string p=full;p!=null;p=Path.GetDirectoryName(p)) parents.Push(p);
            foreach(var p in parents)
                if ((Directory.Exists(p) || File.Exists(p)) && (File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)
                    throw new InvalidDataException();
        }
        public static Book Read(string path,string fallback)
        {
            CheckPath(path);
            byte[] bytes;
            using (var s=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read))
            {
                if(s.Length>Limit) throw new InvalidDataException();
                bytes=new byte[s.Length];
                for(int n=0;n<bytes.Length;){
                    int count=s.Read(bytes,n,bytes.Length-n);
                    if(count==0) throw new EndOfStreamException();
                    n+=count;
                }
            }
            var b=Parse(bytes,fallback);
            if(b.Ready){
                byte[] proposed=Utf8.GetBytes(b.Text);
                if(proposed.Length>Limit) b.Contacts[0].Fail(0,"VCARD","limit","");
                else {
                    var check=Parse(proposed,"UTF-8");
                    if(!check.Ready || check.Text!=b.Text || check.SourceCount!=b.TargetCount ||
                        check.Contacts.Count!=b.Contacts.Count)
                        b.Contacts[0].Fail(0,"VCARD","roundtrip","");
                }
                if(!b.Ready) b.Text=null;
            }
            return b;
        }

        public void Save(string path)
        {
            if(!Ready || String.IsNullOrEmpty(Text)) throw new InvalidOperationException();
            CheckPath(path);
            string temp=Path.Combine(Path.GetDirectoryName(path),Guid.NewGuid().ToString("N")+".tmp");
            bool created=false;
            try {
                using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    created=true;
                    byte[] bytes=Utf8.GetBytes(Text);
                    file.Write(bytes,0,bytes.Length);
                    file.Flush(true);
                }
                File.Move(temp,path);
                created=false;
            } finally { if(created) File.Delete(temp); }
        }

        // Carry individual bytes through both kinds of folding. Decode only after
        // reading the property parameters, even if a fold split a multi-byte glyph.
        static Book Parse(byte[] bytes,string fallback)
        {
            var book=new Book();
            int bom=bytes.Length>=3 && bytes[0]==239 && bytes[1]==187 && bytes[2]==191 ? 3 : 0;
            string text=Octets.GetString(bytes,bom,bytes.Length-bom).Replace("\r\n","\n").Replace('\r','\n');
            if(text.Count(ch=>ch=='\n')>350000) throw new InvalidDataException();
            var lines=text.Split('\n');
            Contact card=null;
            int fields=0;
            for(int i=0;i<lines.Length;i++){
                string line=lines[i];
                int at=i+1;
                if(line.Length==0) continue;
                if(card!=null && (line[0]==' ' || line[0]=='\t') && LooksLikeField(line.TrimStart())) line=line.TrimStart();
                if(++fields>60000 || book.Contacts.Count>5000) throw new InvalidDataException();
                if(line.Equals("BEGIN:VCARD",StringComparison.OrdinalIgnoreCase)){
                    if(card!=null) card.Fail(at,"VCARD","structure",line);
                    card=new Contact{Start=at};
                    book.Contacts.Add(card);
                    continue;
                }
                if(card==null){
                    var outside=new Contact{Start=at};
                    outside.Fail(at,"VCARD","structure",Clip(line));
                    book.Contacts.Add(outside);
                    continue;
                }
                if(line.Equals("END:VCARD",StringComparison.OrdinalIgnoreCase)){
                    Finish(card);
                    card=null;
                    continue;
                }
                if(card.Fields.Count>=512) throw new InvalidDataException();
                var joined=new StringBuilder(line);
                bool broken=false;
                string mode=Mode(line);
                while(i+1<lines.Length){
                    var next=lines[i+1];
                    bool indent=next.Length>0 && (next[0]==' ' || next[0]=='\t');
                    bool soft=mode=="QP" && joined.Length>0 && joined[joined.Length-1]=='=';
                    if(soft) {
                        if(next.Length==0 || LooksLikeField(next.TrimStart(' ','\t'))){broken=true;break;}
                        joined.Length--;
                    } else if(!indent && !(mode=="B" && next.Length>0 && next.IndexOf(':')<0 && Regex.IsMatch(next,@"\A[A-Za-z0-9+/=]+\z"))) break;
                    joined.Append(next,indent?1:0,next.Length-(indent?1:0));
                    i++;
                    if(mode=="" && joined.Length<4096) mode=Mode(joined.ToString());
                }
                line=joined.ToString();
                if(line.StartsWith("VERSION:",StringComparison.OrdinalIgnoreCase)){
                    if(card.Version!="" || (line.Substring(8)!="2.1" && line.Substring(8)!="3.0"))
                        card.Fail(at,"VERSION","version",Clip(line));
                    card.Version=line.Substring(8);
                    continue;
                }
                var f=ConvertField(line,at,fallback,broken);
                card.Fields.Add(f);
            }
            if(card!=null) card.Fail(card.Start,"VCARD","structure","BEGIN:VCARD");
            if(book.Contacts.Count==0){
                card=new Contact();
                card.Fail(0,"VCARD","structure","");
                book.Contacts.Add(card);
            }
            if(book.Ready){
                var result=new StringBuilder();
                foreach(var c in book.Contacts){
                    result.Append("BEGIN:VCARD\r\nVERSION:3.0\r\n");
                    foreach(var field in c.Fields) Fold(result,field.To);
                    result.Append("END:VCARD\r\n");
                }
                book.Text=result.ToString();
            }
            return book;
        }
        static string Clip(string v) { return v.Length<=300 ? v : v.Substring(0,300)+"…"; }
        static bool LooksLikeField(string s)
        {
            int colon=s.IndexOf(':');
            if(colon<1) return false;
            string head=s.Substring(0,colon).Split(';')[0];
            return head.Split('.').All(x=>Token.IsMatch(x));
        }
        static string Mode(string line)
        {
            int colon=line.IndexOf(':');
            var header=line.Substring(0,Math.Min(4096,colon<0?line.Length:colon)).ToUpperInvariant();
            var parts=header.Replace("\"","").Split(';');
            if(parts.Contains("ENCODING=QUOTED-PRINTABLE") || parts.Contains("QUOTED-PRINTABLE")) return "QP";
            if(parts.Contains("ENCODING=BASE64") || parts.Contains("ENCODING=B") || parts.Contains("BASE64")) return "B";
            return "";
        }

        static void Fold(StringBuilder output,string s)
        {
            int width=0;
            for(int i=0;i<s.Length;i++){
                char ch=s[i];
                int n=ch<128 ? 1 : ch<2048 ? 2 : Char.IsHighSurrogate(ch)?4:3;
                if(width+n>75){output.Append("\r\n "); width=1;}
                output.Append(ch);
                if(n==4) output.Append(s[++i]);
                width+=n;
            }
            output.Append("\r\n");
        }
        static void Finish(Contact c)
        {
            if(c.Version=="") c.Fail(c.Start,"VERSION","version","");
            var fn=c.Fields.FirstOrDefault(f=>f.Id=="FN");
            var n=c.Fields.FirstOrDefault(f=>f.Id=="N");
            foreach(var f in c.Fields.Where(f=>(f.Id=="FN" && f!=fn) || (f.Id=="N" && f!=n))){
                f.Code="duplicate"; f.To=null;
            }
            if(fn==null && n==null){ c.Fail(0,"FN","name",""); return; }
            if(fn==null && n.Code==""){
                var names=Parts(n.Value,';').Select(Unescape).ToArray();
                string display=Regex.IsMatch(n.Value,@"[\u3400-\u9fff]") ?
                    String.Concat(names) : String.Join(" ",new[]{names[3],names[1],names[2],names[0],names[4]}.Where(s=>s.Length>0));
                fn=new Field{Id="FN",From="",Value=Escape(display),To="FN:"+Escape(display)};
                c.Fields.Insert(c.Fields.IndexOf(n)+1,fn);
            }
            if(n==null && fn.Code==""){
                n=new Field{Id="N",From="",Value=fn.Value+";;;;",To="N:"+fn.Value+";;;;"};
                c.Fields.Insert(c.Fields.IndexOf(fn),n);
            }
            if(fn!=null && fn.Code=="") c.Name=Unescape(fn.Value);
        }

        static byte[] Qp(byte[] raw)
        {
            int pos=0;
            for(int i=0;i<raw.Length;i++){
                if(raw[i]!=61) raw[pos++]=raw[i];
                else {
                    if(i+2>=raw.Length || !Uri.IsHexDigit((char)raw[i+1]) || !Uri.IsHexDigit((char)raw[i+2]))
                        throw new FormatException("qp");
                    raw[pos++]=(byte)(Uri.FromHex((char)raw[i+1])*16+Uri.FromHex((char)raw[i+2]));
                    i+=2;
                }
            }
            Array.Resize(ref raw,pos);
            return raw;
        }
        static Encoding Chars(string name)
        {
            int page;
            switch(name.ToUpperInvariant().Replace("-","").Replace("_","")){
                case "UTF8": return Utf8;
                case "GBK": case "GB2312": case "CP936": case "WINDOWS936": page=936; break;
                case "GB18030": page=54936; break;
                case "BIG5": case "CP950": page=950; break;
                case "ASCII": case "USASCII": page=20127; break;
                case "ISO88591": page=28591; break;
                case "WINDOWS1252": page=1252; break;
                default: throw new FormatException("charset");
            }
            return Encoding.GetEncoding(page,EncoderFallback.ExceptionFallback,DecoderFallback.ExceptionFallback);
        }
        static List<string> Parts(string s,char delimiter)
        {
            var list=new List<string>();
            int start=0;
            for(int i=0;i<s.Length;i++){
                if(s[i]=='\\'){i++;continue;}
                if(s[i]==delimiter){list.Add(s.Substring(start,i-start));start=i+1;}
            }
            list.Add(s.Substring(start));
            return list;
        }
        static string Unescape(string value)
        {
            var sb=new StringBuilder();
            for(int i=0;i<value.Length;i++){
                char ch=value[i];
                if(ch=='\\' && i+1<value.Length){
                    char esc=value[i+1];
                    if(esc=='n'||esc=='N'){sb.Append('\n');i++;continue;}
                    if(esc=='\\'||esc==','||esc==';'){sb.Append(esc);i++;continue;}
                }
                sb.Append(ch);
            }
            return sb.ToString();
        }
        static string Escape(string value)
        {
            return value.Replace("\\","\\\\").Replace("\r\n","\n").Replace('\r','\n').Replace("\n","\\n").Replace(",","\\,").Replace(";","\\;");
        }
        static string Canonical(string id,string text)
        {
            if(id=="URL" || id=="SOURCE" || id=="UID" || id=="GEO" || id=="REV" || id=="BDAY" || id=="TZ"){
                if(text.Contains("\n") || text.Contains("\r")) throw new FormatException("syntax");
                return text;
            }
            bool structured=id=="N" || id=="ORG" || id=="ADR";
            bool multi=id=="N" || id=="ADR" || id=="NICKNAME" || id=="CATEGORIES";
            var sections=structured ? Parts(text,';') : new List<string>{text};
            if(id=="N" || id=="ADR"){
                int size=id=="N"?5:7;
                if(sections.Count>size) throw new FormatException("syntax");
                while(sections.Count<size) sections.Add("");
            }
            return String.Join(";",sections.Select(part=>multi ?
                String.Join(",",Parts(part,',').Select(x=>Escape(Unescape(x)))) : Escape(Unescape(part))));
        }
        static Field ConvertField(string line,int at,string fallback,bool broken)
        {
            var f=new Field{Line=at,Id="?",From=Clip(line)};
            try {
                int colon=line.IndexOf(':');
                if(colon<1 || colon>2048) throw new FormatException("syntax");
                var args=line.Substring(0,colon).Split(';');
                var parts=args[0].Split('.');
                if(parts.Length>2 || !parts.All(t=>t.Length<=64 && Token.IsMatch(t))) throw new FormatException("syntax");
                string id=f.Id=parts.Last().ToUpperInvariant();
                if(id=="BEGIN" || id=="END" || id=="VERSION" || id=="VCARD" || id=="AGENT" || id=="LOGO" || id=="SOUND" || id=="KEY")
                    throw new FormatException("unsupported");
                if(broken) throw new FormatException("qp");
                string prefix=(parts.Length==2?parts[0]+".":"")+id;
                string charset=null, transfer=null;
                var types=new List<string>();
                var other=new List<string>();
                foreach(string arg in args.Skip(1)){
                    int equals=arg.IndexOf('=');
                    string key=equals<0?"TYPE":arg.Substring(0,equals).ToUpperInvariant();
                    string val=arg.Substring(equals+1);
                    if(val.Length>=2 && val[0]=='"' && val.EndsWith("\"")) val=val.Substring(1,val.Length-2);
                    if(!Token.IsMatch(key) || !val.Split(',').All(s=>Token.IsMatch(s))) throw new FormatException("syntax");
                    string upper=val.ToUpperInvariant();
                    if(equals<0 && (upper=="BASE64" || upper=="QUOTED-PRINTABLE")) key="ENCODING";
                    switch(key){
                        case "TYPE": types.AddRange(val.Split(',')); break;
                        case "CHARSET":
                            if(charset!=null) throw new FormatException("charset");
                            charset=val; break;
                        case "ENCODING":
                            if(transfer!=null) throw new FormatException("encoding");
                            transfer=upper; break;
                        default:
                            if(key=="VALUE" && (id=="PHOTO" || upper=="URL" || upper=="URI") && upper!="BINARY" && id!="URL")
                                throw new FormatException("external");
                            if(key=="VALUE" && id=="PHOTO" && upper=="BINARY") break;
                            other.Add(arg); break;
                    }
                }
                string raw=line.Substring(colon+1);
                if(id=="PHOTO"){
                    if(charset!=null || (transfer!="B" && transfer!="BASE64")) throw new FormatException("external");
                    string kind=Photo.Check(raw);
                    if(types.Count>1 || types.Any(t=>t.ToUpperInvariant()!=kind && !(kind=="JPEG" && t.ToUpperInvariant()=="JPG")))
                        throw new FormatException("picture");
                    string data=String.Concat(raw.Where(c=>!Char.IsWhiteSpace(c)));
                    f.Value=kind+" · "+(data.Length*3/4-(data.EndsWith("==")?2:data.EndsWith("=")?1:0))+" B";
                    f.Header=prefix+";ENCODING=b;TYPE="+kind+String.Concat(other.Select(s=>";"+s));
                    f.To=f.Header+":"+data;
                    f.From=line.Substring(0,colon+1)+f.Value;
                    return f;
                }
                if(raw.Length>65536) throw new FormatException("limit");
                var octets=Octets.GetBytes(raw);
                if(transfer=="7BIT" && octets.Any(o=>o>127)) throw new FormatException("encoding");
                if(transfer=="QUOTED-PRINTABLE") octets=Qp(octets);
                else if(transfer!=null && transfer!="8BIT" && transfer!="7BIT") throw new FormatException("encoding");
                f.EncodingName=charset??fallback;
                string text=Chars(f.EncodingName).GetString(octets);
                if(text.Contains("�") || text.Any(ch=>Char.IsControl(ch) && ch!='\t' && ch!='\n' && ch!='\r')) throw new FormatException("decode");
                if(text.IndexOf("<!ENTITY",StringComparison.OrdinalIgnoreCase)>=0 || text.IndexOf("<!DOCTYPE",StringComparison.OrdinalIgnoreCase)>=0)
                    throw new FormatException("external");
                f.From=line.Substring(0,colon+1)+(transfer=="QUOTED-PRINTABLE"?raw:text);
                if((id=="FN" || id=="N") && (text.Length>1024 || String.IsNullOrWhiteSpace(text.Replace(";","").Replace(",","")) || Unescape(text).IndexOfAny(new[]{'\r','\n'})>=0))
                    throw new FormatException("name");
                if(id=="TEL" && (!Phone.IsMatch(text) || text.Count(c=>c>='0' && c<='9')<3))
                    throw new FormatException("phone");
                f.Header=prefix+(types.Count>0?";TYPE="+String.Join(",",types):"")+String.Concat(other.Select(s=>";"+s));
                f.Value=Canonical(id,text);
                f.To=f.Header+":"+f.Value;
            } catch(DecoderFallbackException){f.Code="decode";}
            catch(FormatException e){f.Code=e.Message;}
            return f;
        }
    }

    internal static class Photo
    {
        static uint Number(byte[] b,int i)
        {
            return ((uint)b[i]<<24)|((uint)b[i+1]<<16)|((uint)b[i+2]<<8)|b[i+3];
        }
        static void Size(long w,long h)
        {
            if(w<=0 || h<=0 || w>4096 || h>4096 || w*h>8000000) throw new InvalidDataException();
        }
        static void Png(byte[] b)
        {
            if(Number(b,4)!=0x0d0a1a0a || Number(b,8)!=13 || Number(b,12)!=0x49484452) throw new InvalidDataException();
            Size(Number(b,16),Number(b,20));
            int i=8;
            bool pixels=false;
            while(i<=b.Length-12){
                uint n=Number(b,i);
                if(n>b.Length-i-12) throw new InvalidDataException();
                uint tag=Number(b,i+4);
                uint crc=0xffffffff;
                for(int j=i+4;j<i+8+n;j++){
                    crc^=b[j];
                    for(int k=0;k<8;k++) crc=(crc>>1)^((crc&1)==0?0:0xedb88320u);
                }
                if(~crc!=Number(b,i+8+(int)n)) throw new InvalidDataException();
                i+=12+(int)n;
                if(tag==0x49444154) pixels=true;
                if(tag==0x49454e44 && n==0 && i==b.Length && pixels) return;
            }
            throw new InvalidDataException();
        }
        static void Jpeg(byte[] b)
        {
            if(b[0]!=255 || b[1]!=216 || b[b.Length-2]!=255 || b[b.Length-1]!=217) throw new InvalidDataException();
            bool size=false;
            for(int p=2;p<b.Length-3;){
                if(b[p++]!=255) throw new InvalidDataException();
                while(b[p]==255) p++;
                int tag=b[p++];
                int n=b[p]*256+b[p+1];
                if(n<2 || p+n>b.Length-2) throw new InvalidDataException();
                if(tag>=192 && tag<=194){
                    if(n<8) throw new InvalidDataException();
                    Size(b[p+5]*256+b[p+6],b[p+3]*256+b[p+4]); size=true;
                }
                if(tag==218 && size && p+n<b.Length-2) return;
                p+=n;
            }
            throw new InvalidDataException();
        }
        public static string Check(string data)
        {
            try {
                if(data.Length>4*1024*1024) throw new InvalidDataException();
                var b=Convert.FromBase64String(data);
                if(b.Length<32) throw new InvalidDataException();
                bool png=Number(b,0)==0x89504e47;
                if(png) Png(b); else Jpeg(b);
                using(var stream=new MemoryStream(b,false)){
                    var decoder=BitmapDecoder.Create(stream,BitmapCreateOptions.IgnoreColorProfile,BitmapCacheOption.OnLoad);
                    var frame=decoder.Frames[0];
                    Size(frame.PixelWidth,frame.PixelHeight);
                    int stride=(frame.Format.BitsPerPixel*frame.PixelWidth+7)/8;
                    frame.CopyPixels(new byte[stride*frame.PixelHeight],stride,0);
                }
                return png?"PNG":"JPEG";
            } catch(Exception){throw new FormatException("picture");}
        }
    }
}
