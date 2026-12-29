# LXMediaCicada

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Watch a video with your own local subtitles. Line up the dialogue with a timing slider, jump to a line, or save a corrected copy in the offline studio. The browser extension adds a temporary overlay to one selected web video.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Offline studio showing the supplied silent sample](docs/preview.png)

## Open the offline studio

Double-click **LXMediaCicada.html** in a current desktop Chrome or Edge browser. The silent 32-second harbor film and its captions are examples. Choose **Open video**, then **Open subtitles**. Use a local video that your browser can decode, such as a supported WebM or MP4. No server, account or runtime is required.

- Click a line to jump, use the previous and next controls, or drag the playback bar. Search to narrow the list. Clear search to resume following.
- If subtitles appear too soon, use **+ 0.1** to delay them. Use **− 0.1** to advance them. The slider covers ±10 seconds in 0.05-second steps. This shifts all cues equally and does not correct gradual drift.
- **Save timed copy** starts a browser download named `name.timed.srt` or `name.timed.vtt`. Check the download before closing. Negative starts are clipped to zero and cues ending at or before zero are omitted after confirmation. If none remain, reduce the advance. The app never writes into the selected file.

## Use a web video

1. Extract **LXMediaCicada-Extension.zip** into a folder you will keep. In Chrome, open `chrome://extensions`. In Edge, open `edge://extensions`. Enable Developer mode and choose **Load unpacked**. Select the folder that directly contains `manifest.json`.
2. Open an ordinary HTTP or HTTPS video page and click **LXMediaCicada** in the browser's Extensions menu. Pick the video by its number, dimensions and duration. If the player loads later, refresh the list. Choose **Open subtitles** and select a local file.
3. Move or collapse the panel if it covers the picture. **CC** toggles the overlay. The bin removes the file. The close button removes the panel and overlay. Original tracks are untouched. Playback and seek commands affect the selected video and are not undone on close.

The extension does not save copies. Use the offline studio for export. A **!** on the action means the page is restricted or injection failed. Use a regular page. Only ordinary video elements in the top document are supported. Players inside frames or shadow trees, picture-in-picture, native full screen, protected pages and heavily customized players may not work. A live stream without a finite duration cannot be scrubbed.

## Files and privacy

Use UTF-8 `.srt` or `.vtt` with a blank line between cues, up to 2 MiB, 20,000 cues and 4,096 UTF-16 code units per cue. Use standard millisecond timestamps and a WEBVTT header for VTT. Text is displayed literally, including markup. The overlay shows up to the four latest simultaneous cues. Long text can be clipped in a small player. The list keeps all cues. Export serializes timed text, omitting original cue identifiers, styles, layout settings, notes and metadata. Other players may interpret tags differently.

The app sends no media or captions over the network. It never downloads the site video. Websites still control their own pages and network activity. Use the studio for material you do not want displayed on a site. English is the default. **English** and **简体中文** switch immediately, including the built-in example. Imported text and filenames are never translated. Each edition stores only the last explicit language choice locally if storage works.

| MV3 permission | Purpose |
| --- | --- |
| activeTab | Temporary access on the tab where you click the action |
| scripting | Run packaged controls in the top document in an isolated world |
| storage | Remember the extension language locally |

There are no host grants, background page scans or default keyboard shortcuts. To uninstall, remove the extension from the extensions page and refresh any open video pages. To update, load the new extracted folder after removing the older copy. Keep the prior folder to roll back.

## Source

Extract **LXMediaCicada-Source.zip**. In its top directory, use Node.js 20 or newer to run `node build.cjs` and `node --test tests/core.cjs`. The build uses built-in modules and produces the standalone HTML and shared extension view from the bundled files. The browser suites additionally require Playwright and installed desktop browsers. See [test instructions](docs/testing.md). Compare files with **SHA256SUMS.txt** before use.

Version 0.1.1 · [MIT](LICENSE) · Copyright 2026 xytlx
