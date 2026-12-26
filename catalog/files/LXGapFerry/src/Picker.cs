using System;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;

namespace Ferry
{
    internal static class Picker
    {
        // IFileDialog and IShellItem. Unused slots preserve the COM vtable order.
        [ComImport, Guid("42F85136-DB7E-439C-85F1-E4075D135FC8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface Dialog
        {
            [PreserveSig] int Show(IntPtr parent);
            void SetFileTypes(uint count,IntPtr types);
            void SetFileTypeIndex(uint n);
            void GetFileTypeIndex(out uint n);
            void Advise(IntPtr a,out uint cookie);
            void Unadvise(uint cookie);
            void SetOptions(uint flags);
            void GetOptions(out uint flags);
            void SetDefaultFolder(IntPtr a);
            void SetFolder(IntPtr a);
            void GetFolder(out IntPtr a);
            void GetCurrentSelection(out IntPtr a);
            void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string initial);
            void GetFileName(out IntPtr a);
            void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string title);
            void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string caption);
            void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string caption);
            void GetResult(out Item result);
            void AddPlace(IntPtr a,int place);
            void SetDefaultExtension([MarshalAs(UnmanagedType.LPWStr)] string extension);
        }
        [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface Item
        {
            void BindToHandler(IntPtr context,ref Guid id,ref Guid iid,out IntPtr result);
            void GetParent(out IntPtr parent);
            void GetDisplayName(uint kind,[MarshalAs(UnmanagedType.LPWStr)] out string value);
        }

        internal static string Choose(Window owner, string caption, string button, bool folder)
        {
            var cls = new Guid(folder ? "DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7" : "C0B4E2F3-BA21-4773-8DBA-335EC946EB8B");
            var dialog = (Dialog)Activator.CreateInstance(Type.GetTypeFromCLSID(cls,true));
            try {
                // Filesystem paths, no chdir, no recent list, no link following,
                // no test-file creation. The core checks every component again.
                dialog.SetOptions(0x40 | 8 | 0x800 | 0x100000 | 0x2000000 | 0x10000 | (folder ? 0x20u : 0u));
                dialog.SetTitle(caption);
                dialog.SetOkButtonLabel(button);
                if (!folder) {
                    dialog.SetDefaultExtension("json");
                    dialog.SetFileName("LXGapFerry-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".json");
                }
                int hr = dialog.Show(new WindowInteropHelper(owner).Handle);
                if (hr == unchecked((int)0x800704c7)) return null;
                Marshal.ThrowExceptionForHR(hr);
                Item item;
                dialog.GetResult(out item);
                try {
                    string path;
                    item.GetDisplayName(0x80058000,out path);
                    return path;
                } finally { Marshal.ReleaseComObject(item); }
            } finally { Marshal.ReleaseComObject(dialog); }
        }
    }
}
