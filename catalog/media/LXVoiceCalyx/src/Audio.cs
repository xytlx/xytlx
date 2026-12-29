using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Security.Cryptography;
using System.Runtime.InteropServices;
using System.Text;

public sealed class Audio {
    public const int MaxBytes=32000*7200;
    public byte[] Bytes;
    public int Duration;
    public string Hash;
    public int[] Peaks;
    public bool Silent;
    public static string Digest(Stream s) {
        using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(s)).Replace("-","").ToLowerInvariant();
    }
    public static Audio From(byte[] data) {
        if(data.Length<3200 || data.Length>MaxBytes || (data.Length&1)!=0)throw new InvalidDataException();
        var a=new Audio {Bytes=data,Duration=data.Length/32,Peaks=new int[(data.Length+319)/320]};
        using(var stream=new MemoryStream(data))a.Hash=Digest(stream);
        int max=0;
        for(int i=0;i<data.Length;i+=2) {
            int v=Math.Abs((int)(short)(data[i]|data[i+1]<<8));
            if(a.Peaks[i/320]<v)a.Peaks[i/320]=v;
            if(v>max)max=v;
        }
        a.Silent=max<32; return a;
    }
    public static void Header(BinaryWriter w,int n) {
        w.Write(Encoding.ASCII.GetBytes("RIFF"));w.Write(36+n);w.Write(Encoding.ASCII.GetBytes("WAVEfmt "));
        w.Write(16);w.Write((short)1);w.Write((short)1);w.Write(16000);w.Write(32000);
        w.Write((short)2);w.Write((short)16);w.Write(Encoding.ASCII.GetBytes("data"));w.Write(n);
    }
    public void Save(string file) {
        if(File.Exists(file))throw new InvalidDataException();
        string pending=file+"."+Guid.NewGuid().ToString("N")+".tmp";
        try {
            using(var w=new BinaryWriter(new FileStream(pending,FileMode.CreateNew,FileAccess.Write))) {
                Header(w,Bytes.Length);w.Write(Bytes);
            }
            File.Move(pending,file);
        } finally {if(File.Exists(pending))File.Delete(pending);}
    }
    public static bool Local(string path) {
        try {
            return !string.IsNullOrEmpty(path) && path.Length>=3 && path[1]==':' &&
                (path[2]=='\\' || path[2]=='/') && Path.GetFullPath(path).Length>3 &&
                new DriveInfo(Path.GetPathRoot(path)).DriveType!=DriveType.Network;
        } catch {return false;}
    }
    public static Audio Decode(string file,CancellationToken token) {
        if(!Local(file))throw new InvalidDataException();
        // Reject playlists, remote URLs and unrelated files before invoking system codecs.
        using(var stream=File.OpenRead(file)) {
            byte[] b=new byte[12];
            if(stream.Read(b,0,b.Length)!=b.Length)throw new InvalidDataException();
            var tag=Encoding.ASCII.GetString(b);
            if(tag.StartsWith("RIFF") && tag.EndsWith("WAVE")) {
                if((long)BitConverter.ToUInt32(b,4)+8>stream.Length)throw new InvalidDataException();
            } else if(!tag.StartsWith("ID3") && !(b[0]==255 && (b[1]&224)==224) &&
                       !tag.StartsWith("fLaC") && tag.Substring(4,4)!="ftyp")throw new InvalidDataException();
            try {return From(Foundation.Read(file,token));}
            catch(OperationCanceledException){throw;}
            catch(DllNotFoundException){throw;}
            catch(Exception e){throw new InvalidDataException("decode",e);}
        }
    }
}

