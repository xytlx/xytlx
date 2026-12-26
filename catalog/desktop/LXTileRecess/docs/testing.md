# Testing LXTileRecess 0.1.0

## Repeat the checks

Use an interactive Windows x64 environment with Windows PowerShell 5.1 and .NET Framework 4.8 or later. Run these commands at the source root.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXTileRecess.exe
```

For a release check, replace the value of `-Exe` with the absolute path of the extracted binary. Add `-Captures .\bin\captures` to save the English first view, English session and Chinese session. A successful run ends with `PASS` and a zero exit code. The test requires permission to create a private desktop and a child process job. A failure to create either aborts the test.

## Isolation and evidence

The verifier copies and hashes the specified EXE into a fresh temporary profile. It builds a separate x64 harness, creates a randomly named Windows desktop and passes its name to child processes explicitly. The harness checks its desktop before creating windows. No switch to that desktop is requested. A private job ties child lifetime to the run. The test uses no clipboard, physical input simulation, personal files or persistent display settings.

A standalone run checks startup and shutdown. The harness then loads the same EXE as an assembly and runs its actual WPF controls and native backend. It drives checkboxes via their automation peers and invokes button handlers. A separate fixture process supplies movable forms, a tool window and a fixed-size window. Screenshots use WPF rendering of the client area. The file export writer is exercised directly, without interacting with a system file picker.

| Coverage | Evidence |
| --- | --- |
| Physical rectangles | Distinct contained zones for 1–9 windows, portrait and landscape, negative coordinates, top and left work-area offsets |
| Simulated displays | Independent 96 and 144 DPI displays, change to 192 DPI, loss of the secondary, visible fallback and interruption during reflow |
| Simulated safety | Focus change, geometry mismatch, external movement, replacement, inaccessible or disappearing window, transient hide before destruction |
| Real private desktop | No automatic picks, preview without movement, live opt-in, uncheck, minimize, wake, close, reflow, stop, bystanders and exit |
| Recovery | Journal reopened without a clean stop, missing or corrupt storage, deferred check for clients overriding their minimized bounds, exit while minimized |
| Interface | Empty list, compact sizing, English first run, both switch directions, persisted and invalid preferences, unavailable storage, localized exports without titles |

## Validation boundary

The development run used Windows 11 x64 build 22631, Windows PowerShell 5.1 and .NET Framework 4.8.1. The private desktop exposed one 2560 × 1440 work area at 100%. The multi-display tests supply synthetic display records to the production session engine. They do not disconnect a physical monitor or change a real user's scaling.

For hardware sign-off on a dedicated Windows test machine, put the fixture windows on differently scaled displays, include a window on each screen, then disconnect the secondary. Check for a pause, restore to the remaining work area and compare the foreground window before and after. Repeat with a minimized window and with the secondary to the left. Record actual monitor sizes and scale factors. This physical matrix remains unverified.

No Windows 10, macOS, third-party application compatibility matrix, screen-reader session or physical keyboard walkthrough is claimed. A window can close between Win32 calls. Programs that override their own geometry, change focus asynchronously or stop responding can require manual recovery. The app cannot promise atomic repositioning across processes.
