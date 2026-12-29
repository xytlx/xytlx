# LXCornerBirch

[简体中文](README.zh-CN.md) · Version 0.1.0 · Windows x64

Assign a different action to each corner of each extended display. Choose **Show desktop**, **Task view**, or an existing local folder. All corners start off.

## Start

1. Run **LXCornerBirch.exe** on Windows 10 or 11 with .NET Framework 4.8 or later. The standalone file is unsigned. Check its SHA-256 against the supplied manifest before opening it.
2. Select a **+** on the display map and choose an action. The main display is numbered 1 here. The numbers can differ from Windows Settings. Choose **Off** to clear a corner.
3. Move away, then hold the pointer in that corner for 500 ms. A visit triggers at most once. Leave the corner and wait for the cooldown before entering again.

**Pause** disables actions until you resume. **Hide to tray** keeps them running. Double-click the tray icon for settings or right-click for pause and exit. **Exit** or closing the window stops monitoring. There is no automatic startup.

## Controls and limits

- Dwell time (100–2,000 ms), cooldown (0–5,000 ms) and full-screen protection apply to all displays. Cooldown starts with the trigger. Entering during cooldown does not queue an action. Leave the wider reset zone before trying again.
- The corner spans about 6 device-independent pixels per side. The reset zone is twice as wide. A 40 ms sampling interval and system load affect timing.
- Full-screen protection checks whether the foreground window covers the target display. Borderless windows may count. Desktop shell windows are excluded. Mirrored outputs share a desktop area.
- Show desktop toggles the desktop and open windows. Task view uses a fixed Windows Shell target that may differ across Windows builds. If Explorer cannot handle a request, try another action. Shell acceptance does not confirm a visible result.
- Choose a folder on a fixed local drive. Network paths, files, links, junctions and paths of 260 or more characters are rejected. A folder is checked again when triggered. Custom commands are unavailable.
- Use Tab and Shift+Tab to move, Space or Enter to choose, and arrow keys to adjust sliders. English and 简体中文 switch immediately. System dialogs use Windows language preferences.

## Privacy and recovery

Only the current pointer location is sampled. No history, screenshots, network requests, or telemetry are collected by the running utility. Settings under `%LOCALAPPDATA%\LXCornerBirch\settings.xml` include hashed monitor interface IDs, assigned folder paths in plain text, pause state, timing, appearance and language. A changed port, driver or display identity can require new assignments. Disconnected profiles are retained. If a display cannot be identified, actions stop until the layout is available.

Write failures leave changes in memory. Check local write access and retry. When settings cannot be read, **Back up and save** preserves the original alongside the replacement. To reset, exit, then move the settings file elsewhere. To restore, exit and put a known good copy back. To uninstall, exit and remove the executable. Remove settings and any backups separately if no longer needed.

## Build and verification

Use Windows PowerShell or PowerShell 7 in a clean source directory on Windows x64. No package restore is needed.

```powershell
.\build.ps1 -Test
```

The build produces `bin\LXCornerBirch.exe`. The source ZIP is for development. See [test scope](docs/testing.md), [rights](RIGHTS.md) and [MIT license](LICENSE).
