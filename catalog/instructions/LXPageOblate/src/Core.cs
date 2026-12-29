using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using Windows.Data.Pdf;
using Windows.Storage.Streams;

namespace PagePack {
    public static class Picks {
        public static int[] Parse(string input,int count) {
            var result=new SortedSet<int>();
            if(String.IsNullOrWhiteSpace(input) || input.Length>4096) throw new InvalidDataException("range");
            foreach(string part in input.Replace('，',',').Split(',')) {
                Match m=Regex.Match(part,@"^\s*([0-9]+)\s*(?:-\s*([0-9]+)\s*(?:/\s*([0-9]+)\s*)?)?$");
                int first,last,step=1;
                if(!m.Success || !int.TryParse(m.Groups[1].Value,out first) ||
                   !int.TryParse(m.Groups[m.Groups[2].Success?2:1].Value,out last) ||
                   (m.Groups[3].Success && (!int.TryParse(m.Groups[3].Value,out step) || step<1 || step>500)) ||
                   first<1 || last<first || last>count) throw new InvalidDataException("range");
                for(int i=first;i<=last;i+=step) if(!result.Add(i)) throw new InvalidDataException("range");
            }
            return result.ToArray();
        }
        public static string Format(IEnumerable<int> numbers) {
            int[] a=numbers.OrderBy(n=>n).ToArray();
            var parts=new List<string>();
            for(int i=0;i<a.Length;i++) {
                int start=a[i];
                while(i+1<a.Length && a[i+1]==a[i]+1) i++;
                parts.Add(start==a[i]?start.ToString():start+"-"+a[i]);
            }
            return string.Join(", ",parts);
        }
    }

