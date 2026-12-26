using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Media.Imaging;

namespace LXFrameCensus
{
    public sealed class Frame
    {
        public string Path, Size;
        public string FileName { get { return System.IO.Path.GetFileName(Path); } }

        public BitmapSource Preview()
        {
            if (Size == null) return null;
            try
            {
                using (var f = File.OpenRead(Path))
                {
                    var picture = new BitmapImage();
                    picture.BeginInit();
                    picture.CacheOption = BitmapCacheOption.OnLoad;
                    picture.CreateOptions = BitmapCreateOptions.IgnoreColorProfile;
                    picture.StreamSource = f;
                    picture.DecodePixelWidth = 240;
                    picture.EndInit();
                    picture.Freeze();
                    return picture;
                }
            }
            catch (Exception) { return null; } // A file can change between the scan and preview.
        }
    }

    public sealed class Shot
    {
        public string Name;
        public long Min, Max;
        public int Padding, Files;
        public readonly SortedDictionary<long,List<Frame>> Frames = new SortedDictionary<long,List<Frame>>();
        public string Format(long n) { return n.ToString("D"+Padding, CultureInfo.InvariantCulture); }

        internal void Add(long n, int digits, Frame frame)
        {
            if (Files==0) Min=Max=n;
            Min=Math.Min(Min,n);
            Max=Math.Max(Max,n);
            Padding=Math.Max(Padding,digits);
            if (!Frames.ContainsKey(n)) Frames.Add(n,new List<Frame>());
            Frames[n].Add(frame);
            Files++;
        }
    }

    public sealed class Batch
    {
        public readonly List<Shot> Shots=new List<Shot>();
        public readonly List<string> Skipped=new List<string>();
    }

    public static class Scan
    {
        static readonly Regex Tail = new Regex(@"[0-9]+$",RegexOptions.CultureInvariant);
        static readonly Regex Version = new Regex(@"(?:^|[._ -])v(?:er)?[0-9]+$",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
        static readonly Regex Copy = new Regex(@"(?<=[0-9]) \([0-9]+\)$");

        public static bool Supported(string path)
        {
            string ext=Path.GetExtension(path).ToLowerInvariant();
            return ext==".png" || ext==".jpg" || ext==".jpeg";
        }

        public static Batch Read(IEnumerable<string> paths, CancellationToken token=default(CancellationToken))
        {
            var result=new Batch();
            var groups=new SortedDictionary<string,Shot>(StringComparer.OrdinalIgnoreCase);
            string folder=null;
            var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var item in paths)
            {
                token.ThrowIfCancellationRequested();
                string path=Path.GetFullPath(item);
                if (!Supported(path) || !seen.Add(path)) continue;
                if (folder==null) folder=Path.GetDirectoryName(path);
                if (!String.Equals(folder,Path.GetDirectoryName(path),StringComparison.OrdinalIgnoreCase))
                    throw new ArgumentException("Multiple folders");
                string stem=Copy.Replace(Path.GetFileNameWithoutExtension(path),"");
                Match version=Version.Match(stem);
                string body=version.Success ? stem.Substring(0,version.Index) : stem;
                Match digits=Tail.Match(body);
                long number;
                if (!digits.Success || digits.Length>12 || !long.TryParse(digits.Value,out number))
                {
                    result.Skipped.Add(Path.GetFileName(path));
                    continue;
                }
                string prefix=body.Substring(0,digits.Index);
                string key=prefix+"\0"+version.Value;
                Shot shot;
                if (!groups.TryGetValue(key,out shot))
                {
                    var title=prefix.TrimEnd(' ','.','_','-');
                    if (title.Length==0) title=prefix.Length==0 ? "#" : prefix;
                    if (version.Success) title+=" …"+version.Value;
                    groups.Add(key,shot=new Shot {Name=title});
                }
                shot.Add(number,digits.Length,new Frame {Path=path,Size=Dimensions(path)});
            }
            // Preserve distinctions such as "take_01" vs "take-01" even in exported labels.
            foreach (var group in groups.GroupBy(g=>g.Value.Name,StringComparer.OrdinalIgnoreCase).Where(g=>g.Count()>1))
                foreach (var pair in group) pair.Value.Name=pair.Key.Replace("\0","[0-9]");
            result.Shots.AddRange(groups.Values);
            return result;
        }

        static string Dimensions(string path)
        {
            try
            {
                using (var f=File.OpenRead(path))
                {
                    var decoder=BitmapDecoder.Create(f,BitmapCreateOptions.DelayCreation|BitmapCreateOptions.IgnoreColorProfile,
                        BitmapCacheOption.None);
                    if (!(decoder is PngBitmapDecoder || decoder is JpegBitmapDecoder)) return null;
                    var image=decoder.Frames[0];
                    return image.PixelWidth+" × "+image.PixelHeight;
                }
            }
            catch (Exception) { return null; } // Keep the number and flag the unreadable header separately.
        }
    }
}
