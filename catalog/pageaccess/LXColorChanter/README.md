# LXColorChanter

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[简体中文](README.zh-CN.md)

Read plain code in posts with syntax colors and line numbers while keeping the original page intact. Use a temporary reader on a web page, or paste multiple snippets into the offline studio and save a static HTML copy.

![Offline studio showing a sample post beside a highlighted JavaScript block](docs/preview.png)

## Start in seconds

Double-click **LXColorChanter.html** in a current desktop Chrome or Edge browser. Select a block in the sample, then replace the source with your own text or choose **Open file**. Highlighting updates as you type. Nothing needs to be installed for this mode.

- Without fences, the whole input is one snippet. For multiple blocks, put three backticks or tildes on their own line before and after each snippet. You can add a language to the opening fence, as below.
- Select **Auto** or override the language for each block. Adjust size (12–28 px), line numbers, wrapping and contrast. **Copy code** copies just the active block. If clipboard access fails, select and copy the text manually.
- **Export HTML** downloads all detected blocks with your current settings. The file has no scripts or external resources. Prose outside fences and the fence markers are omitted. Check the result for sensitive text before sharing. Save your original separately before closing or reloading.

~~~text
```js
const count = 12; // clear frames
```

```python
print("ready")
```
~~~

## Read a web page

1. Extract **LXColorChanter-Extension.zip** to a folder you can keep. With the source archive, use the existing `extension` folder.
2. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode** and choose **Load unpacked**. Select the folder that directly contains `manifest.json`.
3. Open an ordinary HTTP or HTTPS post. Click **LXColorChanter** in Extensions. The reader scans the top document once. Switch blocks, move the panel to the opposite side or expand it. Use **Close** to remove it. With focus inside, Escape exits expansion first, then closes the panel. Click the extension again to rescan after more posts load.

A **!** badge means the page could not be read. Switch from protected browser pages or stores to a regular web page. If the site uses embedded frames, images, an editor or unusual markup, copy the text into the offline studio instead. Remove the extension from the browser’s extension manager to uninstall it. Close or reload any open readers.

## Data and limits

The Manifest V3 extension has three permissions. `activeTab` temporarily authorizes the clicked tab. `scripting` runs the bundled reader in the isolated world. `storage` saves an explicit interface language choice locally. There are no permanent host grants, automatic content scripts, shortcut bindings, telemetry or service connections. The page keeps its own behavior. Its scripts may observe the added reader, so use the separate offline file for private input.

Both interfaces start in English and support Simplified Chinese. Preferences are separate. An invalid or unavailable preference falls back to English, and switching works for the session if saving fails. The tool keeps no code history. It only writes content to a download or the clipboard on your request. Input is treated as text and never executed.

The lightweight lexer recognizes JavaScript, Python and SQL. Detection and skipping previously styled blocks are heuristic. Unsupported syntax, mixed languages, regex literals and interpolation can be misclassified. Choose **Plain text** if needed. Tabs and spaces are retained, line endings normalize to LF. This is a reader, not a formatter or validator.

Input limits are 120,000 UTF-16 code units, 4,000 lines, 40 blocks and 480,000 bytes for a UTF-8 file. On pages the reader skips controls, forms, editable regions and common highlighter markup. It bounds traversal at 45,000 steps and 400,000 surrounding text units. A partial scan can miss blocks. Frames, shadow trees and content loaded later are outside that scan.

## Build and verify

Version 0.1.1 uses local HTML, CSS and JavaScript with no runtime dependencies. With Node.js 20+ run `node build.cjs` in the source root to rebuild the single HTML file. The extension is ready as supplied. Run `node --test tests/core.cjs` for dependency-free tests. [Browser checks and test coverage](docs/testing.md) include the extracted extension. [Rights](RIGHTS.md) · [MIT](LICENSE) © 2026 xytlx.
