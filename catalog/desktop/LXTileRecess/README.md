# LXTileRecess

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


[简体中文](README.zh-CN.md) · [Test guide](docs/testing.md) · [MIT license](LICENSE)

Tile selected windows for a single comparison session on Windows. See the layout before anything moves, add or remove windows as you work, then restore their original positions.

![Three checked test windows arranged across three numbered zones](docs/preview.png)

## Get started

1. On Windows 10 version 1903 or newer or Windows 11, use an x64 system with .NET Framework 4.8 or newer.
2. From the repository's **Releases** section, choose **LXTileRecess-Windows-x64.zip** for the portable app. Check its SHA-256 against **SHA256SUMS.txt**. This build is unsigned. Use a trusted copy.
3. Extract the ZIP and double-click **LXTileRecess.exe** as a standard user. No installer, account or network connection is needed. If using the standalone EXE, the same steps apply without extraction.
4. Choose **English** or **简体中文** in the top bar. English is the initial language. Changing it keeps the current selection and layout.

## Compare windows

- Return the windows you want to compare to normal size. Check each in the list. The numbered diagram previews the split on each display, in selection order. Only the checked windows participate.
- Click **Start tiling**. Keep the app open. Check a new window to include it, or uncheck one to put it back. Closing or minimizing one frees its zone. Restoring a minimized window lets it rejoin.
- Return with **Alt+Tab** and press **Esc** in LXTileRecess, or click **Stop & restore**. Closing the app also starts restoration. Use **Tab** and **Space** for the list and **F5** to refresh.
- **Export plan** writes a UTF-8 text file with zone numbers and physical pixel coordinates, excluding titles. Positions can be negative on secondary displays. The diagram is schematic.

## If tiling pauses

Changing a display, moving a tiled window, a foreground change during placement or a rejected size can pause tiling. Close any dialogs, return maximized windows to normal size and choose **Restore windows**. With a disconnected display, the app fits the original rectangle into a remaining work area. Original positions that extend beyond the work area may be adjusted.

A minimized window keeps its state. A few applications override the saved bounds on wake. Leave LXTileRecess open while waking them for a one-time check of the old tile. If you already exited, wake them and reopen LXTileRecess to review saved positions. After an interruption, **Restore windows** checks surviving window identities. **Discard record** leaves positions unchanged. Closed or replaced windows cannot be recovered.

## Scope and privacy

Only ordinary, visible, resizable top-level windows can participate. Maximized, topmost, owned, disabled, tool and fixed-size windows are filtered out. Elevated or protected applications can deny access. Some apps enforce their own minimum size or positioning. Restoration and focus checks are best effort. LXTileRecess never asks for elevation, activates target windows deliberately or installs a global keyboard hook.

Window titles are displayed locally. Under `%LOCALAPPDATA%\LXTileRecess`, the app stores the selected language and a recovery file with window identifiers, session markers and rectangles. It writes the recovery file before moving a window. When that file cannot be written the move is blocked. Language switching still works in memory. No telemetry, cloud storage, bundled fonts or runtime installer.

To remove the app, first restore any pending session. Close the app, delete the extracted files and optionally remove the above settings folder. Keep the previous EXE when testing an upgrade. This is the first release.

## Build from source

From the source folder, in 64-bit Windows PowerShell 5.1 with the system .NET Framework compiler and WPF installed, run

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXTileRecess.exe
```

The single executable is written to `bin\LXTileRecess.exe`. The source archive contains the same tracked files as the release commit. See [rights and sources](RIGHTS.md).
