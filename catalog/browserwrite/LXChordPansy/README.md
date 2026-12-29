# LXChordPansy

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Edit one ordinary web text field with letter keys. Move by word or line, cut a passage, restore it at the caret and undo a rewrite without using the system clipboard.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![English offline writing desk](docs/preview.png)

## Start with a disposable draft

Double-click **LXChordPansy.html** in a recent desktop Chrome or Edge. The offline desk starts with an editable sample. Click **Enable command keys**, press **K** to cut the rest of the line, then **Y** to restore it. **Esc** returns to typing. You can also click any action.

Use **New draft** to type or paste your own text, or **Open .txt** to read a UTF-8 text file up to 256 KiB. **Export .txt** requests a new UTF-8 download named LXChordPansy.txt. Check the browser's downloads before closing. Line endings become LF. The original file is never written. The desk cannot modify another tab.

## Use the extension on a web page

1. Unzip **LXChordPansy-Extension.zip** to a folder you can keep. The source archive also contains the identical files under `extension/`.
2. Open `chrome://extensions` or `edge://extensions`. Turn on Developer mode, choose **Load unpacked** and select the folder containing `manifest.json`. Browser or organization policy may block local extensions.
3. Click inside a non-sensitive, plain text field on an ordinary HTTP or HTTPS page. Open **LXChordPansy** from the toolbar or extensions menu. Choose **Enable command keys**. The bar appears on this page and takes keyboard focus.
4. Use the buttons or the keys below. **Esc** returns focus to the field for ordinary typing. Click **Command keys** to resume. To stop, click **Exit** or press **Esc** again from the field. Leaving the field and bar, hiding the tab or navigating away clears the session. A new field requires a new invocation.

| Key | Effect |
| --- | --- |
| A / E | Start / end of a logical line |
| B / F | Previous word start / next word end |
| K | Cut to the end of the line, or cut the newline at its end |
| W | Cut back to the previous word start |
| Y | Insert the most recent cut here, replacing a selection |
| U | Undo the last edit in this session |

K and W both cut the selection first, including across lines. A soft wrap does not start a new line. Punctuation and emoji can be separate steps. Chinese segmentation depends on the browser. While composing with an input method, finish composition before using commands. No browser-wide shortcut is registered. In the field, normal typing and site shortcuts remain available. Use **U** in command mode for this tool's undo. Native undo stacks may change after programmatic edits.

## Scope and privacy

- **activeTab** grants temporary access when the user invokes the toolbar action. **scripting** runs packaged code in the top document's isolated world for this action. There are no persistent host grants, background workers, global key bindings or external services.
- Only a focused, enabled, editable `textarea` or explicit `input type="text"` is eligible. Frames, rich editors, browser pages and protected pages are unsupported. Password fields, common credential, account, payment and verification markers and suspicious forms are rejected. Detection relies on metadata and can miss unlabeled fields or reject ordinary ones. Never enable it on sensitive data.
- The latest cut and up to 32 undo states are held in memory. Adjacent typing may be grouped. No keystroke log, draft storage, clipboard API, uploads or form submission. The page can observe its own field and input events. A site may autosave, cancel or rewrite an edit. Independent changes invalidate undo history. Use the desk if a site controls focus or ignores edits.
- English is the default. **简体中文** and **English** change the interface without translating your text. The desk and popup each remember only an explicit language choice locally. If storage is unavailable, the choice lasts until close. Browser-managed file prompts may use the system language.
- Large drafts still show line and column counts. The desk hides the paper overlay above 2,000 lines or 160,000 UTF-16 units. Export before refreshing, replacing a draft or updating. There is no autosave or recovery after exit.

## Rebuild and remove

No runtime packages, accounts or network access are needed. For development, unzip **LXChordPansy-Source.zip** and run `node build.cjs` in its project folder with Node.js 20 or newer. This rebuilds the standalone HTML from local sources using built-in modules. Run `node --test tests/core.cjs` for the core suite. See [test notes](docs/testing.md) for real browser checks and platform limits.

For an update, keep the previous folder and load the new unpacked copy after removing the old extension. To roll back, remove the new copy and load the retained one. Removing the extension or deleting the standalone HTML does not remove exported text files.
