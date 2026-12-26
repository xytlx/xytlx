using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Collections.Generic;
using System.Security;
using System.Reflection;

namespace LXAlbumSatchel
{
    static class Assets
    {
        public static Stream Read(string key)
        {
            return Assembly.GetExecutingAssembly().GetManifestResourceStream(key);
        }
        public static string Text(string key)
        {
            using (var reader=new StreamReader(Read(key))) return reader.ReadToEnd();
        }
    }

    // Snapshot of the exact files described by the capacity panel.
    public sealed class Package
    {
        static readonly string Template=Assets.Text("album.html");
        readonly Dictionary<string,byte[]> files=new Dictionary<string,byte[]>();
        public long Bytes { get; private set; }
        public long Screen, Thumbs;

        void Add(string name,byte[] data)
        {
            files.Add(name,data);
            Bytes+=data.Length;
        }

        public Package(IList<Photo> photos,string title)
        {
            var cards=new StringBuilder();
            for (int i=0;i<photos.Count;i++)
            {
                var p=photos[i];
                string number=(i+1).ToString("0000");
                string full="photos/"+number+".jpg", thumb="thumbs/"+number+".jpg";
                Add(full,p.Screen);
                Add(thumb,p.Thumb);
                Screen+=p.Screen.Length;
                Thumbs+=p.Thumb.Length;
                cards.AppendFormat("<a href=\"{0}\"><img src=\"{1}\" alt=\"\"><span>{2}</span><em dir=\"auto\">{3}</em></a>\n",
                    full,thumb,number,SecurityElement.Escape(p.Caption.Trim()));
            }
            // Insert untrusted text only in text nodes, in a single formatting pass.
            const string marker="<!--PLATES-->";
            int slot=Template.IndexOf(marker,StringComparison.Ordinal);
            string page=Template.Substring(0,slot).Replace("<!--TITLE-->",SecurityElement.Escape(title.Trim()))
                .Replace("<!--COUNT-->",photos.Count.ToString())
                .Replace("<!--NOUN-->",photos.Count==1?"photograph":"photographs")
                +cards+Template.Substring(slot+marker.Length);
            Add("index.html",Encoding.UTF8.GetBytes(page));
            var list=new StringBuilder("Bytes / 字节  ·  JPEG copies / JPEG 副本  ·  GPS removed / 已移除定位\n");
            foreach (var entry in files) list.AppendFormat("{0}  {1}\n",entry.Value.Length,entry.Key);
            string rows=list.ToString();
            const string totals="{0:D12}  sizes.txt\n{1:D12}  Total / 合计\n";
            int size=Encoding.UTF8.GetByteCount(rows+String.Format(totals,0,0));
            Add("sizes.txt",Encoding.UTF8.GetBytes(rows+String.Format(totals,size,Bytes+size)));
        }

        public void Write(string destination)
        {
            if (File.Exists(destination) || !String.Equals(Path.GetExtension(destination),".zip",StringComparison.OrdinalIgnoreCase))
                throw new IOException();
            string temp=Path.Combine(Path.GetDirectoryName(destination),Guid.NewGuid().ToString("N")+".part");
            bool created=false;
            try
            {
                using (var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                {
                    created=true;
                    using (var zip=new ZipArchive(output,ZipArchiveMode.Create))
                    foreach (var item in files)
                    {
                        var entry=zip.CreateEntry(item.Key,CompressionLevel.Fastest);
                        using (var s=entry.Open()) s.Write(item.Value,0,item.Value.Length);
                    }
                }
                File.Move(temp,destination);
            }
            finally { if (created && File.Exists(temp)) File.Delete(temp); }
        }
    }
}
