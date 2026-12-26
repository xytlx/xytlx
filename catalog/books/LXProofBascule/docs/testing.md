# Testing LXProofBascule 0.1.0

## Repeat the checks

Run these commands from the source root on Windows x64 with .NET Framework 4.8 or later, the inbox PDF renderer and 64-bit Windows PowerShell 5.1. A signed-in interactive Windows session that permits creating a private desktop is needed for the UI tests.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXProofBascule.exe
```

To test a release directly, substitute the path of the extracted executable after `-Exe`. The test script copies it to a fresh folder, checks the copy's SHA-256 and compiles a separate test driver against that exact executable. No build step is needed for this check. The optional `-Output` argument sets the parent of the new test folder. The default is a temporary directory. The script prints the evidence location and exits with a nonzero status on failure.

The driver creates a private Windows desktop without switching to it. A child sets process-local test folders, launches and closes the actual EXE, then exercises the public WPF view from the same assembly. It supplies file paths through delegates instead of operating system file dialogs. It raises button events, selects rows and captures actual WPF controls as PNGs. No desktop captures, clipboard data or personal files are used. Remove the generated evidence directory after inspecting it.

## Coverage and observations

Tested on Windows 11 x64 build 22631, .NET Framework 4.8.1, Windows PowerShell 5.1. The application targets .NET Framework 4.8. There was no test on Windows 10, macOS or other platforms.

- Synthetic PDFs exercise insertion, deletion, replacement, identical pages, a forced pair and monotone coverage. The checks inspect pixel counts, full-page export dimensions, file preservation, overwrite refusal, retry and recovery from a missing input.
- Size, page count, invalid format and visible protection, script and external-action markers have rejection cases. A separate local exercise used generated encrypted PDFs with and without an opening password. Both were rejected. Another generated text-heavy 18-to-19-page comparison matched 17 unchanged pages, inserted B 7 and detected the change at A 10 / B 11. These extra fixtures are outside the test driver.
- English first launch in a Chinese UI culture, both language directions, session state, preference reload, invalid preferences, unavailable storage, cancellation during loading, reset to automatic pairing and an all-identical result are checked.
- The driver renders standard windows and a 720 × 500 logical client area at 192 dpi (1,440 × 1,000 output). It checks button bounds, available rail width, tile placement and single-line text widths. This is an equivalent client-area rendering. It does not certify physical display scaling, screen readers, Windows dialogs or all system themes.

## Insert-and-replace comparison

The built-in exercise creates six original pages. B inserts a new plate at position 2 and substitutes one image on original page 4, now position 5. The correct mapping in one-based page numbers is 1→1, gap→2, 2→3, 3→4, 4→5, 5→6, 6→7.

To reproduce the separate baseline, use the generated A.pdf and B.pdf in the evidence directory. The independent comparator is not bundled or required. With the Windows build of diff-pdf 0.6.0 available locally, run in that directory:

```text
diff-pdf.exe --verbose --output-diff=result.pdf A.pdf B.pdf
```

| Measurement on the same two files | Positions flagged in B | Unchanged B pages flagged |
| --- | --- | --- |
| diff-pdf 0.6.0 | 2, 3, 4, 5, 6, 7 | 4 |
| LXProofBascule 0.1.0 | 2, 5 | 0 |

The baseline printed zero-based indices 1–6, reported six differing positions out of seven and exited with status 1. Its backend also warned about the missing counterpart at the end. B 7 is counted as a false alarm because its content is unchanged from A 6. Excluding the unpaired final position yields three false alarms versus zero on the overlapping positions. These numbers measure the review work after insertion for this fixture. They do not estimate general detection accuracy or a failure of the baseline's positional comparison contract.

## Boundaries

The matcher uses thumbnail color distances and equal-render fingerprints in an ordered alignment. Manual pairing partitions the sequence around a single fixed pair. Repeated pages can have several plausible matches. A size difference counts even if a fitted page looks similar. Pixel colors identify darker content or a color change, without assigning editorial intent. See the [user guide](../README.md) for input and memory limits.
