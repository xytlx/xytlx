# LXMarkupFinch

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Select visible code blocks on a web page and export them in reading order. Keep indentation, blank lines and language tags, even when a snippet contains its own Markdown fences.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT license](LICENSE)

![Sample page with two selected code blocks and an export preview](docs/preview.png)

## Try the offline workspace

Double-click **LXMarkupFinch.html** in a current desktop Chrome or Edge browser. The five examples are synthetic. Choose **Paste text** to replace the sample or **Open file** to read a UTF-8 text or Markdown file. Nothing is sent to a server.

- Auto-detection reads top-level backtick and tilde fences. It ignores surrounding prose if it finds a fence. An unclosed fence extends to the end with a warning. Choose **Literal text** in the paste dialog to keep every line.
- Choose a language to narrow the list. **Select visible** adds that subset. **Clear** deselects all blocks. Check the export list for selected blocks outside the current filter.
- **Source** highlights the original text. **Expand** shows the complete export. Markdown uses a backtick fence longer than any run in each snippet. Plain text separates blocks with a blank line. Newlines are normalized to LF.
- **Remove line numbers** is optional. It removes marked number columns or consecutive numeric prefixes, which may also be valid data. Review the preview first. Display line numbers in the dark panels are always separate from the export.
- **Copy** sends the result to the clipboard. If blocked, use Ctrl+C or ⌘C on the selected preview. **Download** asks the browser to save code-blocks.md or code-blocks.txt.

## Collect from a web page

1. Extract **LXMarkupFinch-Extension.zip** to a permanent folder. The source tree's **extension** folder also works.
2. Open `chrome://extensions` or `edge://extensions`, enable Developer mode and choose **Load unpacked**. Select the folder directly containing `manifest.json`. Managed browsers may disallow this.
3. On an ordinary web page, click **LXMarkupFinch** in the Extensions menu. Work in the new tab. **Source** checks the original document and block before scrolling back. If it changed, collect again. Return to the workspace tab to continue.

The extension uses Manifest V3. **activeTab** grants temporary access after the toolbar action. **scripting** runs the bundled reader in the top frame and locates the selected source on request. Opening and focusing tabs requires no browsing history permission. No blanket host access, persistent page scripts, clipboard read access, or downloads permission.

## Limits and privacy

- The reader targets rendered `pre`, `code` and explicit code containers, including those below the fold. It excludes form controls, editable regions, known editors, closed details, hidden text and subframes. Browser-internal pages and some protected pages cannot be read.
- Custom CSS, partially clipped or overlapping text, virtualized content and unusual highlighting markup can defeat visibility or line-break detection. Review the preview. Shadow roots, images and generated CSS content are outside scope.
- The offline tool reads text only. It does not fetch URLs, interpret pasted HTML, run code or implement the full Markdown grammar. Language tags use short identifiers. Limits include 1,000,000 UTF-8 file bytes, 1,000,000 input characters measured in UTF-16 units and 300 blocks. Complex documents may reach a traversal limit sooner.
- No history or code library. Reloading, replacing, clearing or closing the workspace discards its code. Only an explicit English or Simplified Chinese preference is stored locally when available. English is the default. Browser downloads and the system clipboard are under your control.
- To remove the extension, remove it from the extensions page. Keep the previous folder if you want to switch versions. No code data migration is needed.

## Build and test

Use Node.js 22 or later. Run `node build.cjs` in the source root to rebuild LXMarkupFinch.html from the extension assets with built-in modules. Run `node --test tests/core.cjs` for the dependency-free checks. Browser checks additionally need Playwright and installed browsers. See [test notes](docs/testing.md).

Only reuse material you have permission to use. See [rights](RIGHTS.md).
