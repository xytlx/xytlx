using System;
using System.Globalization;
using System.IO;
using System.Text;

namespace LXShotMeridian
{
    public sealed class Photo
    {
        public string Name, Raw, Offset, Error;
        internal string FilePath;
        public DateTime? Modified;
        public int Fold;

        public static Photo Read(string path)
        {
            var p = new Photo { Name = Path.GetFileName(path), FilePath=path };
            try {
                using (var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read)) {
                    p.Modified = File.GetLastWriteTimeUtc(path);
                    p.Scan(file);
                }
            }
            catch (InvalidDataException) { p.Error = "broken"; }
            catch (EndOfStreamException) { p.Error = "broken"; }
            catch (IOException) { p.Error = "read"; }
            catch (UnauthorizedAccessException) { p.Error = "read"; }
            catch (NotSupportedException) { p.Error = "read"; }
            return p;
        }

        // Scan metadata only. Stop at the first scan, never decode image data.
        static int Next(Stream f)
        {
            int b = f.ReadByte();
            if (b < 0) throw new EndOfStreamException();
            return b;
        }

        void Scan(Stream f)
        {
            if (Next(f)!=255 || Next(f)!=216) throw new InvalidDataException();
            bool seen=false;
            for (int k=0; k<2048 && f.Position<16777216; k++) {
                if (Next(f)!=255) throw new InvalidDataException();
                int tag=Next(f);
                while (tag==255 && f.Position<16777216) tag=Next(f);
                if (tag==217 || tag==218) return;
                if (tag==1 || (tag>=208 && tag<=215)) continue;
                int size=Next(f)*256+Next(f)-2;
                if (size<0 || size>f.Length-f.Position) throw new InvalidDataException();
                if (tag!=225 || size<6) { f.Position+=size; continue; }
                byte[] bytes=new byte[size];
                int n=0;
                while (n<size) {
                    int got=f.Read(bytes,n,size-n);
                    if (got==0) throw new EndOfStreamException();
                    n+=got;
                }
                if (Encoding.ASCII.GetString(bytes,0,6)!="Exif\0\0") continue;
                if (seen) throw new InvalidDataException();
                seen=true;
                new DirectoryReader(bytes).Read(this);
            }
            throw new InvalidDataException();
        }

        sealed class DirectoryReader
        {
            readonly byte[] b;
            readonly bool little;
            public DirectoryReader(byte[] data)
            {
                b=data;
                if (b.Length<14 || b[6]!=b[7] || (b[6]!=73 && b[6]!=77)) throw new InvalidDataException();
                little=b[6]==73;
            }

            // All offsets are relative to the TIFF header following "Exif\0\0".
            int Number(int at,int len)
            {
                if (at<0 || at>b.Length-6-len) throw new InvalidDataException();
                uint v=0;
                for (int i=0; i<len; i++) v=(v<<8)|b[6+at+(little ? len-i-1 : i)];
                if (v>int.MaxValue) throw new InvalidDataException();
                return (int)v;
            }
            int Find(int start, int tag)
            {
                if (start<8) throw new InvalidDataException();
                int count=Number(start,2), found=0;
                if (count>(b.Length-6-start-6)/12) throw new InvalidDataException();
                for (int i=0; i<count; i++) {
                    int pos=start+2+i*12;
                    if (Number(pos,2)!=tag) continue;
                    if (found!=0) throw new InvalidDataException();
                    found=pos;
                }
                return found;
            }
            string Field(int dir,int tag,int length)
            {
                int at=Find(dir,tag);
                if (at==0) return null;
                if (Number(at+2,2)!=2 || Number(at+4,4)!=length+1) throw new InvalidDataException();
                int pos=Number(at+8,4);
                if (pos<8 || pos>b.Length-7-length || b[6+pos+length]!=0) throw new InvalidDataException();
                for (int i=0;i<length;i++)
                    if (b[6+pos+i]<32 || b[6+pos+i]>126) throw new InvalidDataException();
                return Encoding.ASCII.GetString(b,6+pos,length);
            }
            public void Read(Photo p)
            {
                if (Number(2,2)!=42) throw new InvalidDataException();
                int at=Find(Number(4,4),0x8769);
                if (at==0) return;
                if (Number(at+2,2)!=4 || Number(at+4,4)!=1) throw new InvalidDataException();
                int dir=Number(at+8,4);
                p.Raw=Field(dir,0x9003,19);
                p.Offset=Field(dir,0x9011,6);
                if (p.Offset=="   :  " || p.Offset=="      ") p.Offset=null;
            }
        }
    }
}
