# Verification

Run these commands from the extracted source in 64-bit Windows PowerShell 5.1. The compiler and WPF come from .NET Framework 4.8. No package restore or network connection is needed.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File tests/verify.ps1 -Exe bin/LXParaReedlet.exe
```

To test a packaged build, replace the argument to `-Exe` with the extracted executable path. Use a build you trust. The verifier loads that assembly into a temporary test process. A failed assertion returns a nonzero status. Optional `-Screens` takes a dedicated output directory and replaces the test PNGs there.

## Automated checks

- Split original mixed-language fixtures, including blank input, quotes, mixed fence lengths, unfinished blocks, indentation, line breaks and long Unicode strings. Compare an actual UTF-8 export with the expected passages.
- Exercise each eligible installed voice using a SAPI memory stream. Pause, check that synthesis has not finished, resume, confirm audio bytes and stop. A system with no eligible voices reports a skip for this part.
- Render the actual WPF view offscreen. Exercise buttons, selection, highlighting, resize, replay, automatic advance, completion and missing-voice navigation. Inspect English and Simplified Chinese at regular size and at 720 by 500 logical units rendered at double resolution. A smaller client area allows for window chrome.
- Start with Chinese UI culture and no preference. Switch languages in both directions during use, reopen, try an invalid preference and test unavailable storage. Use temporary files and original text. No system clipboard, user document, speaker output, microphone or volume adjustment is needed.

The test supplies text to the editor directly. It checks the export writer independently of the native file picker. It does not assess pronunciation, physical audio devices, assistive technology or operating system dialogs.

## Additional checks for 0.1.0

Windows 11 x64 build 22631, .NET Framework 4.8 or later. The regular memory tests exercised Hazel, Zira and Huihui. A separate Windows AppContainer test with zero capabilities and a private registry tested offline synthesis, pause and resume with Zira. Hazel and Huihui could not start in that restricted container. This test describes the environment used for validation and is separate from the portable verifier. It does not change host network settings.

The desktop application targets Windows. Browser and macOS testing do not apply.
