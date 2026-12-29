using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Linq;

[StructLayout(LayoutKind.Sequential,Pack=2)]
struct WaveFormat {
    public ushort Tag,Channels;
    public int Rate,Average;
    public ushort Align,Bits,Extra;
    public static WaveFormat Mono {get{return new WaveFormat {Tag=1,Channels=1,Rate=16000,Average=32000,Align=2,Bits=16};}}
}

[StructLayout(LayoutKind.Sequential)]
struct Header {
    public IntPtr Data;
    public int Size,Recorded;
    public IntPtr User;
    public int Flags,Loops;
    public IntPtr Next,Reserved;
}

sealed class Block:IDisposable {
    public IntPtr Pointer;
    public int Length=Marshal.SizeOf(typeof(Header));
    GCHandle pin;
    public Block(byte[] bytes,int start,int count) {
        pin=GCHandle.Alloc(bytes,GCHandleType.Pinned);
        Pointer=Marshal.AllocHGlobal(Length);
        Marshal.StructureToPtr(new Header{Data=IntPtr.Add(pin.AddrOfPinnedObject(),start),Size=count},Pointer,false);
    }
    public Header Value {get{return (Header)Marshal.PtrToStructure(Pointer,typeof(Header));}}
    public void Dispose(){Marshal.FreeHGlobal(Pointer);pin.Free();}
    public static void Check(int err) {if(err!=0)throw new IOException("wave "+err);}
}

sealed class Player:IDisposable {
    [DllImport("winmm.dll")] static extern int waveOutOpen(out IntPtr h,int id,ref WaveFormat fmt,IntPtr cb,IntPtr inst,int flags);
    [DllImport("winmm.dll")] static extern int waveOutPrepareHeader(IntPtr h,IntPtr p,int size);
    [DllImport("winmm.dll")] static extern int waveOutUnprepareHeader(IntPtr h,IntPtr p,int size);
    [DllImport("winmm.dll")] static extern int waveOutWrite(IntPtr h,IntPtr p,int size);
    [DllImport("winmm.dll")] static extern int waveOutGetPosition(IntPtr h,[In,Out] int[] time,int size);
    [DllImport("winmm.dll")] static extern int waveOutReset(IntPtr h);
    [DllImport("winmm.dll")] static extern int waveOutClose(IntPtr h);
    IntPtr handle;
    Block buffer;
    int start,end;
    public bool Playing {get{return handle!=IntPtr.Zero;}}
    public int Position {
        get {
            if((buffer.Value.Flags&1)!=0)return end;
            var pos=new[]{4,0,0};
            Block.Check(waveOutGetPosition(handle,pos,12));
            return Math.Min(end,start+pos[1]/(pos[0]==4?32:pos[0]==2?16:1));
        }
    }
    public void Play(Audio clip,int from,int to) {
        Dispose();
        if(from<0 || from>=to || to>clip.Duration)throw new IOException();
        var format=WaveFormat.Mono;
        start=from;end=to;
        Block.Check(waveOutOpen(out handle,-1,ref format,IntPtr.Zero,IntPtr.Zero,0));
        try {
            buffer=new Block(clip.Bytes,from*32,(to-from)*32);
            Block.Check(waveOutPrepareHeader(handle,buffer.Pointer,buffer.Length));
            Block.Check(waveOutWrite(handle,buffer.Pointer,buffer.Length));
        } catch {Dispose();throw;}
    }
    public void Dispose() {
        if(!Playing)return;
        waveOutReset(handle);
        if(buffer!=null){waveOutUnprepareHeader(handle,buffer.Pointer,buffer.Length);buffer.Dispose();buffer=null;}
        waveOutClose(handle);handle=IntPtr.Zero;
    }
}

public interface IInput:IDisposable {
    void Read(Stream destination,bool last);
}

sealed class Microphone:IInput {
    [DllImport("winmm.dll")] static extern int waveInOpen(out IntPtr h,int id,ref WaveFormat fmt,IntPtr cb,IntPtr inst,int flags);
    [DllImport("winmm.dll")] static extern int waveInPrepareHeader(IntPtr h,IntPtr p,int size);
    [DllImport("winmm.dll")] static extern int waveInUnprepareHeader(IntPtr h,IntPtr p,int size);
    [DllImport("winmm.dll")] static extern int waveInAddBuffer(IntPtr h,IntPtr p,int size);
    [DllImport("winmm.dll")] static extern int waveInStart(IntPtr h);
    [DllImport("winmm.dll")] static extern int waveInReset(IntPtr h);
    [DllImport("winmm.dll")] static extern int waveInClose(IntPtr h);
    IntPtr handle;
    readonly List<Block> blocks=new List<Block>();
    int next;
    public Microphone() {
        var fmt=WaveFormat.Mono;
        Block.Check(waveInOpen(out handle,-1,ref fmt,IntPtr.Zero,IntPtr.Zero,0));
        try {
            for(int i=0;i<32;i++){
                var block=new Block(new byte[4000],0,4000); blocks.Add(block);
                Block.Check(waveInPrepareHeader(handle,block.Pointer,block.Length));
                Block.Check(waveInAddBuffer(handle,block.Pointer,block.Length));
            }
            Block.Check(waveInStart(handle));
        } catch {Dispose();throw;}
    }
    public void Read(Stream destination,bool last) {
        if(last)Block.Check(waveInReset(handle));
        for(int i=0;i<blocks.Count;i++) {
            var block=blocks[next];var header=block.Value;
            if((header.Flags&1)==0)break;
            var data=new byte[header.Recorded];Marshal.Copy(header.Data,data,0,data.Length);
            destination.Write(data,0,data.Length);
            next=(next+1)%blocks.Count;
            if(!last)Block.Check(waveInAddBuffer(handle,block.Pointer,block.Length));
        }
    }
    public void Dispose() {
        if(handle==IntPtr.Zero)return;
        waveInReset(handle);
        foreach(var b in blocks){waveInUnprepareHeader(handle,b.Pointer,b.Length);b.Dispose();}
        waveInClose(handle);handle=IntPtr.Zero;
    }
}
