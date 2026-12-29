# LXLoopRosefinch

Repeat a difficult moment in a lesson, a movement or a spoken phrase. Set two points on a web player or a local video, fine-tune them and keep several named segments in one JSON file.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Looping a segment of the silent lake sample](docs/preview.png)

## Start with a local video

Double-click **LXLoopRosefinch.html** in a current desktop Chrome or Edge browser. Try **Start loop** on the silent 18-second sample, or **Open video** to choose a file your browser can play. No server, installer, account or network is needed.

1. Click the picture or press Play. Pause at the beginning of the passage and click **Set A**. Repeat at the end with **Set B**.
2. Drag a flag, press its arrow keys, use the 0.1 second buttons or type seconds, mm:ss.sss or h:mm:ss.sss. The range must be at least 0.25 seconds. Editing an endpoint turns the loop off.
3. **Start loop** jumps to A and repeats at B. Pause keeps the loop armed. **Stop loop** disarms it and pauses. The repeat count shows returns.
4. Give the range a name and click **Save**. Select a saved row to cue its start. Save again to add a separate entry. Undo restores the last deletion.
5. **Export JSON** before switching files, reloading or leaving. Open the corresponding media and choose **Import JSON** to append the segments. Check the match yourself.

Use **Alt + /** to find an action, Enter to focus it and Escape to return. Choose English or 简体中文 in the header. English is the default.

## Use on a web page

1. Extract **LXLoopRosefinch-Extension.zip** into a permanent folder. If using the source, use its **extension** folder directly.
2. In Chrome open `chrome://extensions`, or in Edge open `edge://extensions`. Turn on **Developer mode**, click **Load unpacked**, and choose the folder containing **manifest.json**. Only load reviewed, trusted files.
3. Open an ordinary page with a video or audio player. Play it once. Click LXLoopRosefinch in the extensions menu. Choose the player by number, duration and resolution. Refresh the list if the player appeared late.
4. Use the same controls as above. The loop can continue after you close the popup. Reopen it to stop. Export your markers before the page changes. Remove the extension from the extensions page when no longer needed.

## Scope and privacy

The extension requests **activeTab** for temporary access when invoked and **scripting** to run bundled controls in the main document's isolated world. No permanent site access, page text collection, tracking, uploads or media downloads. Only the selected element's playback is controlled. The original site can still stream content, observe normal playback and impose restrictions. Use material you have permission to play.

Markers live in memory per player. Only an explicit language choice is saved in browser local storage, separately for each interface. If storage is blocked, switching still works until reload. JSON files contain a format tag and a list of names and integer milliseconds, without media, URLs or paths. Names are user input and can be sensitive. Import accepts up to 128 KiB and 100 total entries with names up to 80 UTF-16 units. A malformed file or out-of-range entry rejects the whole import.

```json
{"format":"LXLoopRosefinch/1","markers":[{"name":"Practice","a":3500,"b":10500}]}
```

Use finite, seekable media. Supported codecs depend on the browser. Browser-internal pages, embedded frames, live streams, protected or custom players may be inaccessible. No access controls are bypassed. Timing is best effort and can drift with buffering, background throttling and player behavior. If playback fails, play once on the page, refresh the list or try a compatible local file.

## Build

Run `node build.cjs` with Node.js 22+ to rebuild the standalone file from the packaged source. No build or runtime packages are required. Run `node --test tests/core.cjs` for the built-in checks. Desktop integration checks separately use Playwright. See [the test guide](docs/testing.md). MIT, copyright 2026 xytlx.
