# Testing LXFrameCensus 0.1.0

Use a Windows x64 desktop session with Windows PowerShell 5.1 and .NET Framework 4.8 or later. No package restore is necessary. Run from the source root.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXFrameCensus.exe
```

To test a distributed build, substitute the extracted EXE path after `-Exe`. The verification script copies that exact file to a fresh temporary directory, compiles the tests against it and launches them on a private Windows desktop. It never switches desktops. A private job contains child processes. Test data and preference files use scratch paths. Verification requires permission to create a desktop and a process job. There is no fallback to the active desktop. The script returns a nonzero exit code on failure.

## What the checks exercise

| Area | Evidence |
| --- | --- |
| Numeric ordering | 30 synthetic sequences in one directory, 10 shot stems with three versions each, 240 real PNG and JPEG files, different digit widths and steps 1 through 4. |
| Known answers | Each ten-position sequence omits three known positions, repeats one and changes one image width. Exact missing positions, duplicate, size issue and expected duration are asserted. Original image bytes are compared after inspection. |
| Boundaries | One-sided limits, a lone frame, a sparse billion-position interval, version suffixes, bare numbers, off-step and outside-range files, unreadable headers and tied sizes. |
| Export | New UTF-8 TSV output, explicit step and range, all shots, formula-like text, no directory paths, collision recovery and both languages. |
| WPF | English first run with a Chinese UI culture, both language directions, reopening, invalid and unwritable settings, retained draft, selection, strip position, real thumbnails, issue navigation, field focus, cancellation, reset and error recovery. |
| Window sizes | Actual WPF client area at 1200 × 800 and 720 × 500 device-independent units. The small view is rendered at 192 dpi for 1440 × 1000 output. |
| Launch | The unmodified EXE starts as a separate process in the same isolated session. The test waits for its window and checks normal exit. |

The check drives button events on the real controls. File and save dialogs return fixture paths through delegates during these tests. This does not measure interactions with system pickers, Explorer drag gestures, screen readers, real users, physical monitor scaling or other operating systems. The small view uses equivalent layout and rendering, not a change to the display settings. A failed image header check is separate from an absent filename. Successful header reads do not validate every compressed pixel.

To inspect the renders, add `-Screens .\bin\views` to verification. Use an empty output directory because the screenshot names are fixed. Check legibility, keyboard focus, the range labels and both languages. Scroll the detail area to reach later issues. The [preview](preview.png) is the English results view with generated images.
