using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Xml;
using System.Xml.Linq;

namespace Ferry
{
    public static class Epub
    {
        static readonly XNamespace H = "http://www.w3.org/1999/xhtml";
        static readonly XNamespace Opf = "http://www.idpf.org/2007/opf";
        static readonly XNamespace Dc = "http://purl.org/dc/elements/1.1/";
        static readonly XNamespace E = "http://www.idpf.org/2007/ops";
        const string Type = "application/xhtml+xml";
        const string Styles = "body{margin:5%;font-family:serif;line-height:1.55}h1,h2,h3{line-height:1.2;page-break-after:avoid}h1{border-bottom:1px solid #7c97ce;padding-bottom:.4em}img{max-width:100%;height:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere}blockquote{margin-left:1em;padding-left:1em;border-left:3px solid #7c97ce}a{text-decoration:underline}li{margin-bottom:.5em}body.cover{margin:0;text-align:center}body.cover img{max-height:98vh}";
        static XElement Item(string id,string path,string mime,string prop=null)
        {
            var node = new XElement(Opf+"item",new XAttribute("id",id),new XAttribute("href",path),new XAttribute("media-type",mime));
            if(prop!=null) node.SetAttributeValue("properties",prop);
            return node;
        }

        static XElement Page(string title,string lang,XElement body)
        {
            return new XElement(H+"html",new XAttribute("lang",lang),new XAttribute(XNamespace.Xml+"lang",lang),
                new XAttribute(XNamespace.Xmlns+"epub",E),
                new XElement(H+"head",new XElement(H+"title",title),
                new XElement(H+"link",new XAttribute("rel","stylesheet"),new XAttribute("href","book.css"),new XAttribute("type","text/css"))),body);
        }

        static XElement Body(Chapter chapter)
        {
            var body = new XElement(H+"body");
            XElement ul=null;
            foreach (var b in chapter.Blocks)
            {
                XElement node = new XElement(H+b.Tag);
                if (b.Id!=null) node.SetAttributeValue("id",b.Id);
                foreach (var p in b.Parts)
                {
                    if (p.Kind==null) node.Add(p.Text);
                    else if(p.Kind=="img") node.Add(new XElement(H+"img",new XAttribute("src",p.Url),new XAttribute("alt",p.Text)));
                    else if(p.Kind=="a") node.Add(new XElement(H+"a",new XAttribute("href",p.Url),p.Text.Length==0 ? p.Url : p.Text));
                    else node.Add(new XElement(H+p.Kind,p.Text));
                }
                if (b.Tag=="li")
                {
                    if (ul==null) { ul=new XElement(H+"ul"); body.Add(ul); }
                    ul.Add(node);
                }
                else { ul=null; body.Add(node); }
            }
            return body;
        }