    // The inbox compiler and Framework adapters reference different WinMD facades.
    // Bind just those adapters at runtime. PDF calls remain strongly typed.
    public sealed class Book : IDisposable {
        const int MaxBytes=120*1024*1024;
        IRandomAccessStream source;
        PdfDocument pdf;
        double[] ratios;
        int[] thumbBytes;
        public string Name {get;private set;}
        public int Count {get { return ratios.Length; }}
        static IRandomAccessStream Bridge(Stream stream) {
            return (IRandomAccessStream)typeof(WindowsRuntimeStreamExtensions)
                .GetMethod("AsRandomAccessStream",new[]{typeof(Stream)}).Invoke(null,new object[]{stream});
        }
        static Task Adapt(object op,bool load) {
            var method=typeof(WindowsRuntimeSystemExtensions).GetMethods().Single(m=>
                m.Name=="AsTask" && m.GetGenericArguments().Length==(load?1:0) && m.GetParameters().Length==1 &&
                m.GetParameters()[0].ParameterType.Name==(load?"IAsyncOperation`1":"IAsyncAction"));
            return (Task)(load?method.MakeGenericMethod(typeof(PdfDocument)):method).Invoke(null,new object[]{op});
        }
        static void Guard(byte[] bytes) {
            if(bytes.Length>MaxBytes) throw new InvalidDataException("large");
            if(bytes.Length<20 || Encoding.ASCII.GetString(bytes,0,5)!="%PDF-") throw new InvalidDataException("invalid");
            int tail=Math.Min(4096,bytes.Length);
            var end=Regex.Match(Encoding.ASCII.GetString(bytes,bytes.Length-tail,tail),@"startxref\s+([0-9]+)\s+%%EOF[\s\0]*\z");
            int off;
            if(!end.Success || !int.TryParse(end.Groups[1].Value,out off) || off<5 || off>=bytes.Length-8)
                throw new InvalidDataException("invalid");
            var header=Encoding.ASCII.GetString(bytes,off,Math.Min(96,bytes.Length-off));
            if(!Regex.IsMatch(header,@"^\s*(?:xref\b|\d+\s+\d+\s+obj\b)")) throw new InvalidDataException("invalid");
            // Also decline owner-restricted PDFs that might open with an empty user password.
            for(int i=0;i<=bytes.Length-8;i++) {
                if(bytes[i]!=47 || bytes[i+1]!=69) continue;
                if(Encoding.ASCII.GetString(bytes,i,8)=="/Encrypt" &&
                  (i+8==bytes.Length || bytes[i+8]<=32 || "<[/(".IndexOf((char)bytes[i+8])>=0))
                    throw new InvalidDataException("protected");
            }
        }
        public static Book Open(string path,CancellationToken token) {
            if(!String.Equals(Path.GetExtension(path),".pdf",StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("invalid");
            byte[] data;
            using(var file=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read)) {
                if(file.Length>MaxBytes) throw new InvalidDataException("large");
                data=new byte[(int)file.Length];
                for(int pos=0;pos<data.Length;) {
                    token.ThrowIfCancellationRequested();
                    int n=file.Read(data,pos,Math.Min(data.Length-pos,65536));
                    if(n==0) throw new InvalidDataException("invalid");
                    pos+=n;
                }
            }
            return Read(data,Path.GetFileName(path),token);
        }
        public static Book Read(byte[] data,string name,CancellationToken token) {
            token.ThrowIfCancellationRequested();
            Guard(data);
            var book=new Book { Name=Path.GetFileName(name) };
            try {
                book.source=Bridge(new MemoryStream(data,false));
                book.pdf=((Task<PdfDocument>)Adapt(PdfDocument.LoadFromStreamAsync(book.source),true)).GetAwaiter().GetResult();
                if(book.pdf.IsPasswordProtected) throw new InvalidDataException("protected");
                uint count=book.pdf.PageCount;
                if(count==0) throw new InvalidDataException("invalid");
                if(count>500) throw new InvalidDataException("large");
                book.ratios=new double[count];book.thumbBytes=new int[count];
                for(uint i=0;i<count;i++) {
                    token.ThrowIfCancellationRequested();
                    using(var page=book.pdf.GetPage(i)) {
                        var size=page.Size;
                        double w=size.Width,h=size.Height;
                        if(!(w>=8 && h>=8 && w<=8192 && h<=8192) || w/h>20 || h/w>20)
                            throw new InvalidDataException("large");
                        book.ratios[i]=w/h;
                    }
                }
                return book;
            } catch { book.Dispose();throw; }
        }
        public double Pixels(int page,int edge) {
            double r=ratios[page-1];
            return edge*(double)edge*Math.Min(r,1/r);
        }
        // Extrapolate from PNG thumbnails. Unknown pages use the mean of the current sample.
        public double EstimateMiB(int[] pages,int edge) {
            double fallback=thumbBytes.Where(b=>b>0).DefaultIfEmpty(60000).Average();
            double factor=edge/520d;
            return pages.Sum(n=>{
                double basis=thumbBytes[n-1]==0?fallback:thumbBytes[n-1];
                double density=basis/Pixels(n,520);
                return basis*Math.Pow(factor,density>0.6?1.9:1.28);
            })/1048576d;
        }
        public byte[] Render(int pageNumber,int edge,CancellationToken token) {
            token.ThrowIfCancellationRequested();
            if(edge<64 || edge>2600 || pageNumber<1 || pageNumber>Count) throw new InvalidDataException("large");
            using(var page=pdf.GetPage((uint)(pageNumber-1)))
            using(var output=new MemoryStream())
            using(var target=Bridge(output)) {
                var opt=new PdfPageRenderOptions();
                double ratio=ratios[pageNumber-1];
                int w=Math.Max(1,(int)Math.Round(edge*Math.Min(1,ratio)));
                int h=Math.Max(1,(int)Math.Round(edge*Math.Min(1,1/ratio)));
                // The PDF renderer interprets these values as device independent units.
                // PNG export is specified in pixels, even at non-integral display scales.
                double scale;
                using(var screen=System.Drawing.Graphics.FromHwnd(IntPtr.Zero)) scale=Math.Max(1.0,screen.DpiX/96.0);
                opt.DestinationWidth=(uint)Math.Ceiling(w/scale);
                opt.DestinationHeight=(uint)Math.Ceiling(h/scale);
                Adapt(page.RenderToStreamAsync(target,opt),false).GetAwaiter().GetResult();
                token.ThrowIfCancellationRequested();
                byte[] bytes=output.ToArray();
                if(bytes.Length<24 || bytes[0]!=137 || bytes[1]!=80) throw new InvalidDataException("invalid");
                using(var buffer=new MemoryStream(bytes,false))
                using(var image=new System.Drawing.Bitmap(buffer)) {
                    if(image.Width==w && image.Height==h) {
                        using(var encoded=new MemoryStream()) {
                            image.SetResolution(96,96);
                            image.Save(encoded,System.Drawing.Imaging.ImageFormat.Png);
                            bytes=encoded.ToArray();
                        }
                    } else {
                        using(var exact=new System.Drawing.Bitmap(w,h))
                        using(var graphics=System.Drawing.Graphics.FromImage(exact))
                        using(var encoded=new MemoryStream()) {
                            graphics.InterpolationMode=System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                            graphics.Clear(System.Drawing.Color.White);
                            graphics.DrawImage(image,0,0,w,h);
                            exact.SetResolution(96,96);
                            exact.Save(encoded,System.Drawing.Imaging.ImageFormat.Png);
                            bytes=encoded.ToArray();
                        }
                    }
                }
                token.ThrowIfCancellationRequested();
                if(edge==520) thumbBytes[pageNumber-1]=bytes.Length;
                return bytes;
            }
        }
        public void Dispose() {
            pdf=null;
            if(source!=null) { source.Dispose();source=null; }
        }
    }

