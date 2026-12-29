# LXShotMeridian

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Compare two cameras’ JPEG timestamps offline. Check whether a difference comes from a recorded UTC offset, a date boundary or a possible clock mismatch. Preview a correction against a shared scene and save a text list of photos to review. Original files stay unchanged.

![Two synthetic pictures of a pier on opposite sides of midnight, aligned by seven minutes and thirty seconds](docs/preview.png)

## Run on Windows

1. Choose **LXShotMeridian-Windows-x64.zip** for Windows x64 with .NET Framework 4.8 or later. The source archive is for building the app.
2. Right-click the ZIP, select **Extract All**, and open the extracted folder. Double-click **LXShotMeridian.exe**. There is no installer or account. The executable is unsigned. Confirm the origin and compare the downloaded ZIP with **SHA256SUMS.txt** before running it.
3. Select **Try example**, then **Align B to A**. The first example crosses midnight. **Clear** returns to an empty workspace.

English is the default. The two language buttons in the top bar switch immediately and keep your selections. Windows manages the system file dialogs.

## Compare a shoot

1. Use **Add A** and **Add B**. Select up to 500 local JPEGs per camera in each picker. A replacement replaces that side’s batch. Pick one photo in each column that shows the same instant. Hover over an available thumbnail to inspect it.
2. Choose **Display zone**. The EXIF values remain in camera time. The UTC modification time can change after copying. It never determines capture time.
3. **If offset missing** only applies to shots without an embedded offset. Choose a source zone only when you know how that camera was set for those shots. Split batches if settings changed. A repeated local time offers two offsets for that shot. A skipped time stays unknown. An asterisk indicates that zone rules can vary. The display row shows the actual offset for the date.
4. Compare the original positions on the timeline. The upper difference is B minus A. **Align B to A** pins the selected pair and adds A minus B to known B instants for preview. A white ring marks the current A time. Inspect other photos without losing the pair. **Remove alignment**, changing a source assumption or replacing a batch clears the adjustment.
5. **Export review list** saves a new UTF-8 TXT file. Choose an unused name. It lists flagged entries across both batches, the reference pair when set, and any affected B previews. A change of date or a different file timestamp is a reason to check, not proof of error. Review filenames and timestamps before sharing.

One pair can estimate a constant difference only. Matching two different moments, a drifting clock or a camera setting change can invalidate the preview. LXShotMeridian never infers a location, edits metadata or sets file times.

## Coverage and privacy

- Version 0.1.1 reads JPEG EXIF DateTimeOriginal and OffsetTimeOriginal to whole seconds. Missing, malformed or ambiguous values can prevent conversion. RAW, video, sidecars, GPS and subseconds are outside this version.
- Offset conversion uses the installed Windows time zone rules. Historical rules can vary with system updates. A numeric offset alone cannot identify a region.
- Only the selected files are used. The preview can be unavailable for large or unsupported JPEGs. The metadata scan is bounded. A preview may use the stored pixel orientation.
- No network service or telemetry. The app stores only the explicit language choice in `%LOCALAPPDATA%\LXShotMeridian\language.txt`. If storage fails, the choice lasts for the session. Clear the workspace or close the app to discard selections. To remove it, delete the extracted folder and optionally that preference. Reports remain where you saved them.

## Build and verify

Run in the source folder with 64-bit Windows PowerShell 5.1 and the system .NET Framework compiler.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXShotMeridian.exe
```

See [test coverage](docs/testing.md), [release notes](CHANGELOG.md), [rights and dependencies](RIGHTS.md) and the [MIT license](LICENSE).
