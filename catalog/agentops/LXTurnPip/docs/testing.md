# Verification of 0.1.0

On 2026-12-26, the Windows 11 x64 run (build 22631, Windows PowerShell STA, .NET Framework 4.x compiler) passed 257 assertions with synthetic inputs. No live integration or physical speaker test was performed. The tests cannot establish audibility, client support, behavior on other operating systems, or full accessibility conformance.

Run from the extracted source root. For a binary check, omit the build and pass the full path of the extracted executable to `-Exe`.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy RemoteSigned -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy RemoteSigned -File .\tests\verify.ps1 -Exe .\LXTurnPip.exe
```

The policy option applies to that child process. Tests use `LXTURNPIP_HOME` under a fresh temporary directory. They leave that small synthetic profile for inspection. `LXTURNPIP_AUDIO=memory` renders PCM without calling Windows playback. The value `unavailable` models a failed device. Do not set either variable globally.

- The CLI is launched as real child processes with a single JSON argument. Checks include unknown and malformed events, nested fields, escaped keys, language overrides, ignored text, output privacy, absent IDs, independent turns, six simultaneous deliveries (one reservation), expiration, damaged storage and isolation of dry runs.
- Rule and waveform checks cover day and overnight boundaries, mute, zero, 240 ms mono PCM at 48 kHz, peak scaling and unavailable playback. WPF preview and the one-shot command share sound generation.
- The verifier loads the actual EXE, instantiates its WPF window offscreen, invokes native automation peers and runs the WPF application loop. It checks English fallback under a Chinese UI culture, live switching with edits intact, reopen, persistence errors, quiet previews, interval validation, recovery, simulation, the manual snippet, tab traversal and control names.
- WPF rendering at 100%, 125% and 200% includes a compact scrollable window. These are render-target scales, not physical monitor tests. Pass `-Screens` with an existing output folder to capture English, simulation and Chinese views. The public preview is the English WPF client area.

For a manual check, double-click the EXE. Select Repeat and Simulate with quiet hours off, a positive volume, mute off and an interval of 15. Expect a silent repeat warning. Enter 24:05, save, correct to 22:00 and save again. Switch languages and reopen. Use Play cue only if sound is appropriate. For host integration follow the manual setup instructions in the README. No client configuration, real messages or desktop settings are needed for automated tests.