        public static void Write(Book b, string title, string author, string lang, string path)
        {
            if (b.Errors>0 || b.Chapters.Count==0 || string.IsNullOrWhiteSpace(title) ||
                !path.EndsWith(".epub", StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException();
            XmlConvert.VerifyXmlChars(title);
            XmlConvert.VerifyXmlChars(author);
            Book.Local(path,true);
            string tmp=Path.Combine(Path.GetDirectoryName(path),Guid.NewGuid().ToString("N")+".tmp");
            bool owned=false;
            try
            {
                using (var fs=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                {
                    owned=true;
                    var zip=new StoreZip(fs);
                    zip.Add("mimetype","application/epub+zip");
                    zip.Add("META-INF/container.xml","<container version=\"1.0\" xmlns=\"urn:oasis:names:tc:opendocument:xmlns:container\"><rootfiles><rootfile full-path=\"EPUB/book.opf\" media-type=\"application/oebps-package+xml\"/></rootfiles></container>");
                    var metadata = new XElement(Opf+"metadata",new XAttribute(XNamespace.Xmlns+"dc",Dc),
                        new XElement(Dc+"identifier",new XAttribute("id","uid"),"urn:uuid:"+Guid.NewGuid()),
                        new XElement(Dc+"title",title),new XElement(Dc+"language",lang),
                        new XElement(Opf+"meta",new XAttribute("property","dcterms:modified"),DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'",System.Globalization.CultureInfo.InvariantCulture)));
                    if (!string.IsNullOrWhiteSpace(author)) metadata.Add(new XElement(Dc+"creator",author));
                    var manifest=new XElement(Opf+"manifest",Item("nav","nav.xhtml",Type,"nav"),Item("css","book.css","text/css"),
                        Item("cover","cover.xhtml",Type),Item("art","cover.png","image/png","cover-image"));
                    var spine=new XElement(Opf+"spine",new XElement(Opf+"itemref",new XAttribute("idref","cover")));
                    var list=new XElement(H+"ol");
                    zip.Add("EPUB/book.css",Styles);
                    zip.Add("EPUB/cover.png",Art.Render(title,author));
                    zip.Xml("cover.xhtml",Page(title,lang,new XElement(H+"body",new XAttribute("class","cover"),
                        new XElement(H+"div",new XElement(H+"img",new XAttribute("src","cover.png"),new XAttribute("alt",(title+" "+author).Trim()))))));
                    int idx=0;
                    foreach(var c in b.Chapters)
                    {
                        string key="c"+(++idx);
                        manifest.Add(Item(key,c.File,Type));
                        spine.Add(new XElement(Opf+"itemref",new XAttribute("idref",key)));
                        var entry=new XElement(H+"li",new XElement(H+"a",new XAttribute("href",c.File),idx.ToString("00")+"  "+c.Title));
                        var sections = new XElement(H+"ol");
                        foreach (var h in c.Blocks.Where(x=>x.Tag=="h2" && x.Text.Trim()!=""))
                            sections.Add(new XElement(H+"li",new XElement(H+"a",new XAttribute("href",c.File+"#"+h.Id),h.Text)));
                        if (sections.HasElements) entry.Add(sections);
                        list.Add(entry);
                        zip.Xml(c.File,Page(c.Title,lang,Body(c)));
                    }
                    foreach(var image in b.Images)
                    {
                        manifest.Add(Item(Path.GetFileNameWithoutExtension(image.File),image.File,"image/png"));
                        zip.Add("EPUB/"+image.File,image.Data);
                    }
                    string contents=lang=="zh-CN"?"目录":"Contents";
                    zip.Xml("nav.xhtml",Page(contents,lang,new XElement(H+"body",new XElement(H+"nav",new XAttribute(E+"type","toc"),new XElement(H+"h1",contents),list))));
                    zip.Xml("book.opf",new XElement(Opf+"package",new XAttribute("version","3.0"),new XAttribute("unique-identifier","uid"),metadata,manifest,spine));
                    zip.Finish();
                    fs.Flush(true);
                }
                if (File.Exists(path)) File.Replace(tmp,path,null);
                else File.Move(tmp,path);
                owned=false;
            }
            finally { if (owned) File.Delete(tmp); }
        }
    }

    // ZIP32 STORE with ASCII member names, known sizes and no extra fields.
    // This keeps mimetype byte-for-byte uncompressed on the desktop framework.
    sealed class StoreZip
    {
        sealed class Entry
        {
            public byte[] Name;
            public uint Crc, Size, Offset;
        }
        readonly BinaryWriter w;
        readonly List<Entry> entries=new List<Entry>();
        static readonly uint[] Table=new uint[256];
        static StoreZip()
        {
            for(uint i=0;i<256;i++)
            {
                uint x=i;
                for(int k=0;k<8;k++) x=(x>>1)^((x&1)==1 ? 0xedb88320u : 0u);
                Table[i]=x;
            }
        }
        public StoreZip(Stream stream) { w=new BinaryWriter(stream); }
        void Short(int n) { w.Write(checked((ushort)n)); }
        void Fields(Entry e)
        {
            Short(20); Short(0); Short(0); Short(0); Short(33);
            w.Write(e.Crc); w.Write(e.Size); w.Write(e.Size); Short(e.Name.Length); Short(0);
        }
        public void Xml(string name,XElement root) { Add("EPUB/"+name,root.ToString(SaveOptions.DisableFormatting)); }
        public void Add(string path,string text) { Add(path,Encoding.UTF8.GetBytes(text)); }
        public void Add(string path,byte[] data)
        {
            uint crc=uint.MaxValue;
            foreach(byte x in data) crc=(crc>>8)^Table[(crc^x)&255];
            var e = new Entry { Name=Encoding.ASCII.GetBytes(path), Crc=~crc, Size=(uint)data.Length, Offset=(uint)w.BaseStream.Position };
            entries.Add(e);
            w.Write(0x04034b50); Fields(e); w.Write(e.Name); w.Write(data);
        }
        public void Finish()
        {
            uint start=(uint)w.BaseStream.Position;
            foreach (var e in entries)
            {
                w.Write(0x02014b50); Short(20); Fields(e); Short(0); Short(0); Short(0); w.Write(0); w.Write(e.Offset); w.Write(e.Name);
            }
            uint length=(uint)w.BaseStream.Position-start;
            w.Write(0x06054b50); Short(0); Short(0); Short(entries.Count); Short(entries.Count);
            w.Write(length); w.Write(start); Short(0); w.Flush();
        }
    }
}