    public static class Pack {
        public const int Limit=60;
        static string FileName(int n) { return "page-"+n.ToString("D3",CultureInfo.InvariantCulture)+".png"; }
        public static string Index(Book doc,int[] pages,int edge,string question,bool zh) {
            var md=new StringBuilder();
            md.AppendLine(zh?"# 页面索引":"# Page index").AppendLine();
            md.AppendLine(zh?"来源文件":"Source file").AppendLine().AppendLine("    "+doc.Name).AppendLine();
            md.AppendLine((zh?"PDF 总页数为 ":"Total PDF pages · ")+doc.Count+"  ");
            md.AppendLine((zh?"图像长边为 ":"Image long edge · ")+edge+" px").AppendLine();
            if(!string.IsNullOrWhiteSpace(question)) {
                md.AppendLine(zh?"## 问题":"## Question").AppendLine();
                // Indented code prevents links and markup in user text from becoming active.
                foreach(string line in question.Replace("\r\n","\n").Replace('\r','\n').Split('\n'))
                    md.AppendLine("    "+line);
                md.AppendLine();
            }
            md.AppendLine(zh?"## 原始页序":"## Source order").AppendLine();
            md.AppendLine(zh?"页码从 PDF 的第一页起算（含封面），可能与印刷页码不同。":"Page 1 is the first PDF page, including any cover. Printed labels may differ.").AppendLine();
            foreach(int n in pages) md.AppendLine("- ["+(zh?"第 "+n+" 页":"Page "+n)+"]("+FileName(n)+")");
            return md.ToString();
        }
        static void Add(ZipArchive archive,string name,byte[] bytes) {
            using(var dst=archive.CreateEntry(name,CompressionLevel.NoCompression).Open()) dst.Write(bytes,0,bytes.Length);
        }
        public static void Write(Book doc,string range,int edge,string question,bool zh,string path,
                                 CancellationToken token,Action<int> progress) {
            int[] pages=Picks.Parse(range,doc.Count);
            if(pages.Length>Limit) throw new InvalidDataException("limit");
            if(edge!=1200 && edge!=1800 && edge!=2600) throw new InvalidDataException("large");
            path=Path.GetFullPath(path);
            if(!Path.GetExtension(path).Equals(".zip",StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("destination");
            if(File.Exists(path) || Directory.Exists(path)) throw new InvalidDataException("exists");
            string temp=Path.Combine(Path.GetDirectoryName(path),".lx-"+Guid.NewGuid().ToString("N")+".part");
            bool owned=false;
            try {
                token.ThrowIfCancellationRequested();
                using(var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                    owned=true;
                    using(var zip=new ZipArchive(output,ZipArchiveMode.Create,true)) {
                        int done=0;
                        foreach(int n in pages) {
                            Add(zip,FileName(n),doc.Render(n,edge,token));
                            if(output.Position>300L*1024*1024) throw new InvalidDataException("limit");
                            if(progress!=null) progress(++done);
                        }
                        Add(zip,"index.md",Encoding.UTF8.GetBytes(Index(doc,pages,edge,question,zh)));
                    }
                    output.Flush(true);
                }
                token.ThrowIfCancellationRequested();
                File.Move(temp,path);
                owned=false;
            } finally { if(owned) File.Delete(temp); }
        }
    }
}
