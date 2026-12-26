# Testing LXLinkEstuary

Use a Windows x64 account in an interactive session with Windows PowerShell 5.1, .NET Framework 4.8 or later, and a local NTFS temporary directory. The tests use a private desktop and a temporary directory junction. No external packages or administrator privileges are intended.

## Build and run

Start in the source directory.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXLinkEstuary.exe
```

To test a delivery, set `-Exe` to the executable extracted from the Windows ZIP. The script copies the file into a disposable folder and checks its SHA-256 before testing. The executable must be trusted. A private desktop separates windows, but does not sandbox executable code.

Success prints a PASS count and returns exit code zero. To keep real WPF renders of the synthetic exercise, add `-Evidence` followed by a new directory name. The default run keeps no screenshots. If the session cannot create a private desktop, the test fails without switching to the active desktop.

## Coverage

- The core tests inspect exact output and line numbers for aliases, adjacent and escaped links, Chinese headings, relative paths, duplicate names, multiple bases, missing files and unsupported anchors. They cover fenced and inline code, metadata, comments, invalid bytes and an empty folder.
- Export tests compare original bytes, unchanged copies, BOMs, line endings, paths and bilingual reports. They reject junctions, changed inputs, nested destinations and overwriting a previous export.
- The harness starts the supplied executable as a separate process, identifies its visible English main window by process ID and title on a private desktop, and requests a normal close.
- The GUI tests load the same assembly in a WPF dispatcher. They exercise real buttons, selection events, filtering, rescan, cancellation, error recovery, language persistence and unavailable storage. A folder selection callback supplies only fixture paths. The operating system picker itself is outside automated coverage.
- Synthetic sample totals are eight notes and seventeen links. Ten are ready, three are missing, two are ambiguous and two need review. All eight notes must be present after a filtered save.
- The harness renders the actual client area at normal size and at twice the pixel density in a 720 × 500 logical window. It checks action bounds and the compact inspector. This is a layout check, not a physical display scaling or screen-reader certification.

## Manual checks

Use an expendable notebook. Choose the source and destination with the Windows folder picker. Use Tab, arrow keys and Enter to review rows. Check full paths and report lines against the original, including accented or non-Latin names. Open the exported copy in the intended editor and check its heading anchors. Verify image attachments separately.
