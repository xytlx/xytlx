# Checking LXCursorFrame

## Run

Use 64-bit Windows PowerShell 5.1 on an interactive Windows x64 session with .NET Framework 4.8. From the source root run the commands below. To test a packaged executable, replace the path following `-Exe` with its quoted local path.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File tests/verify.ps1 -Exe bin/LXCursorFrame.exe
```

The runner needs permission to create a private desktop. It stops on failure and never switches desktops. It copies the supplied executable into a new temporary folder. A C# driver checks its own desktop identity before launching the application with a temporary language location. It then exercises the same assembly's controls. The last line of a successful run is `PASS isolated LXCursorFrame checks`.

The optional `-Evidence` argument accepts a dedicated directory. It writes and replaces named PNGs of the WPF content using only generated input. The window frame and surrounding desktop are excluded.

## Coverage

- Launch and close the standalone executable. Check the test process uses the same Per-Monitor V2 manifest. No companion application DLL is needed.
- Drag in both directions, clip to signed virtual bounds, check 100%, 125%, 150% and 200% synthetic pixel boundaries, and reject empty or very large rectangles.
- Composite adjacent screen tiles from memory device contexts. Check the negative origin, monitor gap, color pixels, a stock I-beam, a generated pointer with a nonzero hotspot, clipping at the edge and absent or outside pointers. Render an open Windows Forms menu into memory and place a pointer over a selected item.
- Send drag and Escape messages to the isolated selection form, click Cancel and verify a single timer expiration. Exercise a full three-second run from the WPF button through the real picker and timer to a synthetic pixel provider. Verify all application windows are hidden at that point and a canceled retake retains the preview.
- Exercise English startup under a Chinese UI culture, both switches, persistence, invalid and unwritable preferences, preserved delay and preview, actual pixels, save cancellation, invalid extension, failed writes, name collision, PNG dimensions and hotspot pixels, retry and discard.
- Render normal and compact English and Chinese windows. Check visible button names, text and bounds. The compact outer window measures 680 × 430 device-independent units, within a 720 × 500 workspace. The content is rendered at twice the logical resolution.

## What these tests establish

The tests use generated coordinates, synthetic surfaces, in-memory image rendering and a substituted save destination. They never read screen pixels from the active desktop, move the system pointer, send global input, open personal files or use the clipboard. The integrated path replaces the live pixel acquisition and pointer query. It exercises the actual selection events, timeout, preview and export paths in separate controlled cases.

The checks do not establish live mixed-DPI hardware behavior, interaction with third-party menus, focus behavior on a user's active desktop, system file picker interaction, protected content, remote sessions, all accessibility aids or animated pointer fidelity. Inspect an authorized setup before relying on those cases. There is no browser or macOS build.
