# LXHintCorolla

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Read a thread one post at a time, mark a place and jump back without opening links or reaching for a mouse.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![English sample feed in the offline reader](docs/preview.png)

## Try it now

Double-click **LXHintCorolla.html**. Press **J**, **M**, **End**, then **B** to return to post 2. The sample reader works offline in a current desktop browser. No installation, account, network connection or runtime is needed.

Choose **Use my text** to paste text or open a local UTF-8 text file (up to 1 MiB). Blank lines separate paragraphs. For a list, check **One post per line**. Choose **Read posts**. Each session accepts up to 500 posts and 1,048,576 text code units. HTML is displayed literally. The sample feed and your draft stay separate. Closing or reloading discards your text and marks. Keep the original file.

## Read an actual web page

1. Extract **LXHintCorolla-Extension.zip** to a folder you will keep. From the source archive, use the **extension** folder directly.
2. Open `chrome://extensions` or `edge://extensions` in current desktop Chrome or Edge. Turn on **Developer mode**, choose **Load unpacked** and select the folder containing **manifest.json**.
3. On an ordinary web page, choose **LXHintCorolla** from the browser’s Extensions menu. You can also focus the toolbar using your browser’s keyboard controls and activate the extension with Enter. The reading panel and orange outline appear only on the page you activate.

| Key | Action |
| --- | --- |
| J / K | Move to the next / previous post |
| Home / End | Go to the first / last loaded item |
| M / B | Set a return point / jump back to it |
| S | Return to the original item, even after M |
| G | In the extension, choose articles or a repeated list with the arrow keys and Enter. Esc cancels the chooser. |
| Esc | Close the extension and restore the prior focus where possible. In the offline reader, pause and use Enter on Resume reading. |

B initially returns to the starting item. Switching lists starts a fresh trail. The numbers follow the page order. New posts can change those numbers. A removed post cannot be reconstructed. If a mark disappears, press M again. Press the toolbar action again to stop, including while typing in a form. Turn off **Key animation** for a still interface. No global shortcut is assigned.

## Scope and privacy

- The offline page is a practice reader. It never connects to other tabs. The separate Manifest V3 extension uses **activeTab** for the tab you select, **scripting** to run the bundled reader in the main frame, and **storage** for the manually chosen language. It requests no permanent site access.
- Both start in English and offer Simplified Chinese. Each remembers only its own language choice in browser-local storage when available. No account data, typed field values or post text are collected by the extension. It examines page structure and moves focus, adds a temporary reading panel and temporarily makes the selected item focusable when necessary. No posting, form submission, link activation, analytics or outbound requests are implemented.
- Automatic detection covers rendered outer `article` or `role="article"` elements. G offers numbered `ul`, `ol` and `role="list"` groups with at least two direct visible list items. No generic layout guessing, frame traversal or background loading. Virtual lists may remove or reuse items. Pages with unusual markup, sticky overlays or earlier shortcut handlers may behave differently.
- Typing areas, common interactive controls, modifier chords and IME composition are excluded. Browser pages, stores, PDFs and local files are outside the intended scope. An **!** badge means the action could not run. Try a normal HTML web page. Reloading ends the session. Remove the extension in the same extension manager to uninstall.

## Development

Use Node.js 20+ for the standalone build and core tests. No dependency installation is required for those commands.

```sh
node build.cjs
node --test tests/core.cjs
```

The build embeds the local script, styles, bilingual messages, icon and prints into the root HTML file. The optional `node icons.cjs` rasterizer uses Node.js 22+ and is separate from the reader build. See [testing](docs/testing.md) for the Playwright commands, tested browsers and evidence limits. See [rights](RIGHTS.md) for asset provenance.
