# LXPostMeadowsweet

Find a post you remember by combining its author, dates, a phrase, unwanted words and the presence of an image. Search a loaded discussion with the desktop browser extension or paste text into one offline HTML file. Jump back to the matching post to check the context.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Searching the sample discussion](docs/preview.png)

## Quick start

**Offline.** Double-click `LXPostMeadowsweet.html` in a current desktop version of Chrome or Edge. Try `light -turning` on the sample timeline. Choose **Paste posts**, enter text and choose **Use these posts**. Applying replaces the current list and resets filters. Cancel leaves the current results in place. An invalid import keeps the draft for correction. Reload to return to the samples.

**Browser extension.** Extract `LXPostMeadowsweet-Extension.zip` to a folder you can keep. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Open a discussion you are allowed to read, click the extension in the browser toolbar and choose **Scan this page**. Use the arrow beside a match to scroll to the original. Rescan after loading new posts or if the page changes. Close the popup to discard its results. The extension can be removed from the same extensions page. Keep the unpacked folder while using it.

The first release is 0.1.0. These two entry points work independently, with no account, package installation or network service required by the tool. An online site may require its usual connection. The source archive is for rebuilding and testing.

## Pasting posts

Separate plain posts with a blank line. Plain posts have no author or date. To supply metadata, start each post on its own line with two vertical bars, as below. A following line without two bars continues the current post. Leave an unknown author or date empty. Mark an image with `[image]` or `[图片]`. This flag never loads a file.

```text
Mira Chen | 2026-06-15 | First light near the north pier. [image]
Theo Brooks | 2026-06-16 | First light after the storm.
Mira Chen | 2026-06-18 | The tide turned at six.
```

Enter `"first light" -storm` and enable **With images only**. The first post remains. **View original** shows the pasted block, with previous and next controls for moving through results. Line endings are normalized. A line containing two bars is interpreted as a structured record. Use valid dates or leave the middle field empty.

## Search rules

- Filters update as you type. All positive terms must occur in the body. Matching is case-insensitive and includes substrings. Straight double quotes keep words together. The **Exact phrase** field accepts a continuous phrase without quotes.
- Prefix an unwanted term with a minus sign or enter space- or comma-separated terms under **Exclude words**. Quote a multiword exclusion. Use the full detected author name or handle. An initial @ is optional.
- **From** and **Through** include both calendar days. Use YYYY-MM-DD. A date filter omits undated posts. Dates use the source day without time-zone conversion.
- Check **Query preview**, then **Save search**. Open **Saved searches** to apply or delete an entry. Up to 30 combinations are kept. Each text condition accepts up to 240 characters. **Reset** clears filters.
- **English** and **简体中文** switch the interface immediately, leaving posts and filters intact. English is the default. In the offline file, press Alt + / to search controls, Enter to focus one and Esc to return.

## Scope and privacy

The MV3 extension requests only `activeTab` for temporary access to the invoked tab and `scripting` to read rendered post elements or locate a chosen match in the main frame. It has no permanent site permissions, background worker or remote scripts. Scanning is explicit. No site account access, network calls, automatic scrolling to load more posts or server-side search.

Recognition uses articles, common post and comment containers, author labels and ISO date metadata. Only posts currently rendered in the document are candidates, including ones below the viewport. Private layouts, custom markup, frames, virtualized lists, relative dates and browser-internal pages can limit recognition. Images are inferred from visible image elements at least 36 × 36 CSS pixels, excluding common avatars and icons. Background pictures, small photos and ambiguous markup can cause errors. Check the original. A changed or missing match may require a new scan.

The app does not persist post bodies, links or scan history. Only language choices and explicitly saved query fields go into local browser storage. Anyone with access to that browser profile may see saved terms. Delete sensitive searches from the library. Storage is separate for the extension and the file, and file storage behavior may vary by browser and path. If unavailable, changes last only for the current session. Limits are 1,000 posts and 1,000,000 text units per batch, with additional scan complexity limits. Results appear in batches of 40. Very long previews are shortened. Use a smaller selection in the offline file if necessary.

## Build and verification

Use Node.js 22+ and run `node build.cjs` from the source directory. This writes the offline HTML and the extension's popup HTML and message script with built-in modules. Run `node --test tests/core.cjs` for core tests. Browser tests require Playwright and locally installed desktop browsers. See [testing instructions](docs/testing.md). MIT licensed.
