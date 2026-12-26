# Build and verification

Use Windows x64 with .NET Framework 4.8 or later, its Framework64 C# compiler, Windows PowerShell 5.1 and the WPF assemblies. Start at the source root. No package manager or network step is required.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXTypeLoupe.exe
```

The build produces a single executable and an intermediate icon in `bin`. The icon is embedded. Only the executable, QuickStart.txt and LICENSE belong in the portable ZIP. The Framework compiler assigns a new module identifier to a rebuild, so compare source content and behavior when rebuilding. Use SHA256SUMS.txt for the originally supplied files.

## Running the OCR checks

Only run trusted builds. For the full suite set the environment variable `LOUPE_TEST_OCR` in the current shell to the full local path of an **already installed, trusted** Tesseract 5 executable named `tesseract.exe`. Both `eng.traineddata` and `chi_sim.traineddata` must be in its adjacent `tessdata` folder. This parameter authorizes the test to run that executable. It is never inferred from PATH. For comparable synthetic images, install the system's Chinese font support before testing on another machine.

```powershell
if (-not $env:LOUPE_TEST_OCR) { throw 'Specify your trusted local engine first.' }
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXTypeLoupe.exe -OcrExe "$env:LOUPE_TEST_OCR"
```

To test an extracted release, replace the path after `-Exe` with that executable's path. Optional `-EvidenceDir` takes an existing, dedicated folder. It receives a report and WPF view images, overwriting matching names. Without `-OcrExe` the script skips real OCR and timing while retaining isolated startup, core and manual UI checks.

## What is exercised

- A unique Windows desktop is created without switching desktops. An isolated copy of the supplied executable must open and close its own window. The harness then hosts the same assembly's WPF window on that desktop. It uses private preferences and synthetic files, raises control events and renders the client area with RenderTargetBitmap. No screen capture or live clipboard operation is used.
- Tests cover coordinate conversion, reversed and bounded selection, TSV geometry, bad images, JPEG and BMP decoding, unsafe engine paths, missing language data, manual entry and UTF-8 output. They confirm English startup in a Chinese UI culture, switching while editing, relaunch preference, invalid values, an unwritable preference location and a 720 × 500 logical window rendered at double density. Window chrome is outside the captured client area.
- With the external engine, the suite checks mixed Chinese and English, numbers, pale lettering, cancellation, consecutive real crops, row focus, character replacement, returning to previous regions and combined output. A memory delegate verifies exactly what would be copied. The standard Windows clipboard, native file and confirmation dialogs, physical mouse movement and assistive technology are separate manual checks. Tests do not require access to personal images.

## Timing experiment

The comparison runs the same external Tesseract 5 installation and page segmentation mode 6 on three generated images. The baseline takes the engine's default plain text. The application uses cropped TSV line boxes, normalizes adjacent Chinese glyph spacing and stretches grayscale contrast on low-contrast crops. Both inputs and ground truth receive the same trimming, line-ending and repeated-space normalization.

For each result the harness prepares a minimum sequence of one-character edits. It times only replay of the corrections to identical ground truth in the same WPF TextBox, alternating order across 31 paired rounds after six warm-ups. It checks the final text and requires a reduction in both edit count and median aggregate replay time. Another font or engine can change the result, including a tie. In that case the check reports failure.

On Windows 11 x64 with Tesseract 5.5.6, the mixed sample needed two edits in the baseline and one with the application. An extra blank line accounted for the difference. Both results confused a zero with O. The numeric and pale samples needed zero edits on either path. This small regression fixture measures automated editing work. It cannot establish human proofreading speed, recognition latency, or general accuracy. It does not run a screen-capture utility.

## Manual checks for maintainers

Open the extracted application with a synthetic image. Verify the program path before confirming a trusted engine. Drag in both directions, zoom and move the selection with the keyboard. Compare each highlighted line with the enlarged original. Check that an edited area survives another recognition request and a language switch. Try a missing model and a read-only destination, then recover using manual entry or a different output path. Review the saved file before closing.
