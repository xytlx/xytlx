using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Windows.Data.Pdf;
using Windows.Foundation;
using System.Threading;
using Windows.Storage.Streams;

namespace Proof
{
    public sealed class ProofError : Exception
    {
        public ProofError(string key) : base(key) {}
    }

    public sealed class Imprint
    {
        public BitmapSource Thumb;
        public double Width, Height;
        public byte[] Digest;
        public byte[] Grid;
    }

    public sealed class Book
    {
        public readonly List<Imprint> Pages = new List<Imprint>();
        const int MaxBytes = 32 * 1024 * 1024;
        const int Edge = 1280;
        readonly byte[] data;
        Book(byte[] bytes) { data = bytes; }

        public static Book Read(string file, Action<int,int> progress = null)
        {
            try {
                string full = Path.GetFullPath(file);
                if (!full.EndsWith(".pdf",StringComparison.OrdinalIgnoreCase) ||
                    full.StartsWith(@"\\") || full.IndexOf(':',2) >= 0 ||
                    new DriveInfo(Path.GetPathRoot(full)).DriveType == DriveType.Network)
                    throw new ProofError("local");
                using (var f = new FileStream(full, FileMode.Open, FileAccess.Read, FileShare.Read)) {
                    if (f.Length > MaxBytes) throw new ProofError("large");
                    var bytes = new BinaryReader(f).ReadBytes((int)f.Length);
                    return Open(bytes,progress);
                }
            } catch (ProofError) { throw; }
              catch (Exception) { throw new ProofError("read"); }
        }

        // Reject visible active-content names including #xx escapes. Never interpret actions.
        // This conservative preflight is not a PDF sanitizer or a complete object parser.
        static void Preflight(byte[] bytes)
        {
            if (bytes.Length > MaxBytes) throw new ProofError("large");
            if (bytes.Length < 12 || Encoding.ASCII.GetString(bytes,0,5) != "%PDF-" ||
                !Encoding.ASCII.GetString(bytes, Math.Max(0,bytes.Length-1024),Math.Min(1024,bytes.Length)).Contains("%%EOF"))
                throw new ProofError("bad");
            var blocked = new HashSet<string>(new [] {"JavaScript","JS","Launch","URI","GoToR","GoToE","SubmitForm","ImportData","RichMedia","EmbeddedFile","XFA","Sound","Movie","Rendition","AA"});
            for (int i=0;i<bytes.Length;i++) {
                if (bytes[i] != 47) continue;
                int j=i+1;
                while (j<bytes.Length && j-i<=48 && (bytes[j]==35 || bytes[j]>=65 && bytes[j]<=90 ||
                    bytes[j]>=97 && bytes[j]<=122 || bytes[j]>=48 && bytes[j]<=57)) j++;
                if (j-i < 3 || j>=bytes.Length || bytes[j]>32 && "()<>[]{}/%".IndexOf((char)bytes[j])<0) continue;
                string key = Encoding.ASCII.GetString(bytes,i+1,j-i-1);
                if (key.Contains("#")) key = Regex.Replace(key, "#([a-fA-F0-9]{2})", m => ((char)Convert.ToInt32(m.Groups[1].Value,16)).ToString());
                if (key == "Encrypt") throw new ProofError("locked");
                if (blocked.Contains(key)) throw new ProofError("active");
            }
        }

        // The inbox metadata is split across WinMD files. Use WinRT directly on a worker.
        static void Wait(IAsyncInfo job)
        {
            var timer = System.Diagnostics.Stopwatch.StartNew();
            while (job.Status == AsyncStatus.Started) {
                if (timer.Elapsed.TotalSeconds > 45) { job.Cancel(); throw new ProofError("render"); }
                Thread.Sleep(3);
            }
        }

        static InMemoryRandomAccessStream Source(byte[] bytes)
        {
            Budget();
            var source = new InMemoryRandomAccessStream();
            try {
                using (var writer = new DataWriter(source)) {
                    writer.WriteBytes(bytes);
                    var write = writer.StoreAsync();
                    Wait(write);
                    write.GetResults();
                    writer.DetachStream();
                }
                source.Seek(0);
                return source;
            } catch { source.Dispose(); throw; }
        }

        // Keep only one page pair at proof resolution. Stop between native operations
        // if the process is already using too much private memory.
        static void Budget()
        {
            const long limit = 640L * 1024 * 1024;
            using (var process = System.Diagnostics.Process.GetCurrentProcess()) {
                if (process.PrivateMemorySize64 < limit) return;
                GC.Collect();
                GC.WaitForPendingFinalizers();
                process.Refresh();
                if (process.PrivateMemorySize64 >= limit) throw new ProofError("budget");
            }
        }

