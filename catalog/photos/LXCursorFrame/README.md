# LXCursorFrame

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Take one delayed screenshot of a selected area with the mouse pointer in place. Use the delay to open a menu, reveal a tooltip or show the I-beam over text. Review the image before you save it.

![English viewfinder with delay choices and the Select area button](docs/preview.png)

## Get started

1. On Windows 10 (version 1703 or later) or Windows 11 x64 with .NET Framework 4.8 or later, get `LXCursorFrame-Windows-x64.zip` from the release assets. The source archive is for building the program.
2. Choose **Extract All**, open the extracted folder and double-click **LXCursorFrame.exe**. The program is unsigned. Check the source and compare the archive checksum with `SHA256SUMS.txt` before running it.
3. Choose **English** or **Simplified Chinese** at the top right. English is the default. The Windows file picker follows the system language.

## Take a screenshot

- Choose 3, 5 or 10 seconds. Click **Select area**, then drag around the target. Releasing the button starts the countdown. Press **Esc** or right-click while selecting to cancel.
- Move the pointer into place or open a menu and hold still. Click **Cancel** on the timer to stop. The timer disappears before capture.
- Check **Actual pixels** for fine details. **Retake** repeats the same region and replaces the preview on success. **Discard** clears the preview and lets you select a different area. It leaves saved files alone.
- Click **Save PNG** or press **Ctrl+S**, choose a writable folder and enter a new filename. Existing files are never overwritten. Canceling the dialog preserves the preview.

## Privacy and limits

The program runs locally. It takes one frame per request, keeps the preview in memory and only saves images on command. It has no clipboard integration, global hotkey, upload, recording or background service. Review private information and permissions before sharing. Windows may keep its own file dialog history.

The only application preference is the explicit language choice in `%LOCALAPPDATA%\LXCursorFrame\language.txt`. An absent or invalid value selects English. If the folder is read-only, switching still works for the current session. Close the app and delete the extracted files to remove it. Delete the preference file to reset the language.

The selection must be at least 2 × 2 pixels and at most 40 million pixels. Regions use physical display coordinates. Gaps between monitors are black. If the display layout changes, discard the preview and select again. Protected surfaces may be blank. Some applications hide the pointer or draw their own. A moving pointer and the screen are sampled separately. Animated pointers use the first frame. A mouse I-beam is distinct from a blinking text insertion caret. Review the preview if you use a custom pointer scheme, display scaling or a remote session.

## Build and test

Run these commands in the extracted source directory with 64-bit Windows PowerShell 5.1. The build uses the system C# compiler and framework assemblies. It writes `bin\LXCursorFrame.exe`.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File tests/verify.ps1 -Exe bin/LXCursorFrame.exe
```

[Testing and coverage](docs/testing.md) · [Release notes](docs/release.md) · [Rights](RIGHTS.md) · [MIT license](LICENSE)
