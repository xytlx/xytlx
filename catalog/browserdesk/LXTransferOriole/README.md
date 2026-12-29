# LXTransferOriole

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[简体中文](README.zh-CN.md) · 0.1.1 · MIT

Check active downloads in one click, pause or resume a single file and close the shelf without keeping a log. An independent offline viewer turns copied readings into a speed chart, estimated time left and interruption markers.

![Offline review of four sample downloads](docs/preview.png)

## Use live controls

1. Extract **LXTransferOriole-Extension.zip** into a folder you can keep. From source, use the **extension** folder directly.
2. Open `chrome://extensions` or `edge://extensions` in desktop Chrome or Edge. Enable Developer mode, choose **Load unpacked**, then select the folder containing **manifest.json**. A managed browser may block unpacked extensions.
3. Pin the bird icon. Click it during a download and choose **Pause** or **Resume** on the desired row. Close the popup to discard the view. A paused file stays paused until you resume it.

Only active items and items observed during this opening are shown. Completed or interrupted items disappear on reopening. Safe, active transfers are checked again before an action. Resuming also requires the browser to report that it is possible. Use the browser's own download manager for warnings, interruptions or unavailable actions. A striped bar means the total size is unknown. The extension cannot replace the system download bar or remain pinned open.

## Review offline

Double-click **LXTransferOriole.html** to explore four labeled samples, with no installation, server or internet connection. Pick a row and use the timeline, arrow keys or **Inspect** to review an interruption. The left column shows the latest values. The right side shows the selected instant. Replay advances one sample at a time.

To inspect your own data, leave the shelf open for several seconds. Use **Export snapshot → Copy JSON**, then **Import JSON** in the viewer. Paste and choose **Analyze**, or select a local JSON file. If copying is blocked, select the snapshot text and press Ctrl+C or ⌘C. A snapshot is text and never starts a new download. The viewer cannot operate browser downloads.

The viewer accepts the exported `{"tasks":[{"samples":[...]}]}` format or a flat array. For example, this transfer reaches 50% at 2 KiB/s with one second left.

```json
[
  {"name":"Example","ms":0,"bytes":0,"total":4096},
  {"name":"Example","ms":1000,"bytes":2048,"total":4096}
]
```

- Group flat rows by optional `name` (up to 256 characters). Within a transfer, use strictly increasing, nonnegative integer milliseconds and nonnegative cumulative bytes. Omit `total` for unknown size. Otherwise use a positive integer no smaller than the received bytes. Use safe integers.
- Optional `state` is `active` by default. Other values are `paused`, `interrupted`, `review` and `complete`. A known total must match completed bytes. The viewer accepts up to 2 MiB, 100 transfers and 10,000 readings overall.
- Speed uses the most recent valid interval. The estimate divides remaining bytes by that speed, rounded up to seconds. Missing information is shown as a dash. Reported interruptions, decreases in cumulative bytes and at least five seconds of unchanged active readings are counted. Pauses are excluded. Sampling can miss short events. A stall is an indication, not a diagnosis.

## Access and privacy

**downloads** is the only permission. It grants browser-level access across the current regular profile, including sensitive metadata. LXTransferOriole requests active items and checks individual observed IDs. It shows base names, hides full paths and URLs, and has no background worker, content scripts, host permissions or outbound requests. It never starts, cancels, removes or opens downloads. Closing the popup leaves browser history and files intact.

The shelf shows up to 100 transfers and retains up to 100 readings per transfer in memory. Export contains only relative milliseconds, byte counts, totals and states grouped by transfer. Timing and sizes may still be identifying. Clipboard contents or files you save remain under your control. The viewer reads only what you choose or paste.

English is the default. Select **简体中文** or **English** in either interface. Only the explicit language choice is stored locally, independently for the extension and the HTML file. Invalid or unavailable storage falls back to English. Remove the extension through the extensions page to stop using it.

## Build and tests

Use current desktop Chrome or Edge. No production dependencies. Node.js 20+ with built-in modules can reproduce the HTML and run the core tests from the source root.

```sh
node build.cjs
node --test tests/core.cjs
```

See [test evidence and browser commands](docs/testing.md) and [rights](RIGHTS.md).