        static PdfDocument Load(IRandomAccessStream source)
        {
            try {
                var request = PdfDocument.LoadFromStreamAsync(source);
                Wait(request);
                var pdf = request.GetResults();
                if (pdf.IsPasswordProtected) throw new ProofError("locked");
                if (pdf.PageCount == 0) throw new ProofError("bad");
                if (pdf.PageCount > 80) throw new ProofError("many");
                return pdf;
            } catch (ProofError) { throw; }
              catch (Exception e) {
                if (e.HResult == unchecked((int)0x8007052B)) throw new ProofError("locked");
                if (e.HResult == unchecked((int)0x80040154)) throw new ProofError("engine");
                throw new ProofError("bad");
            }
        }

        static BitmapSource Render(PdfPage page)
        {
            Budget();
            double w = page.Size.Width, h = page.Size.Height;
            if (!(w>=16 && h>=16 && w<=4096 && h<=4096 && Math.Max(w,h)<=20*Math.Min(w,h)))
                throw new ProofError("size");
            double scale = Edge / Math.Max(w,h);
            var options = new PdfPageRenderOptions {
                DestinationWidth=(uint)Math.Round(w*scale), DestinationHeight=(uint)Math.Round(h*scale),
                BackgroundColor=Windows.UI.Colors.White
            };
            using (var stream = new InMemoryRandomAccessStream()) {
                var render = page.RenderToStreamAsync(stream,options);
                Wait(render);
                render.GetResults();
                if (stream.Size > 12000000) throw new ProofError("size");
                stream.Seek(0);
                var buf = new byte[(int)stream.Size];
                using (var reader = new DataReader(stream)) {
                    var read = reader.LoadAsync((uint)buf.Length);
                    Wait(read);
                    read.GetResults();
                    reader.ReadBytes(buf);
                    reader.DetachStream();
                }
                using (var input = new MemoryStream(buf,false)) {
                    var img = BitmapDecoder.Create(input,BitmapCreateOptions.None,BitmapCacheOption.OnLoad).Frames[0];
                    var pixels = new FormatConvertedBitmap(img,PixelFormats.Bgra32,null,0);
                    pixels.Freeze();
                    return pixels;
                }
            }
        }

        internal static byte[] Pixels(BitmapSource img)
        {
            byte[] bytes = new byte[4*img.PixelWidth*img.PixelHeight];
            img.CopyPixels(bytes,4*img.PixelWidth,0);
            return bytes;
        }

        static Imprint Index(PdfPage page)
        {
            var img = Render(page);
            var thumb = new TransformedBitmap(img,new ScaleTransform(0.125,0.125));
            thumb.Freeze();
            var grid = new TransformedBitmap(thumb,new ScaleTransform(20.0/thumb.PixelWidth,24.0/thumb.PixelHeight));
            grid.Freeze();
            byte[] hash;
            using (var sha = SHA256.Create()) hash = sha.ComputeHash(Pixels(img));
            // Detach the tiny preview so the decoder cannot retain an entire proof.
            var copy = BitmapSource.Create(thumb.PixelWidth,thumb.PixelHeight,96,96,PixelFormats.Bgra32,null,Pixels(thumb),4*thumb.PixelWidth);
            copy.Freeze();
            return new Imprint { Width=page.Size.Width,Height=page.Size.Height,Thumb=copy,Grid=Pixels(grid),Digest=hash };
        }

        public static Book Open(byte[] bytes, Action<int,int> progress = null)
        {
            Preflight(bytes);
            var result = new Book(bytes);
            try {
                using (var source = Source(bytes)) {
                    var pdf = Load(source);
                    for (uint i = 0; i < pdf.PageCount; i++) {
                        if (progress != null) progress((int)i+1,(int)pdf.PageCount);
                        using (var page = pdf.GetPage(i)) result.Pages.Add(Index(page));
                    }
                }
            } catch (ProofError) { throw; }
              catch (TypeLoadException) { throw new ProofError("engine"); }
              catch (Exception) { throw new ProofError("render"); }
            return result;
        }

        public BitmapSource Page(int i)
        {
            using (var source = Source(data)) {
                var pdf = Load(source);
                using (var page = pdf.GetPage((uint)i)) return Render(page);
            }
        }
    }

    public class Pair
    {
        public int A, B;
        public string State;
    }

    public class ProofImage
    {
        public BitmapSource Original, Revision, Image;
        public int Delta;
    }

    public static class Compare
    {
        static bool Equal(Imprint a, Imprint b)
        {
            return a.Width==b.Width && a.Height==b.Height && a.Digest.SequenceEqual(b.Digest);
        }

        static double Distance(Imprint a, Imprint b)
        {
            if (Equal(a,b)) return 0;
            if (a.Grid.Length != b.Grid.Length) return 1.4;
            long diff = 0;
            for (int k=0;k<a.Grid.Length;k++) diff += Math.Abs(a.Grid[k]-b.Grid[k]);
            double aspect = Math.Abs(Math.Log((a.Width*b.Height)/(a.Height*b.Width)));
            return .36 + Math.Min(1.34, 6.0*diff/(a.Grid.Length*255.0) + aspect);
        }