// Only the slots used from Windows Media Foundation's COM interfaces are bound here.
static class Foundation {
    [DllImport("mfplat.dll")] static extern int MFStartup(int version,int flags);
    [DllImport("mfplat.dll")] static extern int MFShutdown();
    [DllImport("mfplat.dll")] static extern int MFCreateMediaType(out IntPtr type);
    [DllImport("mfreadwrite.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern int MFCreateSourceReaderFromURL(string url,IntPtr attributes,out IntPtr reader);
    delegate int SetGuid(IntPtr self,ref Guid key,ref Guid value);
    delegate int SetNumber(IntPtr self,ref Guid key,int value);
    delegate int SetType(IntPtr self,int stream,IntPtr reserved,IntPtr type);
    delegate int ReadSample(IntPtr self,int stream,int flags,out int actual,out int status,out long when,out IntPtr sample);
    delegate int BufferOf(IntPtr self,out IntPtr buffer);
    delegate int LockData(IntPtr self,out IntPtr data,out int capacity,out int length);
    delegate int UnlockData(IntPtr self);
    static T Slot<T>(IntPtr p,int index) where T:class {
        var address=Marshal.ReadIntPtr(Marshal.ReadIntPtr(p),index*IntPtr.Size);
        return (T)(object)Marshal.GetDelegateForFunctionPointer(address,typeof(T));
    }
    static void Check(int hr){if(hr<0)Marshal.ThrowExceptionForHR(hr);}
    static void Free(IntPtr p){if(p!=IntPtr.Zero)Marshal.Release(p);}
    static void Set(IntPtr type,string key,int n) {
        var id=new Guid(key);Check(Slot<SetNumber>(type,21)(type,ref id,n));
    }
    static void Set(IntPtr type,string key,string val) {
        var id=new Guid(key);var v=new Guid(val);Check(Slot<SetGuid>(type,24)(type,ref id,ref v));
    }
    public static byte[] Read(string path,CancellationToken cancel) {
        const int firstAudio=-3;
        Check(MFStartup(0x20070,0));
        IntPtr reader=IntPtr.Zero,type=IntPtr.Zero;
        try {
            Check(MFCreateSourceReaderFromURL(path,IntPtr.Zero,out reader));
            Check(MFCreateMediaType(out type));
            Set(type,"48eba18e-f8c9-4687-bf11-0a74c9f96a8f","73647561-0000-0010-8000-00aa00389b71");
            Set(type,"f7e34c9a-42e8-4714-b74b-cb29d72c35e5","00000001-0000-0010-8000-00aa00389b71");
            Set(type,"37e48bf5-645e-4c5b-89de-ada9e29b696a",1);
            Set(type,"5faeeae7-0290-4c31-9e8a-c534f68d9dba",16000);
            Set(type,"f2deb57f-40fa-4764-aa33-ed4f2d1ff669",16);
            Check(Slot<SetType>(reader,7)(reader,firstAudio,IntPtr.Zero,type));
            var read=Slot<ReadSample>(reader,9);
            using(var bytes=new MemoryStream()) {
                while(true) {
                    cancel.ThrowIfCancellationRequested();
                    IntPtr sample=IntPtr.Zero,buffer=IntPtr.Zero;int actual,status;long time;
                    try {
                        Check(read(reader,firstAudio,0,out actual,out status,out time,out sample));
                        if((status&33)!=0)throw new InvalidDataException();
                        if(sample!=IntPtr.Zero) {
                            Check(Slot<BufferOf>(sample,41)(sample,out buffer));
                            IntPtr pcm; int max,n;
                            Check(Slot<LockData>(buffer,3)(buffer,out pcm,out max,out n));
                            try {
                                int pos=(int)bytes.Length;
                                if(n<0 || n>max || n>Audio.MaxBytes-pos)throw new InvalidDataException();
                                bytes.SetLength(pos+n);
                                Marshal.Copy(pcm,bytes.GetBuffer(),pos,n);
                            } finally {Slot<UnlockData>(buffer,4)(buffer);}
                        }
                        if((status&2)!=0)break;
                    } finally {Free(buffer); Free(sample);}
                }
                return bytes.ToArray();
            }
        } finally {Free(type);Free(reader);MFShutdown();}
    }
}
