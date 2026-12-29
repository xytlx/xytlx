# LXFocusPrism 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Read an article or a selected passage in a quiet local tab and go back to the original page without losing your place. The separate offline file also works with plain text, without installing the extension.

[简体中文](README.zh-CN.md) · [Test record](docs/testing.md) · [Rights](RIGHTS.md)

![Reader with the original sample article](docs/preview.png)

## Start with a file

Double-click **LXFocusPrism.html** in a current desktop Chrome or Edge. Try a heading in Contents, select a passage and choose **Read selection**, then **Full text**. Choose **Open text** to paste text and start reading or pick a UTF-8 `.txt` file. Choosing a file opens it immediately. An invalid file leaves your previous text intact. The book illustration belongs only to the sample.

The file accepts lines of plain text, with optional # through ###### headings, hyphen or numbered lists and code fenced with three backticks. A file may be up to 1 MiB. Inputs are limited to one million UTF-16 code units and 8,000 blocks. HTML stays literal. The offline file cannot inspect another tab.

## Read a website

1. Extract **LXFocusPrism-Extension.zip**. Keep the folder with `manifest.json`. The **Extension setup** button in the offline file shows the steps.
2. Enter `chrome://extensions` or `edge://extensions` in the address bar. If local policy permits, enable **Developer mode**, click **Load unpacked** and choose that folder. Pin the book icon if desired.
3. Open a regular HTTP or HTTPS article. Optionally select a passage. Click the book icon or press **Alt + Shift + L**. To go back, use the same action in the reader, **Back to page**, or **Esc**. If the browser has assigned the shortcut elsewhere, set your own under Extensions → Keyboard shortcuts. A managed browser may disallow unpacked extensions.

The original tab stays open. If the source tab is closed, you can finish reading the copy. A reload discards it. Open the reader again from the source page to refresh. Remove the extension through the extensions manager. For updates, keep the old folder as a backup and reload the chosen version there. This is the first release and has no data migration.

## Reading and privacy

- Click an outline entry to move between sections. Choose serif, sans serif or monospace. Adjust size, spacing and maximum width with sliders or arrow keys, switch Paper/Night and reset the style. On narrow desktop windows the outline and settings fold above the article. Reading time is an estimate.
- English on first use. Choose **简体中文** or **English** at any time. Only the explicit language preference is saved to local storage, independently for the file and extension. If unavailable, language still works for the current view. Style changes last for that view. The app never translates user text.
- The MV3 extension uses **activeTab** for a temporary user-initiated grant and **scripting** for one isolated text extraction in the top frame. No always-on site permissions, browsing history access, telemetry, prefetch, account or remote code. The page you opened can still use its own network connection. The reader never follows links. Its URL contains an opaque one-use identifier. Text is passed in memory, without writing the article to storage.
- Read only material you are entitled to view. The reader avoids forms, hidden regions, navigation, ads and common access overlays using heuristics. It cannot validate entitlements, guarantee every layout or restore content missing from the source. It does not dismiss prompts, unlock pages or request another copy. For a poor result, select a visible passage outside controls and try again. Internal pages, local files, other frames, shadow trees, scans and PDFs are outside the extension's scope. Large or highly dynamic pages may require a shorter selection. Use **Open text** for plain text files.

## Source and verification

Use a current desktop browser with MV3 and the Chromium 116+ contexts API. No runtime dependencies. From the extracted source root, `node build.cjs` rebuilds LXFocusPrism.html from local files using only Node built-ins. The extension runs directly from `extension/`. Run `node --test tests/core.cjs` with Node 20+ and see the [browser test instructions](docs/testing.md). The source ZIP is for development. SHA256SUMS.txt lists the three local release artifacts. MIT © 2026 xytlx.
