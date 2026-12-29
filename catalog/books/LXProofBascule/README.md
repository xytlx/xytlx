# LXProofBascule

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format. Improved text measurement on scaled monitors.


Compare the layout of two exported PDFs on Windows. A paired thumbnail list keeps matching pages together when a revision adds or removes a page. Pick a pair to see changed pixels or inspect either version.

[English](README.md) · [Simplified Chinese](README.zh-CN.md) · [Test notes](docs/testing.md) · [License](LICENSE)

![An inserted page at B 2 and a highlighted picture change at A 4 and B 5](docs/preview.png)

## Start on Windows

1. Use Windows 10 or 11 x64 with .NET Framework 4.8 or later and the Windows PDF renderer. The tested system is listed in the [test notes](docs/testing.md).
2. Choose **LXProofBascule-Windows-x64.zip** for the portable application. Verify the archive against the accompanying SHA256SUMS.txt. The program is unsigned. Only run a build whose origin you trust.
3. Right-click the ZIP, choose **Extract All**, open the extracted folder and double-click **LXProofBascule.exe**. There is no installer or account. The standalone EXE also runs by itself. Keep the supplied license when redistributing.
4. Choose **Try a sample comparison**. B 2 is an insertion. Select A 4 / B 5 to see the replaced picture. **Clear** returns to the start without changing any PDF.

The first launch is in English. Pick **English** or **Simplified Chinese** (简体中文) at the top. Switching keeps the loaded documents, selected pair, layer, filter and zoom. Windows controls the language of native file dialogs.

## Review your own proofs

- Select **Original PDF** and **Revised PDF**. Comparison starts once both load. To replace a file, select its name. A failed replacement leaves the last successful result available.
- Check the thumbnail pairs. A dash marks a gap. **Changes only** hides identical renders. **Show all** restores them. Use the arrows, Page Up / Page Down, or select a row.
- For a wrong pairing, choose **Align pages**. Enter one matching page number from each file and choose **Use pair**. This replaces the previous manual pair, rematches the pages before and after it in order and shows all rows. Choose **Reset to auto** in the same dialog to undo it.
- **Overlay** paints different pixels pink where the original is darker and cyan where the revision is darker or only the color changed. An amber outline spans the changed area or marks a change in page dimensions. Use **Original** and **Revised** for the unmarked views. A single-sided row shows the available page.
- Use **+** or **−** to magnify the preview and the scroll bars to move around. **Fit** restores the full page. **Save PNG** writes the entire selected layer at proof resolution, independent of zoom. Choose a new local file name. Existing files are never overwritten. The image can include private content from either version.
- Press F1 for help. Escape closes a dialog or requests cancellation between pages.

## Scope and privacy

Use trusted local PDFs you are authorized to process. The app reads each file into memory, renders it through Windows and compares appearance. It cannot recover source-level changes, comments or a word-by-word revision history. At 1,280 pixels on the long edge fine edits can vanish, and font substitution or antialiasing can produce differences. Similar pages, reordering and major reflow require manual review. Each page is fitted independently, so check the originals for physical dimensions.

Each PDF may be up to 32 MiB and 80 pages. Each page side must be 16–4,096 Windows device-independent pixels with aspect ratio at most 20:1. Rendering checks a 640 MiB process private-memory threshold between operations. This is a guard against sustained memory use. Native decoding can temporarily exceed it. For errors, export a shorter section on standard paper, use an unrestricted static copy or check Windows PDF support.

Encrypted and password-protected files are rejected. A conservative scan also rejects recognizable external-action, attachment and script markers. It can reject benign files and cannot detect every encoded object. No actions, scripts or links are invoked by the app. Treat the renderer as a document reader, never as a security sandbox.

There is no upload or analytics. The app only saves your explicit language choice under `%LOCALAPPDATA%\LXProofBascule\language` and PNGs you request. Windows may keep its own file dialog history. An absent or invalid preference defaults to English. With read-only storage the selection lasts for the session. To remove the program, close it, delete the extracted files and optionally delete the language file. To roll back a replacement, reopen your previously verified copy.

## Build and check

From the source folder in 64-bit Windows PowerShell, use the included scripts. They use the system compiler and Windows metadata. No package restore is needed.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXProofBascule.exe
```

See [testing and limits](docs/testing.md), [release notes](docs/changes.md) and [rights](RIGHTS.md).
