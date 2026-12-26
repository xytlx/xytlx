# Test record for 0.1.0

Windows 11 x64 (build 22631), Windows PowerShell 5.1, .NET Framework WPF and Windows.Data.Pdf. Local test date 2026-12-26. The Framework compiler reported 4.8.9232.0. Tests used generated files only.

## Repeat the checks

From the source root, run the following in Windows PowerShell. To test the shipped binary, replace the final path with the absolute path of the EXE extracted from the Windows ZIP.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\.qa\LXPageOblate.exe
```

The test loads the actual executable assembly. It generates a 12-page PDF, creates a temporary directory for inputs, exports and language settings, and opens the real WPF controls off screen. It returns a failure on an assertion error. Use `-CoreOnly` for the rendering and ZIP tests alone. An optional `-Screens` directory receives three PNG captures.

## Observations

- The compiled sample rendered through Windows.Data.Pdf. Source pages 2, 3 and 6 exported at 960 × 1200 pixels and matched independent calls to the renderer byte for byte. ZIP entries and Markdown references followed source order. Literal question markup stayed indented and the source directory was absent.
- Overlapping ranges, bad syntax, invalid steps, empty input, out-of-range numbers, a truncated file, invalid header, protection marker and an oversized page were rejected. Stepped selection returned 2, 5, 8, 11 for `2-11/3`.
- A pre-existing ZIP kept its hash. Cancelling after a rendered page left no partial ZIP. The original PDF hash stayed unchanged.
- WPF controls handled preview navigation, number and tile toggles, odd pages, clearing, invalid ranges, detail fitting, zoom, an Escape key event, failed document replacement, reopening, cancellation and English and Chinese exports. The saved size replaced the estimate. An accessible thumbnail name was checked through a WPF automation peer.
- English appeared with empty and invalid preferences. A switch preserved the selection and question. A new window read the saved Chinese preference. Switching back to English worked. A file in place of a settings directory did not prevent in-session switching.
- Layout probes applied 1.25× and 2× WPF transforms and checked control widths and access to the export area. These were simulated layout checks. The three visual captures show the actual client area at 1408 × 893.
- Separate local checks launched the EXE with `--temporary` on an isolated Windows desktop, observed its window, and closed it with exit code 0. Additional synthetic files generated with ReportLab and pypdf exercised user and owner password protection, landscape, 90° and 180° rotation, the 501-page rejection and the 61-page export limit. These tools and fixtures are outside the distribution. The bundled test suite needs neither library.

## Manual checks

1. Open the sample and try `6, 2-3, 5`. Inspect the table with its magnifier. Type a question, switch language and export using a fresh name.
2. Extract the ZIP. Check the four images, source filename and page links in a Markdown viewer. Check a second export to the same path is refused.
3. Try `2-4, 4`, correct the overlap and cancel a larger export. Confirm the original file is intact.
4. Tab through controls at the desired display scaling. Check the native file dialogs and the **Show in folder** action on your system.

The automated UI test uses WPF events and supplied paths. It does not drive the Windows file dialogs or Explorer. No physical multi-monitor DPI transition, screen reader session, external user study, macOS or other operating system was tested. No certification of accessibility or universal PDF compatibility is implied.
