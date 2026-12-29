# LXShadeBirch

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Fold large previews into short rows that keep the title and destination host. Expand one card to see its original link or restore the entire page when you finish reading.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Offline workspace with a fictional reading list](docs/preview.png)

## Start offline

Double-click **LXShadeBirch.html** in a current desktop Chrome or Edge browser. No server or account is needed. Try **Fold all** on the fictional sample, then **Expand** on one row.

Paste one title and HTTP(S) link per line into **Source text**. Choose **Build list** or press Ctrl+Enter (Command+Enter on Mac). **Open file** imports a UTF-8 .txt, .md or .tsv file directly.

```text
Mountain notes https://ridge.example/notes
[River atlas](https://delta.example/atlas)
https://maps.example/trails | Trail guide
```

A bare URL uses its hostname as the title. The line reader handles simple Markdown links without rendering HTML or fetching previews. Check skipped lines. Limits are 1 MB per file, 200,000 characters, 500 entries, 280 title characters and 4,096 URL characters. **Save list (.txt)** downloads UTF-8 text with a title, tab and cleaned URL for every accepted line, including folded entries. Save your original separately. Closing the page discards edits. This workspace cannot change other tabs.

## Use on a website

1. Extract **LXShadeBirch-Extension.zip** to a folder you will keep. Open `chrome://extensions` or `edge://extensions`, turn on Developer mode, choose **Load unpacked** and select the folder containing manifest.json. From source, use the extension folder directly.
2. On a regular website, click **LXShadeBirch** in the extensions menu. Review the matches. Choose **Fold previews** for all matches, select a destination site first to limit that action, or fold one entry in the panel.
3. Click **Expand** beside a compact link for the original card. Move or minimize the panel if it covers text. Click the extension again to reopen it. **Restore all & exit** removes the controls and stops checking new cards. Reloading also clears the session. Remove the extension via your browser's extensions page.

Site and all-card rules also apply to new matches in that document. A restored card stays open until folded again or replaced by the site. Height compares card boxes in CSS pixels. Margins and other layout changes affect the actual space saved.

## Scope and privacy

- Selected preview markers such as `.link-preview`, `.status-card` and `[data-link-preview]` require a heading, image marker, single HTTP(S) destination on a different hostname and box of at least 160 × 100 CSS pixels. Ambiguous structures, unmarked links, controls and embedded players are skipped. Markup changes can affect results. Frames, shadow trees and browser-restricted pages are outside the scan.
- Folding changes layout. It cannot prevent media loading or filter sensitive content. The extension never fetches previews, submits forms or records history. Inserted controls share the page with its scripts. Use it on pages you trust.
- Original links remain in the page and source editor. Generated links and downloads omit queries and fragments, which may change destinations. Generated titles end before the first question mark or hash. Check titles and paths before sharing. Following a link deliberately visits the destination.
- Manifest V3 uses **activeTab** for temporary access after a click, **scripting** for packaged isolated code in the main frame and **storage** for the language preference. No persistent host permissions, default shortcut or remote code. The offline desk remembers language separately. Both start in English, offer Simplified Chinese and keep working when preference storage fails.

## Rebuild and test

With Node.js 20+ run `node build.cjs` in the source root to rebuild LXShadeBirch.html and the native 32 × 32 toolbar icon. The 16, 48 and 128 pixel icons ship as source assets. Run `node --test tests/core.cjs`. Browser tests use Playwright and installed browsers separately. See [test notes](docs/testing.md) and [rights](RIGHTS.md).
