# LXPointerLoomer

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Move through a long page with a mouse gesture, then draw left to return to where you were reading. Learn the five actions offline or enable them for one web document in Chrome or Edge.

[简体中文](README.zh-CN.md) · [Test coverage](docs/testing.md) · [MIT](LICENSE)

![The offline studio with the page bottom gesture selected](docs/preview.png)

## Try it in a minute

1. Double-click **LXPointerLoomer.html**. It runs by itself in a modern desktop browser. No installation, server, account or internet connection is required.
2. In the practice pad, hold **Alt** (Option on a Mac keyboard) and drag with the left button **right, then down**. Release the button before the key. The test page moves to the end. Hold Alt and drag left to return.
3. Choose another row for its guide. **Replay** illustrates the path. Use **Run** for the same action without dragging. **Use my text** accepts up to 50,000 characters as plain text. Restoring the sample resets the practice history.

## Use on a webpage

1. Extract **LXPointerLoomer-Extension.zip** to a folder you intend to keep.
2. Open `chrome://extensions` or `edge://extensions`. Turn on **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Managed browsers may prevent this.
3. On an ordinary HTTP or HTTPS page open the toolbar extension, choose **Enable on this page** and dismiss the popup. Draw over a non-interactive area. The bottom corner shows the recognized action. **Esc** cancels a stroke. For keyboard control use Tab and Enter or Space on the action rows in the enabled popup.
4. Use the × in the page badge or **Turn off on this page**. Closing the popup alone leaves the document enabled. Reloading or leaving the document ends the session. Use the browser's extensions page to remove the extension. Refresh any open test page after uninstalling.

The offline file and the popup keep separate preferences. To transfer a map, **Export settings**, then use **Import** in the other tool. Select that JSON file or paste its contents. Changing a setting applies it to this session and stores the default for future sessions. Already enabled documents keep their own maps.

| Default path | Action |
| --- | --- |
| ↑ / ↓ | Move up / down by 80% of the viewport |
| → ↑ / → ↓ | Go to the top / bottom |
| ← | Restore the last saved scroll position, up to 32 moves |

Use a pencil button to assign 1–4 cardinal directions. Each turn needs a new direction. Duplicate sequences are rejected. A short path can start a longer one because the final match happens on release. Adjust **Minimum distance** per segment from 12 to 96 CSS pixels (default 32). Increase it if small movements cause unwanted turns. Choose Shift if Alt is reserved by your system. Right-click and ordinary selection are left alone. Avoid interactive controls and forms. Sites can handle modified drags themselves.

## Boundaries and privacy

- Desktop mouse or pen with a modifier key. Only the main document scrolls. Nested views, embedded frames, browser pages, stores and PDF viewers are outside the supported scope. Content changes and scroll snapping can affect return positions. Single-page navigation can keep the same document enabled.
- The Manifest V3 popup uses **activeTab** for temporary access after invocation and **scripting** for the bundled controller on explicit enable. No permanent host access, background worker or page-wide auto-start. The controller checks pointer targets, modifier keys, viewport size and scroll offsets. It does not extract page text, credentials or form values. No arbitrary code, URL, link or automatic click actions.
- No network calls, analytics or cloud sync. Only the chosen language and validated settings are stored locally. First launch and invalid language use English. Switch manually between English and 简体中文. Storage restrictions can make preferences temporary. Pasted practice text and the position stack stay in memory. JSON exports contain only the schema version, key, threshold and five paths.
- This is the first release, 0.1.1. Keep a settings export before changing versions. Use Reset to restore the built-in paths, key and threshold.

## Build and verify

The source archive contains the complete app and unpacked extension. Run `node build.cjs` from the source root with Node.js 20 or later. This rebuilds the HTML and popup assets from local files using only built-in modules. Static icons, license and manifest are already in `extension/`. Run `node --test tests/core.cjs` without dependencies. See [browser tests](docs/testing.md) for the separate Playwright requirements. See [rights](RIGHTS.md) for attribution and compatibility.
