# Build and verification

Use a Windows x64 desktop with Windows PowerShell 5.1 and .NET Framework 4.8 or later. Run from the extracted source root. No external package restore is needed.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXAlbumSatchel.exe
```

To test an extracted release, pass its executable path to `-Exe` instead. Quote paths with spaces. The build uses the installed Framework64 C# compiler and renders the project's SVG paths into the application icon. Rebuilds may differ in compiler-generated identifiers and timestamps.

## What the verifier does

- Copies the supplied executable to a fresh temporary directory and compiles a separate test runner. The runner loads that executable's actual editor, embedded markup and export logic. It supplies file selections and a temporary preference path directly. It never displays a window, interacts with the clipboard or sends desktop input.
- Generates 52 JPEGs and 48 PNGs with repeated names, EXIF orientation values 1 through 8, synthetic GPS coordinates and asymmetric corner marks. It checks orientation and GPS fields before import and compares the original file bytes after import.
- Exercises invalid input, cancellation, ordering, removal and undo, album and photo titles, escaped markup, invalid and exceeded limits, cancelled saves, unavailable destinations and existing ZIP protection. The originals are removed from the temporary fixture tree before export.
- Checks every thumbnail and screen copy for expected orientation, dimensions, filenames and absent source markers. Checks relative links, the byte inventory, the extracted total and a one-photo export.
- Starts under a Simplified Chinese culture, checks the English default, both language choices, saved and invalid preferences, blocked storage and retained work. Renders actual WPF controls offscreen at 1160 by 750 and 700 by 445 device-independent units. The smaller content area leaves room for window chrome on a 720 by 500 logical desktop.

Add `-EvidenceDirectory .\trial` to keep screenshots and the generated test ZIP in a **new** folder. Otherwise the runner removes its temporary files. The evidence is for local review only.

## Separate desktop checks

1. Extract the portable ZIP to an empty directory. Verify the version, icon and launch of the standalone executable. Check the photo picker and save dialog separately if testing Windows shell integration. Those system dialogs are outside the offscreen test.
2. Extract the generated album to a different directory with spaces and non-ASCII characters. Disconnect the browser from the network. Use a fresh desktop Chrome or Edge profile with no access to the source photos. Open the extracted `index.html` directly.
3. Confirm that all 100 thumbnails and all 100 larger images decode. Test Enter, Left, Right, Escape, focus return and wraparound. Check the language buttons, reload, invalid preferences and unavailable storage. Inspect external requests and errors.
4. Check gallery and open-photo views in both languages at a 720 by 500 viewport with a scale factor of two. Run a locally available axe-core audit on all four states. Check long titles, keyboard focus and contrast visually too.

Automated checks do not establish full accessibility compliance. A clean-profile relocation test on one computer cannot establish compatibility with another physical machine.
