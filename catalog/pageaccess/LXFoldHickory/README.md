# LXFoldHickory

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Fold long code blocks and nested replies in place. Open the path to one reply while other branches stay folded. Use the browser extension on a web page or double-click the offline reader to work with your own text.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![Offline reader with a fictional trail map discussion](docs/preview.png)

## Start with the offline reader

1. Double-click **LXFoldHickory.html** in a recent desktop Chrome or Edge. No installation, account, connection or server is needed. Try the sample by clicking a reply count or code heading.
2. Select **Open discussion** and paste text or choose a UTF-8 text, Markdown or saved JSON file. Click **Read discussion**. One post per line, with two spaces or one tab per reply level. An optional author ends in a colon. Use matching fences of three tildes or backticks on separate lines, with an optional short language tag on the first fence. Place the fence at the author's indentation. Code indentation is retained.
3. Adjust **Levels to keep** and **Minimum code lines**, then **Apply folds**. A root post is level 1. Both thresholds are inclusive. Zero disables that rule. Applying rules recalculates all folds. A single toggle leaves nested choices intact. Pick a post in the outline to open its ancestors. **Expand all** restores the full text.

```text
Mara: Which path avoids the river?
  Ellis: Use the ridge.
  ~~~js
  const route = ridge()
  show(route)
  ~~~
    Ana: Good in dry weather.
  Noah: Check the detour as well.
```

**Save view** downloads a local JSON file with the full source, including hidden text, the thresholds and the folded entries. Open that file in the reader to resume. Keep it private if the content is sensitive. Unsaved work ends when you close or reload the page. Input limits are 4,000,000 file bytes, 500,000 source characters (UTF-16 units), 1,500 combined posts and code blocks and 20 reply levels. A leading opening brace selects JSON import. This is a simple indentation format, not a full Markdown renderer. Large blocks use plain text.

## Use on an existing web page

1. Extract **LXFoldHickory-Extension.zip** to a folder you can keep. For a source checkout, use the **extension** folder directly.
2. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode** and select **Load unpacked**. Choose the folder containing **manifest.json**. Local loading can be restricted by browser policy.
3. On an ordinary HTTP or HTTPS discussion page, select **LXFoldHickory** from the extensions toolbar. Click **Start folding**, then dismiss the popup. Initially the page keeps two levels and folds preformatted blocks of at least ten lines.
4. Use the inline controls or **Apply folds**. Choose a target under **Jump to a branch**, then **Open ancestors only**. The target remains as it was. Use **Tab** and **Enter** or **Space** to activate buttons. Move the panel to the other side or minimize it if it covers text.
5. **Rescan** recalculates after more content loads. **Restore page** removes the controls and fold styling. A reload also ends the session, but may discard unsaved edits on the site. To uninstall, restore first and remove the extension from the browser's extensions page.

The scan looks for nested lists, nested articles and comment markup, and multiline preformatted blocks. Counts describe the page structure. The extension skips hidden and closed regions, editing controls, branches containing forms or focus and some protected layouts. Browser pages, stores and other protected pages can reject injection. Flat timelines, virtualized replies, frames, shadow trees and automatic live updates are outside scope. Scan limits are 6,000 candidates and 1,000 controls. Sites with unusual markup or styles can hide controls or misrepresent nesting. Restore and rescan after a site redraw.

## Permissions and privacy

- **activeTab** gives temporary access to the tab you invoke the extension on. It requests no permanent website access.
- **scripting** runs packaged code in the top frame on demand. The extension reads local structure, line counts and short labels and attaches temporary controls. It never submits forms, replaces the original text or sends data elsewhere. It has no background worker, broad tab access, telemetry or network service.

The two entry points default to English and offer Simplified Chinese. Only a manual language choice is kept in local storage, separately for the reader and the extension. If storage is unavailable the current interface still switches. Website folds stay in the current document. There is no site export. The offline reader only uses supplied input and its built-in example.

## Build and verify

The 0.1.1 release includes the reader, unpacked-extension archive, **LXFoldHickory-Source.zip** and **SHA256SUMS.txt**. Extract the source, run `node build.cjs` from its root to reproduce the reader, and run `node --test tests/core.cjs` for dependency-free checks. The extension needs no build. See [testing](docs/testing.md) for browser commands. Windows desktop Chrome and Edge were tested. macOS was not tested.
