# Reproducing the checks

Use Windows x64, .NET Framework 4.8 or newer, and PowerShell. Run from the source root. No downloads are required.

```powershell
$dir = Join-Path $PWD build
./build.ps1 -Out $dir
./tests/run.ps1 -Out $dir
```

The runner references the actual built executable. It creates a fresh run directory under the output folder for language preferences, GIFs and client-area PNGs. It needs a Windows session that allows creation of a private test desktop. It never switches the user's input desktop. To test another build, put its executable in a new writable folder and pass that folder to the runner.

## Coverage

- The clock tests cover a three-second countdown, late timer callbacks, paused time, frame intervals, capture limits, clearing and cumulative GIF delay rounding. Geometry fixtures cover reversed drags, negative origins and scale factors 1, 1.25, 1.5 and 2.
- A dedicated Windows Forms window paints an animated balloon. The actual selection overlay receives a reverse drag. The tests render that window alone into a memory device context via WM_PRINT and pass the selected rectangle through the production BitBlt copy routine. The capture bar runs its countdown, pause, resume and stop. An opaque test window covers the stop button in a separate run.
- WPF checks exercise the real editor, filmstrip preview, trim, playback, speed, fixed mask, undo, save failure, retry, switching languages and reopening with valid, invalid and inaccessible preferences. The client visuals are rendered directly into PNGs. The tests never take a desktop screenshot.
- GDI+ decodes each exported image. The checks inspect GIF delays, loop metadata, every pixel under the synthetic ID mask, an exterior pixel and animation changes across a loop. Cancelling an encode must preserve an existing file byte for byte and remove the staging file.

The 0.1.0 checks ran on Windows 11 x64 build 22631 with .NET Framework 4.8.1, 2560 × 1440 at 100%. Other DPI values are geometry fixtures. The suite does not read the live desktop DC, test pointer composition or secure surfaces, automate the system Save dialog, or verify mixed-DPI physical monitors. Frame counts in the timed preview can vary with machine load. No hosted workflow is required for these local interactive tests.
