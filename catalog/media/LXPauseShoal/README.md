# LXPauseShoal

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Review quiet intervals in local recordings, listen to their surroundings and skip only the pauses you approve during playback. Export a CSV of original timestamps and decisions.

![LXPauseShoal showing a stereo waveform, four candidate pauses and the review controls](docs/preview.png)

## Open the app

1. Save **LXPauseShoal.html** from the release assets or download the raw [HTML file](LXPauseShoal.html) from this repository. Keep the `.html` extension.
2. Double-click the saved file. If it opens in an editor, use **Open with** and select a current desktop Chrome or Edge browser. No installation, account, server or network connection is needed.
3. Try **Listen ±2s** on the built-in noise example. The language switch at the top right offers English and Simplified Chinese. English is the default.

## Review recordings

- Choose **Open audio** or drop files into the window. A new batch is added to the session. Switch files with **Current recording**. Remove a file to free memory and discard its decisions. The example returns when the last recording is removed.
- Start with the automatic scan at −42 dBFS and 0.8 seconds. Adjust the sliders and choose **Find pauses**. A lower threshold or longer minimum finds fewer candidates. A rescan clears the current recording's decisions and preview history. Until then, exports use the previous scan.
- Select an interval to seek to its start. Use the timeline or its arrow keys for finer adjustment. **Listen ±2s** plays the entire original interval plus up to two seconds on each side. A completed preview unlocks **Skip** for that interval. Choose **Keep** if there is anything worth hearing.
- Marking **Skip** turns on **Skip marked**. Play from before a marked interval to hear the jump. Turn the switch off to hear the original. **Undo** restores the previous decision. The source file is never edited.
- **Export CSV** saves one UTF-8 list covering all loaded files, including those without matches. A file number distinguishes duplicate names. Rows include the filename, original start and end in seconds, duration, peak, decision, applied settings and recording length. Potential formula names get a leading apostrophe. The example is excluded when real files are loaded. Failed imports are reported separately.

## Limits and privacy

Quiet speech, breaths and deliberate pauses can fall below the threshold. This is a level detector with no speech recognition. It measures the loudest sample across decoded channels in 10 ms windows. The waveform uses a compressed display scale. The readout is the peak at the cursor. Times refer to the decoded signal, which can include codec padding.

Decoding runs in memory at 24 kHz. Format support varies by browser. Try PCM WAV if a file fails. The input limit is 256 MiB per file and the decoded batch limit is 512 MiB. Decoding may need additional memory before the size can be checked. Use shorter copies of long sessions.

Only the selected language is saved locally where supported. Closing or reloading clears the session. Export before closing or replacing the HTML. Keep the previous HTML to roll back. A CSV contains filenames, so check it before sharing.

## Source

Version 0.1.1. Extract **LXPauseShoal-Source.zip**, open its top-level folder and run `node build.cjs` with Node.js 24 to rebuild the single file. Run `node --test tests/core.cjs` for the core tests. See [Test procedures](docs/testing.md), [Release notes](CHANGELOG.md), [Rights and privacy](RIGHTS.md) and the [MIT License](LICENSE).
