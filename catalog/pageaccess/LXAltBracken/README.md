# LXAltBracken

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Read image descriptions in one place and temporarily fold feed entries that lack text. A browser extension works on the page you choose. A standalone file lets you inspect a snippet offline.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Offline reader with an illustrated sample and description index](docs/preview.png)

## Try it in a file

Double-click **LXAltBracken.html** in a recent desktop Chrome or Edge. No server, account or installation is required. The opening feed is an illustrated sample. Pick an index category, choose a folding rule or open **About this result** to see what to check.

Choose **Scan your content**, paste HTML or open a local UTF-8 HTML, TXT or JSON file, then choose **Read descriptions**. The limit is 1 MB and 500 images. HTML is parsed in an inert template. Imported images, external resources and scripts stay inactive. Only the included sample uses illustrations. Return to **Scan your content** to recover the draft after viewing the sample. A confirmed file replacement overwrites the draft. Closing or reloading discards in-memory work.

```html
<article><img alt="Two hikers cross the ridge."><img></article>
<article><img alt=""></article>
```

A JSON list can group pictures using the same nonempty `entry` string. Omit `alt` to represent an absent attribute. All values must be strings. Allowed fields are `entry`, `alt`, `role`, `title`, `aria-hidden`, `aria-label`, `aria-labelledby`, `aria-description` and `aria-describedby`. A list has no document to resolve ID references.

```json
[{"entry":"A","alt":"Two hikers cross the ridge."},{"entry":"A"},{"entry":"B","alt":""}]
```

Both examples have three images. **Fold if any are missing** folds both entries. **Fold if all are missing** folds only the second. Standalone images in offline HTML count as separate entries.

## Read a live tab

1. Extract **LXAltBracken-Extension.zip**. Keep the extracted folder in place.
2. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Managed browsers may disable this option.
3. Open an ordinary web page and click **LXAltBracken** from Extensions. The reader shows image text in a floating panel. Use **Locate** to scroll to an image and **Switch sides** to uncover the page.
4. Choose articles (including role article), list items or sections. Folding starts off. Select either rule. **Show entry** restores one group. Switching the rule clears individual exceptions. Pause updates to keep a snapshot, refresh once or resume to pick up new entries.
5. Use **Close and restore**, press Escape in the reader or click the extension again. Reloading the page also clears the session. Close the reader before disabling, removing or replacing the unpacked extension. A blocked page shows an exclamation badge with a toolbar hint. Retry on an ordinary HTTPS page.

## What counts

The reader checks declared text on `img` and explicit `role="img"` elements in the top document. It shows alt and the listed ARIA text, including resolvable plain text references. A title alone or an unresolved name without other text is uncertain. Explicit presentation, none or aria-hidden on the image is excluded from folding. An empty alt can be intentional. When folding is enabled, absent or blank alt with no other text or uncertainty counts as a gap. An alternate label can still be inadequate. Review the context yourself.

The extension leaves ungrouped images visible. Nested outer groups, entries containing form controls, a current focus target or forced display styles can stay visible for safety. It cannot infer purpose, judge quality, inspect pixels or reproduce the full accessible-name algorithm. It skips shadow trees, frames and CSS backgrounds. Hidden markup and virtual feeds may differ from the visible feed. A page that replaces nodes can remove changes. At most 500 image candidates per scan.

## Privacy and permissions

- **activeTab** grants temporary access after clicking the browser action. No permanent host access or global shortcut.
- **scripting** runs the packaged reader in the selected main frame. The reader adds temporary controls and visibility markers. The site can observe page changes and continues its own normal network activity.
- **storage** keeps only the explicit language preference in extension-local storage. The offline file uses its own browser storage. Both start in English, support Simplified Chinese, fall back to English for an invalid setting and keep working if storage fails. Original text stays unchanged.

The tool never requests image URLs, reads form values, generates descriptions, uploads content or submits changes. No runtime packages, tracking, external fonts or network service are required.

## Source and tests

**LXAltBracken-Source.zip** contains the source, tests, artwork and bundled HTML. Use Node.js 20+ from the source root. Run `node build.cjs` to regenerate the identical standalone file with built-in modules and `node --test tests/core.cjs` to check the model and packaging. See [test commands and coverage](docs/testing.md) and [rights](RIGHTS.md). Verify distributed files against SHA256SUMS.txt before use.
