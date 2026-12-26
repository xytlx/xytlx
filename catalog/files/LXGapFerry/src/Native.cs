using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32.SafeHandles;

namespace Ferry
{
    // All paths below a drive root are opened one component at a time, relative
    // to a pinned parent. No copy, cleanup or rename reopens a pathname.
    internal static class Native
    {
        [StructLayout(LayoutKind.Sequential)]
        struct Attributes {
            internal int Size;
            internal IntPtr Parent, Name;
            internal int Flags;
            internal IntPtr Security, Quality;
        }
        [StructLayout(LayoutKind.Sequential)]
        struct Status { internal IntPtr Code, Count; }

        [StructLayout(LayoutKind.Sequential, Pack=4)]
        internal struct Info {
            internal uint Attributes;
            internal long Created, Accessed, Modified;
            internal uint Volume, High, Low, Links, IdHigh, IdLow;
            internal long ChangeTime;
            internal bool Folder { get { return (Attributes & 16) != 0; } }
            internal long Length { get { return ((long)High << 32) | Low; } }
            internal string Id { get { return Volume + "/" + IdHigh + "/" + IdLow; } }
            internal string Stamp { get { return Id + "/" + Created + "/" + Modified + "/" + ChangeTime + "/" + Length; } }
        }
        [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
        static extern SafeFileHandle CreateFile(string path, uint access, int share, IntPtr sa,
                                                int disposition, int flags, IntPtr template);
        [DllImport("kernel32.dll", SetLastError=true)]
        static extern bool GetFileInformationByHandle(SafeFileHandle file, out Info info);
        [DllImport("kernel32.dll", CharSet=CharSet.Unicode)]
        static extern uint QueryDosDevice(string device, StringBuilder buffer, int size);
        [DllImport("kernel32.dll", CharSet=CharSet.Unicode)]
        static extern uint GetFinalPathNameByHandle(SafeFileHandle h, StringBuilder name, int size, int flags);
        [DllImport("ntdll.dll")]
        static extern int NtCreateFile(out SafeFileHandle file, uint access, ref Attributes attributes,
            out Status status, IntPtr allocation, uint fileAttributes, uint share, int disposition,
            uint options, IntPtr extended, int extendedSize);
        [DllImport("ntdll.dll")]
        static extern int NtQueryDirectoryFile(SafeFileHandle folder, IntPtr ev, IntPtr apc, IntPtr context,
            out Status status, IntPtr buffer, int size, int kind, byte single, IntPtr filter, byte restart);
        [DllImport("ntdll.dll")]
        static extern int NtSetInformationFile(SafeFileHandle file, out Status status, IntPtr data, int size, int kind);

        [StructLayout(LayoutKind.Sequential)]
        struct BasicInfo { internal long Created, Accessed, Written, Changed, Flags; }
        [DllImport("kernel32.dll")]
        static extern bool GetFileInformationByHandleEx(SafeFileHandle file,int kind,out BasicInfo basic,int size);

        internal static Info Read(SafeFileHandle file)
        {
            Info info;
            if (!GetFileInformationByHandle(file, out info)) throw new IOException("unavailable");
            if ((info.Attributes & (0x400 | 0x1000 | 0x4000)) != 0) throw new IOException("link");
            BasicInfo basic;
            if (!GetFileInformationByHandleEx(file,0,out basic,40)) throw new IOException("unavailable");
            info.ChangeTime = basic.Changed;
            return info;
        }

        internal static void Validate(string part)
        {
            if (String.IsNullOrEmpty(part) || part.Length > 255 || part.EndsWith(".", StringComparison.Ordinal)
                || part.EndsWith(" ", StringComparison.Ordinal) || part.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
                throw new IOException("path");
            string stem = part.Split('.')[0].TrimEnd().ToUpperInvariant();
            if (stem == "CON" || stem == "NUL" || stem == "PRN" || stem == "AUX" ||
                stem == "CONIN$" || stem == "CONOUT$" ||
                (stem.Length == 4 && (stem.StartsWith("COM") || stem.StartsWith("LPT"))
                 && "0123456789¹²³".Contains(stem.Substring(3)))) throw new IOException("path");
            foreach (char c in part)
                if (c < ' ' || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069))
                    throw new IOException("path");
            try { new UnicodeEncoding(false,false,true).GetByteCount(part); }
            catch (ArgumentException) { throw new IOException("path"); }
        }

        // Application contract for ordinary Windows paths, including drive,
        // separators and filename. Count UTF-16 units, excluding the terminator.
        internal static void CheckLength(string path, string relative = null)
        {
            int length = path.Length;
            if (relative != null)
                length += (path.EndsWith(@"\",StringComparison.Ordinal) ? 0 : 1) + relative.Length;
            if (length > 259) throw new PathTooLongException();
        }

        internal static string Local(string value)
        {
            if (value == null || value.Length < 3 || value[1] != ':' || value[2] != '\\' ||
                "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz".IndexOf(value[0]) < 0)
                throw new IOException("path");
            string name = value.Length > 3 && value.EndsWith(@"\", StringComparison.Ordinal)
                ? value.Substring(0, value.Length - 1) : value;
            CheckLength(name);
            if (name.Length > 3) foreach (string part in name.Substring(3).Split('\\')) Validate(part);
            var buf = new StringBuilder(2048);
            if (QueryDosDevice(name.Substring(0,2),buf,buf.Capacity) == 0 ||
                !buf.ToString().StartsWith(@"\Device\HarddiskVolume", StringComparison.OrdinalIgnoreCase))
                throw new IOException("path");
            return name;
        }

        internal static SafeFileHandle Open(SafeFileHandle parent, string part, bool folder, bool create)
        {
            Validate(part);
            Read(parent);
            var data = Marshal.StringToHGlobalUni(part);
            var name = Marshal.AllocHGlobal(16);
            try {
                Marshal.WriteInt16(name, (short)(part.Length * 2));
                Marshal.WriteInt16(name, 2, (short)(part.Length * 2 + 2));
                Marshal.WriteIntPtr(name, 8, data);
                var attr = new Attributes { Size = Marshal.SizeOf(typeof(Attributes)),
                    Parent = parent.DangerousGetHandle(), Name = name, Flags = 0x40 };
                // SYNCHRONIZE, read attributes, directory list/traverse or file data.
                uint access = folder ? 0x1000a1u : create ? 0x110183u : 0x100081u;
                uint flags = 0x200000u | 0x20u | (folder ? 1u : 0x40u);
                Status io;
                SafeFileHandle f;
                int code = NtCreateFile(out f, access, ref attr, out io, IntPtr.Zero, 0,
                    folder ? 3u : create ? 0u : 1u, create ? 2 : 1, flags, IntPtr.Zero, 0);
                GC.KeepAlive(parent);
                if (code < 0) {
                    if (f != null) f.Dispose();
                    throw new IOException(code == unchecked((int)0xc0000035) ? "collision" : "unavailable");
                }
                try {
                    if (Read(f).Folder != folder) throw new IOException("collision");
                    return f;
                } catch { f.Dispose(); throw; }
            } finally { Marshal.FreeHGlobal(name); Marshal.FreeHGlobal(data); }
        }

        internal sealed class Root : IDisposable
        {
            readonly List<SafeFileHandle> chain = new List<SafeFileHandle>();
            internal readonly List<string> Ids = new List<string>();
            internal readonly string Path;
            internal SafeFileHandle Handle { get { return chain[chain.Count - 1]; } }
            internal string Id { get { return Ids[Ids.Count - 1]; } }
            internal Root(string raw)
            {
                Path = Local(raw);
                try {
                    var drive = CreateFile(Path.Substring(0,3), 0x1000a1, 3, IntPtr.Zero, 3, 0x2200000, IntPtr.Zero);
                    chain.Add(drive);
                    if (drive.IsInvalid) throw new IOException("unavailable");
                    Ids.Add(Read(drive).Id);
                    if (Path.Length > 3) foreach (string part in Path.Substring(3).Split('\\')) {
                        chain.Add(Open(Handle, part, true, false));
                        Ids.Add(Read(Handle).Id);
                    }
                    var buf = new StringBuilder(32768);
                    uint size = GetFinalPathNameByHandle(Handle, buf, buf.Capacity, 0);
                    if (size == 0 || size >= buf.Capacity || !String.Equals(buf.ToString(), @"\\?\" + Path,
                            StringComparison.OrdinalIgnoreCase)) throw new IOException("path");
                } catch { Dispose(); throw; }
            }
            internal void Guard()
            {
                for (int i = 0; i < chain.Count; i++)
                    if (Read(chain[i]).Id != Ids[i]) throw new IOException("changed");
            }
            public void Dispose() { for (int i = chain.Count - 1; i >= 0; i--) chain[i].Dispose(); }
        }

        internal static IEnumerable<KeyValuePair<string,bool>> Entries(SafeFileHandle folder)
        {
            const int capacity = 65536;
            IntPtr buf = Marshal.AllocHGlobal(capacity);
            try {
                Status io;
                while (true) {
                    int result = NtQueryDirectoryFile(folder, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, out io,
                        buf, capacity, 1, 0, IntPtr.Zero, 0);
                    if (result == unchecked((int)0x80000006)) yield break;
                    if (result < 0 || io.Count.ToInt64() < 64) throw new IOException("unavailable");
                    int offset = 0;
                    while (true) {
                        if (offset < 0 || offset > io.Count.ToInt64() - 64) throw new IOException("unavailable");
                        int n = Marshal.ReadInt32(buf,offset+60);
                        if (n < 2 || n > 510 || n % 2 != 0 || offset + 64 + n > io.Count.ToInt64())
                            throw new IOException("path");
                        string child = Marshal.PtrToStringUni(IntPtr.Add(buf,offset+64), n/2);
                        if (child != "." && child != "..") {
                            Validate(child);
                            int flags = Marshal.ReadInt32(buf,offset+56);
                            if ((flags & 0x400) != 0) throw new IOException("link");
                            yield return new KeyValuePair<string,bool>(child,(flags & 16) != 0);
                        }
                        int next = Marshal.ReadInt32(buf,offset);
                        if (next == 0) break;
                        if (next < 64) throw new IOException("unavailable");
                        offset += next;
                    }
                }
            } finally { Marshal.FreeHGlobal(buf); }
        }

        // x64 FILE_RENAME_INFORMATION with ReplaceIfExists = FALSE. A bare
        // leaf, no root handle, makes the final rename local to the stage.
        internal static void Publish(SafeFileHandle file, string name)
        {
            Validate(name);
            byte[] bytes = Encoding.Unicode.GetBytes(name);
            int size = 24 + bytes.Length;
            var data = Marshal.AllocHGlobal(size);
            try {
                Marshal.WriteInt64(data,0,0);
                Marshal.WriteInt64(data,8,0);
                Marshal.WriteInt32(data,16,bytes.Length);
                Marshal.Copy(bytes,0,IntPtr.Add(data,20),bytes.Length);
                Status io;
                if (NtSetInformationFile(file,out io,data,size,10) < 0) throw new IOException("collision");
            } finally { Marshal.FreeHGlobal(data); }
        }

        internal static void Discard(SafeFileHandle file)
        {
            var data = Marshal.AllocHGlobal(1);
            try {
                Marshal.WriteByte(data,1);
                Status io;
                NtSetInformationFile(file,out io,data,1,13);
            } finally { Marshal.FreeHGlobal(data); }
        }
    }
}
