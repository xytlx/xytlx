# LXFrameCensus

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


[English](README.md) · [Simplified Chinese](README.zh-CN.md) · [Testing](docs/testing.md) · [License](LICENSE)

Find missing PNG and JPEG frames before assembling a render. Inspect each shot in a filmstrip, jump from a problem to its neighboring frames, and export the repair list for the whole folder.

![Five shots in LXFrameCensus with missing frames 1003 and 1007–1008, duplicate 1004 and a smaller 1006](docs/preview.png)

## Run on Windows

1. Get **LXFrameCensus-Windows-x64.zip** from the release assets. The source ZIP is for building the program. The separate **LXFrameCensus.exe** also runs on its own.
2. Use **Extract All** in File Explorer, then double-click **LXFrameCensus.exe**. Use 64-bit Windows with .NET Framework 4.8 or later. If the framework is missing, check Windows Update or ask your administrator.
3. The portable build is unsigned. Check the source and compare the download against **SHA256SUMS.txt**. No account, installation wizard or network service is required.

English is the first-run language. Select **Simplified Chinese** using the rightmost language button, or **English** to switch back. The current files, shot, draft settings and strip position stay in place. Windows manages the language of its own dialogs.

## Check a batch

- Choose **Open folder**, **Choose files** or drop one folder or a selection of files from one folder. Subfolders are skipped. A successful scan replaces the old batch, including its settings.
- Select a shot. Enter known **First frame** and **Last frame** values, a positive **Step** and playback **FPS**, then press **Apply**. Blank limits use the smallest and largest observed numbers separately. A single file alone cannot establish missing ends.
- Select an issue row to jump to nearby frames. Use the arrows for more frames. **Reset** restores automatic limits, step 1 and 24 fps for this shot.
- Apply or reset any pending edits. **Export rerender list** writes a new UTF-8, tab-separated file covering every shot with issues. Choose a new name if the file exists. A clean batch has nothing to export.

For `Harbor_v02.0002.png` and `Harbor_v02.0006.jpg`, step 2 leaves only `0004` missing. Entering first frame 0 adds `0000`. The inclusive upper limit caps the sequence. A step starts at the lower bound and never rounds the upper bound up. Expected duration equals the number of scheduled positions divided by playback FPS, with one image per position.

## Interpret the results

| Finding | Meaning and next action |
| --- | --- |
| Missing | The number has no file. Rerender the inclusive range using the specified step. |
| Duplicate | Multiple files use the same frame number. Compare them before choosing one. |
| Size mismatch or mixed sizes | Review pixel dimensions. Each frame number with one consistent readable size gets one vote. A tie leaves the reference size undecided. |
| Outside range or off step | Check the requested limits and spacing. |
| Unreadable | A filename exists but the image header could not be read. Inspect the file manually. |

The scanner uses the final 1–12 ASCII digits before the extension. It also accepts a version suffix such as `_v03` or `.ver2` after a frame number, and recognizes a trailing copy marker like ` (1)` after digits. The prefix and version identify a shot, ignoring case. Different padding and image extensions can belong to the same shot. Unnumbered images are skipped. Keep distinct passes in separate folders or give them distinct prefixes. Ambiguous shot numbers, negative frame numbers and custom suffixes may require renaming copies before inspection.

Only **Rerender** rows describe missing numbers. Other rows say **Review**. To keep padding in a spreadsheet, import the first three columns as text. The export uses file names without directory paths and prefixes formula-like cells with an apostrophe. It can reveal shot names.

## Scope and privacy

The app reads image metadata and decodes visible previews on this computer. It does not transcode, edit, upload, repair or compare pixel content. A readable header cannot prove a file is intact. Rescan after changing the files.

Only an explicit language selection is stored in `%LOCALAPPDATA%\LXFrameCensus\language.txt`. An invalid preference falls back to English. If storage is unavailable, switching still works for the current session. To remove the app, close it and delete the extracted folder. You may also remove the language file. Keep any exported lists you need.

## Build and verify

Run in Windows PowerShell 5.1 from the source root.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXFrameCensus.exe
```

See [verification details](docs/testing.md), [the quick start](QuickStart.txt) and [rights and attribution](RIGHTS.md).
