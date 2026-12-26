# Build and test LXCardWeft 0.1.0

Use Windows x64, .NET Framework 4.8 or later with its C# compiler, and 64-bit Windows PowerShell 5.1. Run these commands from the source root in a fresh process. No package installation, network service or elevated shell is needed.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXCardWeft.exe
```

For a release check, supply the path to the extracted LXCardWeft.exe as the value of -Exe. Use only a trusted executable. Verification loads the supplied assembly and runs its entry point in a separate process on a private Windows desktop. The process inherits a temporary preference location. The check locates its visible application window, requests closure and checks the exit code. It never switches the interactive desktop.

## What the checks exercise

- The parser reads synthetic UTF-8, GB2312, GBK, GB18030, Big5, quoted-printable and folded input. Expected values include structured names, two different phone numbers, groups, escapes, a folded multibyte character and a long non-BMP note.
- The test generates tiny pictures in memory and checks inline PNG and JPEG data, truncation, incorrect type, damaged bytes, external references, entities, malformed encoding, invalid numbers and incomplete records. Blocked batches must leave no copy.
- The suite checks field and contact totals, exact exported values, UTF-8 line lengths, a second read and byte preservation after refused overwrites.
- The actual WPF workspace is measured, arranged and rendered offscreen. Test delegates provide synthetic paths in place of native file pickers. Button events exercise open, cancel, export, retry, changing the fallback encoding, jumping between issues and language persistence. The checks cover invalid settings and unavailable storage.
- Desktop views include 720 by 500 device-independent units rendered at 192 dpi and a tighter 680 by 410 content area. The checks examine control bounds, accessible names and the selected contact. Supply an existing, empty folder with the optional -Screens argument to retain rendered PNGs. Without that argument no captures are saved.

Success prints PASS summaries and returns exit code zero. The harness uses temporary test files and leaves the clipboard alone. It does not test operating system file-picker interactions, physical monitor scaling, screen readers or third-party contact importers.

## Manual follow-up

Use an invented contact on a local drive. Try Tab, arrow keys, Ctrl+O and Ctrl+S in the native window. Check the preview and the output in the intended destination before handling a real address book. Keep a separate backup.
