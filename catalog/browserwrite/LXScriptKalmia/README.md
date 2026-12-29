# LXScriptKalmia

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Set the reading direction of a single comment or text field without rewriting it. Adjacent paragraphs can use different directions. The offline studio previews pasted lines and exports plain text or escaped HTML.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE) · Version 0.1.1

![Offline studio with a mixed-language sample and the second paragraph selected](docs/preview.png)

## Start with a local preview

Double-click **LXScriptKalmia.html** in a recent desktop Chrome or Edge browser. Select a line on the right and click **Left to right**, **Auto** or **Right to left**. The arrows and direction label show the result. Restore one line or all lines to Auto. Click **Set up extension** for illustrated instructions.

Use **Clear** to start a draft or replace the example with pasted plain text. Each newline starts a paragraph. The app distinguishes the sample from your work and asks before clearing or reloading over edits. New lines default to Auto. Recheck overrides after moving or replacing lines. No drafts are saved on close or reload.

- **Save text** downloads the text field as UTF-8 with LF line breaks. Direction choices do not insert control characters.
- **Export HTML** downloads UTF-8 paragraph fragments with escaped text and a validated `dir` per line. Use them in a UTF-8 document. HTML renderers can collapse whitespace and empty paragraphs.
- The control-character report counts Unicode Bidi_Control characters and lists the first 12 by one-based line and code-point column. Review warnings before sharing. Both formats preserve any existing controls.
- The studio supports 500 lines and 50,000 UTF-16 units. Shorten oversized input to resume. It cannot access another tab.

## Use on an actual webpage

1. Extract **LXScriptKalmia-Extension.zip** to a folder you will keep. Check that it contains `manifest.json` directly. When working from the source tree, use the `extension` folder.
2. Visit `chrome://extensions` or `edge://extensions`. Turn on Developer mode and choose **Load unpacked**. Select the folder, then pin LXScriptKalmia if desired. See the [Chrome instructions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) and [Edge instructions](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading). Managed browsers may disable this option.
3. In the top document of an ordinary HTTP or HTTPS page, select text inside **one** visible paragraph, or click inside a regular text field, textarea or simple editable region. Click LXScriptKalmia on the toolbar and choose a direction. Auto delegates direction to the browser. A short outline confirms the target.
4. Click away, choose the next target and reopen the popup. Use **Restore** on the original target, or **Restore all** on that page. Save your work before refreshing. A new document discards the extension's records. To uninstall, restore your changes and remove the extension on the extensions page.

Changes affect the local element's `dir` attribute. Text, existing styles and unrelated attributes are left alone. The extension does not translate, submit, send, or change keyboard behavior. It cannot set how other readers see a post. A website can observe attribute changes or serialize them in its own editor. Restore before saving or posting if that matters.

## Limits and privacy

- One top-level document at a time, up to 500 tracked elements per document. Cross-paragraph selections, code, complex nested blocks, frames, hidden or protected targets and browser pages are skipped. Sensitive-field checks use markup signals, including password, payment and one-time-code hints. They cannot recognize every custom form. Avoid private or payment workflows.
- Site CSS can override direction or alignment. A warning appears if a forced direction fails. A site can replace nodes or change attributes. Re-select and try again. Restore skips removed elements and conflicting changes by the site.
- **activeTab** provides a temporary grant when the toolbar action is invoked. **scripting** runs the bundled operation in that tab's isolated main frame. No permanent host access, tabs permission, background worker, global shortcut or text watcher is used.
- No remote resources, analytics or text storage. While a page is open the extension keeps element references and direction values in memory. Each interface starts in English. English and 简体中文 are the only choices. Each origin saves only the explicit language preference locally. Invalid preferences fall back to English. Switching still works if storage is blocked.

## Source and verification

**LXScriptKalmia-Source.zip** contains the source, test fixtures, documentation and license. Compare the files against **SHA256SUMS.txt** to check for accidental changes. This first release has no migration steps. Keep a working folder before updating so you can reload it if needed.

Run `node build.cjs` from the source root to rebuild the standalone file and `node --test tests/core.cjs` to run the dependency-free tests. For real browser and extension checks see [docs/testing.md](docs/testing.md). No Node.js installation is needed to use either product. Windows desktop browsers were exercised. macOS was not tested.

See [RIGHTS.md](RIGHTS.md) for independent compatibility and license information.
