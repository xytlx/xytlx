using System;
using System.Collections.Generic;
using System.IO;
using System.Threading;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Rectangle=System.Drawing.Rectangle;

namespace LX {
    public static class Gif {
        // Stage beside the destination so a failed encode cannot truncate a previous export.
        public static void Save(string file,Clip clip,int lo,int hi,double speed,Rectangle[] masks,
                                CancellationToken cancel,Action<int> progress) {
            if(!string.Equals(Path.GetExtension(file),".gif",StringComparison.OrdinalIgnoreCase)
                || lo<0 || hi>=clip.Frames.Count || lo>hi || !(speed>=0.5 && speed<=2))
                throw new ArgumentException();
            bool replace=File.Exists(file);
            string stage=Path.Combine(Path.GetDirectoryName(file),Guid.NewGuid().ToString("N")+".tmp");
            bool owned=false;
            int[] delays=clip.Delays(lo,hi,speed);
            try {
                using(var stream=new FileStream(stage,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                using(var output=new BinaryWriter(stream)) {
                    owned=true;
                    output.Write("GIF89a".ToCharArray());
                    Size(output,clip);
                    output.Write(new byte[]{0x70,0,0,0x21,0xff,11});
                    output.Write("NETSCAPE2.0".ToCharArray());
                    output.Write(new byte[]{3,1,0,0,0});
                    for(int i=lo;i<=hi;i++) {
                        cancel.ThrowIfCancellationRequested();
                        output.Write(new byte[]{0x21,0xf9,4,4});
                        output.Write((ushort)delays[i-lo]);
                        output.Write(new byte[]{0,0,0x2c,0,0,0,0});
                        Size(output,clip);
                        output.Write((byte)0x87);
                        byte[] indices=Indexed(output,clip,i,masks);
                        Compress(output,indices);
                        if(progress!=null)progress(i-lo+1);
                    }
                    output.Write((byte)0x3b);
                }
                cancel.ThrowIfCancellationRequested();
                if(replace)File.Replace(stage,file,null);
                else File.Move(stage,file);
                owned=false;
            } finally {
                if(owned)File.Delete(stage);
            }
        }
        static void Size(BinaryWriter writer,Clip clip) {
            writer.Write((ushort)clip.Width); writer.Write((ushort)clip.Height);
        }

        // Never pass private pixels to the palette builder. Reserve index zero for solid black.
        static byte[] Indexed(BinaryWriter writer,Clip clip,int i,Rectangle[] masks) {
            int w=clip.Width, h=clip.Height;
            var data=clip.Frames[i].Covered(w,masks);
            var indices=new byte[w*h];
            var palette=new List<Color>{Colors.Black};
            var lookup=new Dictionary<int,byte>{{0,0}};
            for(int n=0;n<indices.Length;n++) {
                int p=n*4;
                int rgb=data[p]|data[p+1]<<8|data[p+2]<<16;
                if(lookup.TryGetValue(rgb,out indices[n]))continue;
                if(palette.Count==256) {
                    // Use Windows Imaging Component for adaptive quantization of rich frames.
                    var source=BitmapSource.Create(w,h,96,96,PixelFormats.Bgr32,null,data,w*4);
                    palette.RemoveRange(1,255);
                    palette.AddRange(new BitmapPalette(source,255).Colors);
                    var mapped=new FormatConvertedBitmap(source,PixelFormats.Indexed8,new BitmapPalette(palette),0);
                    mapped.CopyPixels(indices,w,0);
                    break;
                }
                indices[n]=(byte)palette.Count;
                lookup.Add(rgb,indices[n]);
                palette.Add(Color.FromRgb(data[p+2],data[p+1],data[p]));
            }
            foreach(var rect in masks)
                for(int y=rect.Top;y<rect.Bottom;y++)Array.Clear(indices,y*w+rect.Left,rect.Width);
            foreach(var c in palette)writer.Write(new byte[]{c.R,c.G,c.B});
            writer.Write(new byte[(256-palette.Count)*3]);
            return indices;
        }

        // GIF89a LZW, little-endian code packing, maximum dictionary size 4096.
        static void Compress(BinaryWriter writer,byte[] indices) {
            writer.Write((byte)8);
            var codes=new Dictionary<int,int>(4096);
            var bits=new Blocks(writer);
            int width=9,next=258,prefix=indices[0];
            bits.Put(256,width);
            for(int i=1;i<indices.Length;i++) {
                int key=(prefix<<8)|indices[i],match;
                if(codes.TryGetValue(key,out match)) {prefix=match;continue;}
                bits.Put(prefix,width);
                if(next==(1<<width) && width<12)width++;
                if(next==4096) {
                    bits.Put(256,width); codes.Clear(); next=258; width=9;
                } else codes.Add(key,next++);
                prefix=indices[i];
            }
            bits.Put(prefix,width);
            if(next==(1<<width) && width<12)width++;
            bits.Put(257,width);
            bits.End();
        }

        sealed class Blocks {
            readonly BinaryWriter writer;
            readonly byte[] block=new byte[255];
            int count,pending,length;
            internal Blocks(BinaryWriter w) {writer=w;}
            internal void Put(int code,int width) {
                pending|=code<<length; length+=width;
                while(length>=8) {
                    block[count++]=(byte)pending; pending>>=8; length-=8;
                    if(count==255)Flush();
                }
            }
            void Flush() {
                writer.Write((byte)count);
                writer.Write(block,0,count);count=0;
            }
            internal void End() {
                if(length>0)Put(0,8-length);
                if(count>0)Flush();
                writer.Write((byte)0);
            }
        }
    }
}
