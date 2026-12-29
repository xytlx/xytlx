# LXMaskPlover

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Cover marked spoilers or chosen topics on a web page, then reveal just the passage you want. You can rehearse the same rules offline without granting access to a tab.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Offline reader with four covered passages in a fictional story](docs/preview.png)

## Try it offline

Double-click **LXMaskPlover.html** in a current desktop Chrome or Edge browser. No server, account or runtime installation is required. Choose **Reveal** on the sample, then **Cover**. Select **Paste or open text** to enter your own passage or open a UTF-8 text file. Choose **Read with masks**. A blank line separates paragraphs. Change the example keyword if it does not suit your text.

**Export rules** downloads a JSON file containing version, tag switch, scope and keywords only. **Import rules** loads a file for review. Select **Apply masks** to use it. This file does not operate on other tabs. The illustrated **Install extension** guide explains the separate browser component.

## Use on web pages

1. Extract **LXMaskPlover-Extension.zip** into a permanent folder. For a source checkout, use the **extension** folder instead.
2. In desktop Chrome go to `chrome://extensions`. In desktop Edge go to `edge://extensions`. Enable **Developer mode**, choose **Load unpacked**, and select the folder with **manifest.json** at its root. Keep that folder in place. Pin LXMaskPlover from the browser's extensions menu. Managed browsers may restrict unpacked extensions.
3. Open a regular HTTP or HTTPS page and click the LXMaskPlover toolbar icon. Keep **Spoiler tags** on for `>!…!<` and `||…||`. Enter literal keywords one per line, or copy the contents of an exported JSON file and paste them into **Keywords**. Choose **Matches only** or **Whole paragraph**, then **Apply masks**. Click back into the page to dismiss the popup.
4. Use **Tab**, then **Enter** or **Space**, or click the button at a passage to reveal or cover it. **Pause** temporarily shows every passage. **Resume** returns to previous choices. **Cover all** closes everything. **Restore page** removes the masks and reading bar. Refreshing a page also resets it. Reapply after more content loads.

The initial language is English. Switch between English and 简体中文 manually. Existing input and the selected story stay intact. Load the sample again for the other language's story.

## Matching and limits

- Paired, nonempty tags use the next closing delimiter of the same kind. Unclosed tags are ignored. Nesting and escaping are not parsed. Opening a passage shows the original text, including delimiters. Case-insensitive keywords match substrings, including punctuation. Overlaps merge, adjacent matches stay separate.
- A phrase may span ordinary inline formatting and a single line break (use a space in the phrase). On a page, each contiguous eligible text run within a block is treated as a paragraph. Links, forms, editable regions, controls, hidden elements and code are boundaries. The tool skips frames and does not enter shadow roots. A paragraph containing a link can have multiple runs. It cannot cover images, videos, canvas text, page metadata or browser-internal pages.
- Up to 80 keywords of 120 UTF-16 units each, 4,096 total including line breaks. The offline reader accepts up to 100,000 units and 3,000 paragraphs. Page scans stop at 300,000 eligible units, 16,000 visited nodes, depth 160, 20,000 candidate hits per run or 400 covers. Use a shorter passage or narrower rules if a scan is refused.
- A scan is a one-time operation after a click. It cannot prevent a first glimpse. Sites that rewrite their text or apply unusual styles may remove, move or obscure the controls. Refresh to recover. This is a reading aid. The underlying content may still be available to the site, other scripts, search, or assistive technology. Do not use it to protect secrets.

## Permissions and privacy

**activeTab** supplies temporary access to the page you invoke from the toolbar. **scripting** runs the packaged reader in that tab's isolated main frame. Only the active tab ID is queried. There is no persistent host access, tabs permission, background worker, default shortcut, network service, tracking, account action or page submission.

The extension modifies the shared page DOM. Sites can observe those changes. Text, positions and temporary rules stay in the active reading session. The popup uses extension-origin local storage for explicit language choices. If you check **Remember these rules on this device**, it saves the current rules and updates them on subsequent successful applications. Uncheck to remove the saved copy. Stored phrases and exported JSON are plain text. The offline file remembers only an explicit language choice in its own browser storage, which may depend on file location. If storage is blocked, the session still works. Text drafts are lost on reload. The program never writes to an input file.

## Rebuild and remove

Version 0.1.1 is the first release. **LXMaskPlover-Source.zip** contains the source, tests and preview. With Node.js 20+ run `node build.cjs` in its extracted root to rebuild the HTML from the bundled sources. Run `node --test tests/core.cjs` for the dependency-free checks. See [testing](docs/testing.md) for browser tests. **SHA256SUMS.txt** covers all three deliverables. Compare SHA-256 values before use.

To remove the extension, restore or refresh open pages, then remove LXMaskPlover in the extensions manager. Keep exported rules separately if needed. For an update, retain a copy of the previous folder, load the new folder and refresh affected tabs. To roll back, remove the new installation and load the earlier copy. Browser preferences can differ across installations.

[MIT](LICENSE) · Copyright 2026 xytlx
