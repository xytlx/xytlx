# Build and test 0.1.0

Use Windows x64, .NET Framework 4.8 or newer, its Framework64 compiler, and an STA PowerShell session. No package restore or external services are needed. Run from the extracted source root in a writable location.

```powershell
./build.ps1
./tests/Run.ps1
```

The executable is out/LXEventKalmia.exe. Only that file is needed to run the app. Both scripts accept -Output with the same absolute build directory. The test runner accepts -Evidence pointing to a new directory. Otherwise it uses a unique subdirectory under out. Tests leave generated photos, a deliberately malformed project, a valid UI project, CSV, captures and hash lists there for inspection. Remove that generated directory after inspection if desired. Rebuilding may change executable hashes because the system compiler embeds build identifiers.

## Coverage

- Generate 1,024 JPEGs with shuffled names, including a nested Unicode path, two undated images and a corrupt file. Read every expected timestamp. Check leap-day midnight, matching seconds, signed offsets, portrait orientation and cancellation.
- Verify 128 initial events, threshold equality, split, merge, rename, undo and a separate revision after undo. Reopen and compare groups. Reject changed input metadata, malformed projects, invalid cuts and a photo destination. Check both CSV languages, quoting and spreadsheet formula guards.
- Show real WPF windows off screen and render the application content. Run without desktop capture. Exercise the window controls, arrow event, month and year jumps, scrolling, preview cache, invalid interval, unsaved draft, project reopen, language choice across windows, invalid or unwritable preferences, failure and recovery. Compare all original file names and SHA-256 values before and after.
- A successful run exits zero. Inspect en.png, action.png and zh.png for selection, month counts, event boundaries and clipping. Check empty.png, only.png, error.png and narrow.png separately.

## Manual checks

Launch the standalone executable. Choose the generated folder using the system picker. Cancel a rescan. Change the gap and verify the regroup prompt. Undo a change, save a new project, close and reopen it. Verify the folder before accepting. Export a CSV and review its private fields. Compare with the test hash lists. Try the enlarged preview, then return with Esc.

The automated driver passes paths directly to the application and exercises real WPF controls. System file pickers, system confirmation dialogs, screen readers, different monitors, camera-specific metadata quirks and other Windows versions require separate manual checks. No GitHub Actions workflow is required for this local Windows test.
