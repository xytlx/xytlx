# LXPageOblate

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format. Export uses the requested pixel size and consistent resolution metadata on scaled displays. The options panel adapts to narrower windows.


Turn selected PDF pages into a ZIP of numbered PNGs and a Markdown index. Keep a chart, table or illustration in its original layout and give readers the exact PDF page numbers alongside your question.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![English sample workspace with six PDF thumbnails and three selected pages](docs/preview.png)

## Start on Windows

Double-click **LXPageOblate.exe** on Windows 11 x64. If using the Windows ZIP, extract it first. The portable app is unsigned. It uses Windows Data PDF, WPF and .NET Framework 4.8 or later. No installer, administrator rights, separate PDF reader or account is required. Use only a trusted copy and check the supplied SHA-256 hashes.

1. Try the built-in 12-page sample or choose **Open PDF** (Ctrl+O). The sample is generated in memory.
2. Click a page or its number to toggle selection. Use the magnifier to read small labels. Use the arrows to browse six pages at a time. Esc closes the detail view or requests cancellation during a job.
3. Enter a range such as `6, 2-3, 5` or use `2-11/3` for pages 2, 5, 8 and 11. Overlapping page numbers, descending ranges, zero steps and out-of-bounds pages are rejected. Page 1 is the first physical page, including any cover. Printed page labels may differ.
4. Choose a long edge of 1200, 1800 or 2600 pixels, then optionally type a question. Size estimates extrapolate from preview PNGs and use the observed mean for unseen pages. Scans may differ substantially. Actual size appears after export.
5. Choose **Export ZIP** (Ctrl+S) and a fresh local name. Extract the ZIP to read `index.md` with its linked PNGs. For the first example, the order is 2, 3, 5, 6. Open PNGs directly in an image viewer. The index stores your question as literal text.

## Privacy and limits

The app reads the chosen file into memory, renders with Windows.Data.Pdf and writes a temporary file beside the new ZIP. Existing destinations are refused. Cancellation is cooperative between operations and may wait for a Windows render to finish. Normal cancellation removes the partial file. A forced shutdown can leave a hidden-name `.part` file. The input is opened read-only.

There is no network client, telemetry, OCR, model connection or automatic sharing. The PDF itself is excluded. The **source filename**, visible page contents and typed question are included. Inspect them before sharing and choose a local folder outside cloud sync if necessary. Windows manages its own standard file dialogs. Only process documents you have permission to use.

English is the initial and fallback language. Select **简体中文** or **English** at the top. The app stores only an explicit language choice under the current user's local application data in `LXPageOblate/language`. Use `--temporary` to skip preferences. Switching preserves work. Loading another PDF resets the selection and question after confirmation if there is text. Remove the EXE and optional preference folder to uninstall.

| Limit | Value |
| --- | --- |
| Input | 120 MiB and 500 physical pages |
| Page | Each edge 8–8192 Windows display units, aspect ratio at most 20:1 |
| Output | 60 pages, up to 300 MiB of image data per ZIP |
| Question | 4000 characters in the editor |

Protected documents, malformed headers or cross-reference pointers, and renderer errors are rejected. Checks are conservative. A valid unusual file may be rejected, and the system renderer can tolerate some damaged content. This is a page renderer with no guarantee of full PDF validation, text recovery or form fidelity. Review the images. Image detail depends on the source.

## Build and verify

Use 64-bit Windows PowerShell 5.1 from the extracted source root. Review scripts before running. The commands below set the execution policy for those processes only.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\.qa\LXPageOblate.exe
```

The build uses the system Framework compiler, installed Windows metadata and the original SVG. It accepts `-Exe` for a custom output path. Pass a separately extracted release EXE to the same test command to verify that binary. No package restore or remote scripts are used.

MIT © 2026 xytlx.
