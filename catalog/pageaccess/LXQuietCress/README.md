# LXQuietCress

Read a page without the pull of visible like counts. Hide labelled reactions on the current tab, reveal just one, or prepare a plain-text excerpt that keeps dates, measurements and other numbers in your writing.

[简体中文](README.zh-CN.md) · 0.1.0 · [MIT](LICENSE)

![The offline reader showing three sample posts](docs/preview.png)

## Start with the offline reader

1. Double-click **LXQuietCress.html** in a current desktop Chrome or Edge browser. No installation or network connection is needed.
2. Try **Hide counts** on the included sample. Select one covered label to peek, then select it again to hide it. **Restore all** shows all values. **Compare** shows your source alongside the preview, including its original numbers.
3. Paste your own text in **Source**. Use a blank line between posts. After editing, hiding is off until you choose it again. **Share excerpt** previews a copy without recognised counts, even the ones you revealed. Review it and choose **Copy text** or **Download TXT**. The app never sends it. If clipboard access is blocked, copy the selected text manually.

Press **Alt+/** to find a visible action. Enter focuses it and Escape returns to your previous position. English is the default. Choose **简体中文** to switch. Language changes do not translate the source.

### Input examples

```text
# Shore walk
We logged 16 species in 2026. [73 likes]
12 reactions | 5 replies

# 早班船
船在 6 点开出。
2.3万赞
```

An optional first line beginning with `# ` is a heading. Use a separate count line, fields divided by `|` or `·`, or a square-bracket tag within prose. In a field with inline tags, the surrounding text is treated as prose. English and Chinese labels include likes, reactions, upvotes, hearts, favourites, 赞, 点赞, 喜欢 and 反应. Untagged sentences and bare numbers are retained. The plain-text excerpt omits formatting markers and may normalise whitespace around removed fields.

For literal body text, paste a JSON object or array. Each object needs a nonempty `text` string. It is preserved even when it contains words like “12 likes”. Optional fields are `likes`, `reactions`, `upvotes`, `hearts`, `favorites`, `点赞`, `赞`, `喜欢`, `反应`, `赞同` and `爱心`. Values can be nonnegative whole numbers or count strings such as `"1,234"`, `"1.2K"` or `"3万"`. Unknown fields are rejected. Use unique JSON keys.

```json
[{"text":"Day 12, 4 km","likes":86},{"text":"第 3 天","反应":"1.2万"}]
```

The reader accepts up to 100,000 UTF-16 code units, 300 posts and 1,000 identified counts per batch. It treats text beginning with `{` or an array of objects as JSON. Copy your work before closing the tab.

## Use it on a website

Use **LXQuietCress-Extension.zip** for ordinary HTTP or HTTPS pages. Loading an unpacked extension requires a desktop Chromium browser that allows developer mode.

1. Extract the ZIP to a folder you will keep. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.
2. Visit a page, open LXQuietCress in the Extensions menu and choose **Hide counts on this page**. A toolbar shows how many matches are hidden. Updates are checked while the same document stays active.
3. Use the arrow controls and **Reveal** to inspect one number. You can also Alt-click a covered number (Option on Mac keyboards). Ordinary clicks still activate the site's controls. Use the toolbar when a site handles its own shortcuts. **Restore all** stops the observer. Reloading the document also clears the effect.

The extension looks for short whole labels, number-only controls with explicit reaction metadata and simple split label/count pairs. It skips ordinary paragraph text, editors, code, images, other frames and shadow trees. Complex layouts, button labels in other languages, unlabeled numbers and stylised overlays can be missed. A stand-alone phrase that looks exactly like a count can match by mistake. Navigation inside a single-page site may keep the session active. Protected browser pages and extension stores may block injection. No site-specific support is guaranteed.

This is a visual aid. Text remains in the page, selection, accessibility labels and copies. Site visibility, notifications and other users' views do not change. The extension does not generate excerpts from open tabs. Use the offline file for your own excerpts. Reload a page if a site redraw leaves stale marks. Remove the extension on the same Extensions page and refresh any active tabs to uninstall.

## Privacy and verification

The only extension permissions are `activeTab` for temporary current-tab access and `scripting` to apply packaged masking logic on request. No host list, background service, remote code, analytics or account access. Text is processed locally. The observer inspects added or edited content until stopped. Only the explicitly selected language is stored locally per surface, if allowed. Browser downloads and clipboard contents are under your control.

This initial release includes the reader, extension and a separate source ZIP. The SHA-256 manifest covers those three files. For a local build, use Node.js 22+ and run `node build.cjs`, then `node --test tests/core.cjs`. See [test evidence and limitations](docs/testing.md) and [rights](RIGHTS.md).