        static Pair Line(Book a, Book b, int i, int j)
        {
            return new Pair { A=i, B=j, State=i<0 ? "added" : j<0 ? "removed" :
                Equal(a.Pages[i],b.Pages[j]) ? "same" : "changed" };
        }

        // Minimum-cost monotone path. A manual pair splits it into two independent segments.
        static List<Pair> Segment(Book a, Book b, int x, int y, int endA, int endB)
        {
            int n=endA-x, m=endB-y;
            double[,] cost = new double[n+1,m+1];
            int[,] step = new int[n+1,m+1];
            for (int i=1;i<=n;i++) { cost[i,0]=i; step[i,0]=1; }
            for (int j=1;j<=m;j++) { cost[0,j]=j; step[0,j]=2; }
            for (int i=1;i<=n;i++) for (int j=1;j<=m;j++) {
                double pair = cost[i-1,j-1]+Distance(a.Pages[x+i-1],b.Pages[y+j-1]);
                double del = cost[i-1,j]+1, add = cost[i,j-1]+1;
                cost[i,j] = Math.Min(pair,Math.Min(del,add));
                step[i,j] = cost[i,j]==pair ? 0 : del<add ? 1 : 2;
            }
            var lines = new List<Pair>();
            while (n>0 || m>0) {
                int s = step[n,m];
                lines.Add(Line(a,b,s==2 ? -1 : x + --n,s==1 ? -1 : y + --m));
            }
            lines.Reverse();
            return lines;
        }

        public static List<Pair> Match(Book a, Book b, int pinA, int pinB)
        {
            if (pinA<0 || pinB<0) return Segment(a,b,0,0,a.Pages.Count,b.Pages.Count);
            var list = Segment(a,b,0,0,pinA,pinB);
            list.Add(Line(a,b,pinA,pinB));
            list.AddRange(Segment(a,b,pinA+1,pinB+1,a.Pages.Count,b.Pages.Count));
            return list;
        }

        public static ProofImage Draw(Book a, Book b, Pair pair)
        {
            var p = new ProofImage();
            if (pair.A>=0) p.Original = a.Page(pair.A);
            if (pair.B>=0) p.Revision = b.Page(pair.B);
            p.Image = p.Revision ?? p.Original;
            if (pair.State!="changed") return p;
            var left = p.Original;
            var right = p.Revision;
            int w=Math.Max(left.PixelWidth,right.PixelWidth), h=Math.Max(left.PixelHeight,right.PixelHeight);
            byte[] u=Book.Pixels(left), v=Book.Pixels(right), mask=new byte[w*h*4];
            bool size = a.Pages[pair.A].Width!=b.Pages[pair.B].Width || a.Pages[pair.A].Height!=b.Pages[pair.B].Height;
            int minX=w, minY=h, maxX=-1, maxY=-1;
            for (int y=0; y<h; y++) for (int x=0; x<w; x++) {
                int k=(y*w+x)*4, i=(y*left.PixelWidth+x)*4, j=(y*right.PixelWidth+x)*4;
                bool inA=x<left.PixelWidth && y<left.PixelHeight, inB=x<right.PixelWidth && y<right.PixelHeight;
                mask[k+3]=255;
                if (!inA || !inB || (size && (x<5 || x>=w-5 || y<5 || y>=h-5))) {
                    mask[k]=90; mask[k+1]=119; mask[k+2]=255;
                    p.Delta++;
                } else if (u[i]!=v[j] || u[i+1]!=v[j+1] || u[i+2]!=v[j+2]) {
                    bool old = u[i]+u[i+1]+u[i+2] < v[j]+v[j+1]+v[j+2];
                    mask[k]=(byte)(old ? 126 : 211);
                    mask[k+1]=(byte)(old ? 47 : 180);
                    mask[k+2]=(byte)(old ? 247 : 0);
                    p.Delta++;
                    minX=Math.Min(minX,x); maxX=Math.Max(maxX,x);
                    minY=Math.Min(minY,y); maxY=Math.Max(maxY,y);
                } else for (int c=0;c<3;c++) mask[k+c]=v[j+c];
            }
            if (maxX>=0 && !size) {
                int l=Math.Max(0,minX-14), r=Math.Min(w-1,maxX+14);
                int t=Math.Max(0,minY-14), d=Math.Min(h-1,maxY+14);
                for (int y=t;y<=d;y++) for (int x=l;x<=r;x++)
                    if ((x-l<4 || r-x<4 || y-t<4 || d-y<4)) {
                        int k=(y*w+x)*4;
                        mask[k]=86; mask[k+1]=165; mask[k+2]=255;
                    }
            }
            p.Image=BitmapSource.Create(w,h,96,96,PixelFormats.Bgra32,null,mask,w*4);
            p.Image.Freeze();
            return p;
        }
    }
}
