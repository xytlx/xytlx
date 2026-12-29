# LXCaptionBounds

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Check the same SRT subtitles in landscape, standard and portrait frames before rendering a video. Select a source line to see it over a still image, adjust the style and export one JSON report for the whole batch.

[Read in Simplified Chinese](README.zh-CN.md) · [Testing and rebuilding](docs/testing.md) · [Release notes](CHANGELOG.md)

![English interface with the original coastal background and a comparison of three output frames](docs/preview.png)

## Open the app

1. Save **LXCaptionBounds.html** from the release files. The source ZIP is for development. If you have only the source, follow the [build instructions](docs/testing.md).
2. Double-click the HTML on Windows or macOS. If it opens as text, use **Open with** and choose a recent desktop Chrome or Edge. No installation, account or server is needed. Windows was tested. macOS remains unverified.
3. The example opens in English. Choose **简体中文** for Simplified Chinese or **English** to switch back. Switching keeps your batch, preview and settings. The browser remembers an explicit choice when local storage is available.

## Check a batch

- Select **Open SRT** and choose one or more UTF-8 files with numbered cues. Each successful new batch replaces the current one. Use the file menu above the picture to change files. A failed import leaves the previous batch active. Correct any skipped files before relying on the report.
- Select an **Output frame** or a source line in **Cue checks**. The number on the button is the first physical line of caption text. The number below it is the SRT cue ID. Turn on **Issues only** to narrow the table for the current file.
- Choose **Background** to center-crop a local PNG or JPEG, or use the built-in coast. Use the return arrow beside Background to restore the coast. Type an installed font family, adjust the pixel size and outline, set box opacity and color, or change wrapping. **Reset** restores the style. **Load example** replaces the current files with the sample.
- Choose **Export report**. Open `LXCaptionBounds-report.json` from browser downloads. All loaded files and all three frames are included regardless of the table filter. The report contains file names, settings, source lines, timings, dimensions, flags and skipped-file diagnostics. It excludes caption text and pictures. Files are processed locally and originals stay unchanged.

## Read the results

| Result | Meaning | What to try |
| --- | --- | --- |
| Too wide | A rendered row is wider than the full frame. | Reduce the size or use character wrapping for long words. |
| Unsafe | The text, outline or visible box crosses a cyan edge. A row can also be too wide. | Try word wrapping. Keep the bottom inset at least as large as the safe margin. |
| Overlaps | Another cue in this file plays at the same time. One conflicting source line is shown. | Check both timestamps in your editor. Touching intervals are allowed. |

The outputs are 1920 × 1080, 1440 × 1080 and 1080 × 1920. Font size and outline stay fixed in output pixels. The safe margin uses a percentage of each axis. The bottom inset measures from the bottom of the frame to the bottom of the caption block. Each cue is previewed separately, including overlapping cues.

The JSON keys stay stable across languages. `start` and `end` are milliseconds. `source`, `lastLine`, `overlap`, `wideLines` and `unsafeLines` refer to one-based source lines. A null overlap means no collision. Width and height include the outline and visible box padding, before clipping. Check `fallback` and `fontWarning` when comparing devices.

## Scope and limits

- Use numbered, plain-text SRT blocks with a blank line between cues and timestamps such as `00:00:01,000 --> 00:00:03,250`. Style tags appear literally. Word wrapping keeps long Latin words together and allows breaks between CJK characters. Character wrapping uses grapheme boundaries. Both preserve explicit line breaks.
- Up to 20 files per batch, 2 MiB and 5,000 cues per file, 10,000 cues total. Each cue allows 60 text lines and 4,096 UTF-16 units. Use a still PNG or JPEG up to 12 MiB and 32 megapixels.
- The browser measures and paints text with local fonts. A font probe can miss some families. Missing glyphs can use a different font even when the family is detected. Text shaping, wrapping and edge pixels can differ in other players. Verify critical cases in the target player.
- Only a report is exported. To make permanent changes, edit the source separately. Close the tab to discard the batch and style. To remove the program, delete its HTML file.

[MIT License](LICENSE) · [Rights and privacy](RIGHTS.md)
