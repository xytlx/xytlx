# Verifying LXShotMeridian 0.1.0

Use Windows x64, 64-bit Windows PowerShell 5.1, .NET Framework 4.8 or later, and an interactive Windows session where a private desktop can be created. Run from the extracted source directory.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXShotMeridian.exe
```

Supply an extracted release executable as the value of `-Exe` to verify that build. No package restore or external test runner is required. The script checks the copy against the supplied executable, compiles a separate temporary harness referencing it and runs real application code. A failed check returns a nonzero exit code.

## Scope

- Generate miniature JPEGs with independent little- and big-endian EXIF directories. Exercise truncated segments, invalid pointers, absent and invalid tags, leap day and a quarter-hour offset. Compare the time and bytes before and after a rejected attempt to save over an input.
- Verify that two byte-identical files with different UTC modification times have identical capture instants. Check explicit offsets against a conflicting manual choice.
- With Windows Eastern Standard Time, test the 2025 spring gap and both autumn occurrences of 01:30. A zone-free shot stays unresolved until a source is chosen. An ambiguous display hour retains the correct offset.
- Compare two synthetic pier shots at 00:04:00 and 23:56:30 UTC on consecutive dates. Confirm a positive 450-second adjustment to B, the date change and a second shot preview. Check cancellation, replacement, recovery from a damaged JPEG, long filenames, the example and refusal to overwrite existing reports.
- Exercise the actual WPF control tree offscreen. Check first launch with a Chinese UI culture, explicit switching, retained selection, saved choice, invalid value and a blocked preference location. Assert the saved report has the expected times, language, Unicode name and no input directory.
- Show the application window on a new private Windows desktop without switching the user's desktop. Exercise a compact client area smaller than 720 by 500 logical pixels, keyboard focus traversal, the time zone popup, scrolling to the primary controls, comparison, language switching and export. The report must reflect the selected display zone.

All fixtures and preferences are temporary. File picker and save destinations are supplied by the harness. Windows shell dialogs, assistive hardware, a physical high-DPI display and other operating systems are outside this automated test. The tests do not use a clipboard or personal photos. The optional `-Screens` argument takes a dedicated output directory for three WPF renders of the synthetic case.

## Manual check

Extract the portable ZIP to a fresh folder and launch the executable. Choose **Try example**, **Align B to A**, then inspect the second B entry. Switch language and remove the alignment. Clear the example before loading other photos. Export using an unused name in a writable folder and inspect the file. Confirm the original files are unchanged.
