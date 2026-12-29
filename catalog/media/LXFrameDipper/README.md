# LXFrameDipper

[简体中文](README.zh-CN.md) · Version 0.1.0 · Windows x64

Record part of one display and turn a short interaction into a looping GIF for a bug report. Review frames, trim the ends, change playback speed and cover private details before exporting.

## Start

Open **LXFrameDipper.exe** on Windows 10 (1703 or later) or Windows 11 with .NET Framework 4.8 or later. Use the executable for normal use. The source ZIP is for rebuilding. No installation, administrator access or account is required. The executable is unsigned. Verify its source and compare its SHA-256 with the supplied manifest.

1. Pick a target frame rate and click **Select region**. Drag within one display. Leave room outside the selection for the stop bar. Releasing the mouse starts a three-second countdown.
2. Perform the interaction. Use **Pause**, **Resume** and **Stop** on the bar. **Discard** clears the new recording. If the center of the stop button becomes inaccessible, recording ends.
3. Scrub the filmstrip or step one frame at a time. Set the first and last frames with **Set start** and **Set end**. Both are included. **Reset** restores the entire range.
4. Set the speed. Choose **Add mask** and drag a rectangle over a detail. Repeat as needed. **Undo mask** removes the latest rectangle. Play the selection and check every frame. Choose **Export GIF** and a local filename ending in .gif.

The time beneath the dimensions is the duration of the edited selection. The timeline and frame delay show source timing. The frame rate is a target. Slow systems may skip samples. GIF delays use 10 ms units with a 20 ms minimum. Each frame has at most 256 colors. Different players may adjust delays.

## Keyboard

| Task | Keys |
| --- | --- |
| Move a selection or mask | Arrow keys. Hold Shift to resize and Ctrl for larger steps |
| Confirm or cancel | Enter or Esc. Esc also stops recording while the bar has focus |
| Previous or next frame | Left or Right |
| Mark first or last frame | I or O |
| Jump to range limits | Home or End |
| Play or pause | Space |
| Undo mask, export, help | Ctrl+Z, Ctrl+S, F1 |

## Limits and privacy

- The selection stays at fixed screen coordinates. Anything that crosses it, including notifications and the pointer, may appear. Use only material you have permission to share. Avoid protected, exclusive fullscreen and secure desktop surfaces.
- One region must fit a single monitor. Each side must be 16–8192 pixels, with at most 2,073,600 pixels total. A clip stops at 600 frames or the number that fits in 384 MiB of raw pixels, whichever comes first. At 720 × 400 this allows 349 frames. At 1920 × 1080 it allows 48 frames, if there is room for the bar. A smaller region records longer. Previews and encoding use additional memory.
- Masks stay fixed across all frames. Check moving text and objects. The editor keeps the originals in memory so masks can be undone. Only the selected frames with masks applied enter the GIF encoder. Closing or replacing the clip discards the in-memory recording. There is no project recovery.
- No microphone, background service, uploads or telemetry. Export stages a temporary file in the selected folder and replaces an existing GIF only after a successful encode. Normal cancellation removes the stage. An abrupt shutdown can leave a temporary file. Choose a local folder outside sync services if privacy matters.
- First launch uses English. Switch between English and 简体中文 in the header. Only the chosen language is stored under Local App Data in the LXFrameDipper folder. Missing or invalid preferences use English. If storage fails, switching still works for the session. Windows dialogs may use the system language.

## Build and test

From the extracted source root, use PowerShell on Windows x64.

```powershell
./build.ps1
./tests/run.ps1 -Out (Join-Path $PWD build)
```

See [testing](docs/testing.md), [rights and dependencies](RIGHTS.md) and the [MIT license](LICENSE). This is the first release. To remove the app, close it and delete the executable. Its language file is optional. Saved GIFs remain where you placed them.
