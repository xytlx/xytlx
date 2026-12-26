# Build and test 0.1.0

Use 64-bit Windows PowerShell 5.1 in the extracted source directory. This project uses the system C# compiler, WPF, .NET Framework 4.8 or later and Windows file APIs. No package restore is required. Use a local NTFS temporary directory and a Windows session that permits creation of a private desktop.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXGapFerry.exe
```

For an independent test of an extracted release, change the value after `-Exe` to its executable path. The verifier returns a nonzero exit code on failure. The compiler can emit a different timestamp and module identifier on each build. Check published hashes against the supplied artifacts.

The build renders the path-only application icon using WPF. The resulting standalone executable embeds the SVG, Windows icon, view and both languages. The intermediate icon is unnecessary at run time.

## What runs

- The verifier creates a unique temporary directory, copies the chosen executable and compiles its test harness against that exact assembly. It creates a directory junction loop in the fixture and removes the junction before cleanup.
- A separate, never activated desktop hosts the executable with `--session-only`. The harness checks for the application window by process and title, then closes that test window.
- The content checks cover equal sizes and write times with different bytes, empty and nested files, long names, a changed source with restored modification time, a transient edit with restored bytes on NTFS, a competing writer, changed folder identity, nested roots, reparse points, collisions, locking, cancellation and one completed file before interruption.
- The long-name fixture budgets both parent paths and the extension. It leaves 12 UTF-16 units of headroom while keeping the parent replacement attempt. Separate tests exercise real preview and verified copies at 258 and 259 units. Renaming a short parent creates an actual 260-unit path for source and backup rejection tests. A longer backup root also tests rejection of a projected 260-unit target before any writes.
- Log export succeeds at 259 units and rejects 260. The compact WPF checks verify English and Simplified Chinese length guidance, switching language on an error and recovery after choosing a shorter path.
- A moved root simulates an unavailable drive. An injected I/O failure just before publication tests staging cleanup and partial results. These checks cannot reproduce a physical disconnect, drive cache failure or abrupt power loss.
- Export checks parse JSON, verify relative names, protect existing logs and both trees, and check English and Simplified Chinese results.
- Real WPF controls are measured and rendered offscreen. The harness clicks through same-folder recovery, preview, filtering, language changes, review, cancellation, copy and export. It substitutes fixture paths for the native pickers and a temporary preference provider for the registry. It tests preference reopening, invalid values and unavailable storage. No clipboard or input automation is used.
- Content areas cover 1000 by 712, 720 by 500 and 684 by 405 device-independent pixels. The middle size corresponds to a 1440 by 1000 display at 200% scaling. The smaller size allows room for desktop chrome. This is a layout check, not a physical monitor test.

Add `-Screens` with the path to an existing empty directory to retain PNG renders of the application controls. The test uses synthetic names and exclusive file creation.

## Coverage limits

The regression suite also runs with spaces in the temporary path. To repeat this, set TEMP and TMP to the same existing 86–92 character local directory in the test process only. The harness prints both fixture lengths and never edits system path policy.

The reference run used Windows 11 x64 23H2, NTFS and the installed .NET Framework 4.8.1 runtime. Physical removable media, other filesystems, system picker interaction, machine-specific accessibility software, physical high-DPI displays and other operating systems were not tested. The harness validates application controls and local safety behavior. It does not certify the storage device or provide recovery guarantees.
