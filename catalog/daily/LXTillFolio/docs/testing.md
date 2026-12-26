# Verification and scope

## Run the checks

Use 64-bit Windows PowerShell 5.1 with the installed .NET Framework 4.8
compiler. Start at the source root. Both scripts work without package
downloads. The application target is `bin\LXTillFolio.exe`. To test an
extracted release, pass its EXE instead.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXTillFolio.exe
```

For real OCR and the paced comparison, set a full path when prompted. Only
use a trusted installation with both English and Simplified Chinese data
in its adjacent tessdata directory. The optional test actually runs it.

```powershell
$engine = Read-Host 'Absolute path to your trusted local Tesseract 5 executable'
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXTillFolio.exe -OcrExe $engine -Benchmark
```

Add `-Screens` with an empty output directory to capture the real WPF
content without a desktop or title bar. Existing same-name PNG files in that
directory are replaced. Without `-OcrExe` the tests use synthetic TSV input and
explicitly skip the external engine and timing. Without `-Benchmark` any
reported durations measure unpaced automation overhead only.

## What is exercised

- The test assembly loads the designated EXE and uses a disposable preference
  path. It creates synthetic images and CSV files in a fresh temporary folder.
  No receipt archive, desktop interaction, clipboard or user settings are needed.
- Parser cases cover signed amounts, missing or unreliable confidence,
  wrapped names, quantity and price, mismatched totals, invalid geometry,
  line limits, malformed numbers and damaged images. JPEG and PNG are tested.
- Real WPF controls render offscreen in English and Simplified Chinese.
  Checks cover first launch, persistence, invalid and unwritable settings,
  image selection, zoom, review, edits, deletion, undo, total differences,
  formula-like labels, existing-file protection and reading exported rows.
  A 720 × 500 surface at 2× produces 1440 × 1000 pixels. A smaller 696 × 424
  content area reserves space for window chrome. These are offscreen tests,
  not a physical display or screen reader certification.
- The application entry point was also opened and closed on a private Windows
  desktop. Native file pickers, approval dialogs and assistive technology
  were not driven end to end. Windows 11 x64 with .NET Framework 4.8.1 was
  tested. No macOS or other Windows versions were tested.

## Paired synthetic replay

One local run with Tesseract 5.5.6, both language packs and generated English
images produced the following elapsed times. The four receipts contain three
items each. The two paths open the same files, populate the actual controls,
confirm rows, check the total and write CSV. Each path starts with a fresh
desk. The OCR path includes version checking, recognition and correction of
differences from the known fixture. The stopwatch stops after the write.

| Fixture | Typed replay (s) | OCR replay (s) | Raw OCR field differences |
| --- | ---: | ---: | ---: |
| Discount and quantity | 6.668 | 3.274 | 0 |
| Return | 6.488 | 3.157 | 0 |
| Blurred amount | 6.099 | 3.787 | 1 |
| Wrapped item | 7.642 | 2.772 | 0 |
| Total | 26.897 | 12.990 | 1 |

The script requests 80 ms per character or field clear, 180 ms per manual
line addition, 350 ms per line check and 300 ms for the total. It also
allows 900 ms per receipt to approve a previously located engine. Timer
resolution and system load affect actual waits. It entered 206 characters
manually versus five character or clear operations after scanning. File
dialogs, first-time engine setup and real human reading are excluded.

Raw OCR differed in one of 52 fields (1.92%, or one of 30 nonempty fields).
The blurred 3.10 became 3.16. The four fields for each item include optional
quantity and unit price, plus one printed total per receipt. After scripted
correction both paths had 0/52 errors against the fixture, comparing exported
fields and the on-screen total. These are scripted results with known answers.
They do not measure a person's error rate. A separate Chinese sample had an
incorrect item name despite matching totals. A damaged total in another sample
required manual entry.

The replay gate requires shorter total elapsed time with OCR and zero final
errors. It passed on this run. Slower hardware, first-time setup, layout
changes, different models or additional corrections can reverse the result.
Automated entry without any typing delays is faster than OCR on these images.
No user study or real shopping photos were used. No claim of general speed
or accuracy follows from these fixtures.
