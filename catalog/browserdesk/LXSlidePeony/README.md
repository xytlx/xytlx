# LXSlidePeony

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Sort video cards already displayed on a page by date, duration or views. Pick a few, adjust their order and save a watchlist you can edit later. Your original page and account stay unchanged.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Sample video library and viewing order](docs/preview.png)

## Try it offline

Double-click **LXSlidePeony.html** in a current desktop Chrome or Edge browser. The eight illustrated videos are fictional. Choose **Import list** to select or paste UTF-8 CSV or JSON. The standalone file cannot inspect other tabs. No server or installation is needed.

1. Click **Date**, **Duration** or **Views**. Click again to reverse. Ties keep their source order and unknowns come last. Search titles or choose a length. **Reset view** clears both filters and restores source order.
2. Click a title to compare original fields with a correction. Use **+** or **Add visible** to append the filtered results. Check marks remove individual items. Only known durations contribute to the total.
3. Use the arrows or click a queued title and set its position. **Use library order** sorts all selected items, including filtered-out ones. **Undo** restores up to 100 queue changes. Field edits have their own **Restore fields** control.
4. **Export watchlist** requests a JSON download through the browser. Save before closing, reloading or replacing your work. Import that file to restore the selected rows in order. It excludes unselected rows, original-field history, filters, browser tab identifiers and edit history.

## Read a web page

1. Extract **LXSlidePeony-Extension.zip** to a folder you will keep. Open **Manage extensions** at `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the folder that directly contains `manifest.json`. The source archive also contains the same files under `extension/`.
2. Go to a normal HTTP or HTTPS page with visible video cards you may use. Click **LXSlidePeony** in the toolbar or Extensions menu. A separate working tab opens. Each invocation starts a fresh list.
3. The target icon scrolls the original tab to a card. The external-link icon opens one URL, which can contact that site. After navigation or dynamic changes, invoke again on the desired page. Keep the original tab open for locating.
4. To remove, export any desired list and choose **Remove** in Manage extensions. A managed browser may block unpacked extensions. The HTML file remains usable.

### Minimal permissions and privacy

- [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) grants temporary access on the toolbar action. No persistent host, broad tabs or storage permission.
- [scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting) runs packaged code in the isolated world of the main document for the initial read and on explicit locate requests. Locate is bound to a document ID. The event worker just opens the working tab and keeps no job state.
- No service calls, telemetry, media downloads, automatic paging, account changes or clipboard access. Data stays in working memory until you export. **English** is the default, even on Chinese systems. **简体中文** and English are the only choices. Explicit language choices use local storage when available. The file and extension can remember separate choices.
- Only open trusted URLs. Exports are plaintext and may contain query strings. Review titles and links before sharing. Use only pages and data you have permission to process.

## Input and limits

```csv
title,url,date,duration,views
Paper boats,https://film.example/watch/7,2026-03-18,08:15,1.2K
Winter harbour,,2025/11/2,1:03:00,38500
```

A JSON array such as `[{"title":"Paper boats","duration":"08:15","views":"1.2K"}]` also fills the watchlist. CSV fills only the library. The sample domain is illustrative. Use a nonblank title. Other fields are optional strings. Views may also be numeric. CSV headers may use 标题、链接、日期、时长、观看数. One row per item, up to 500 rows and 2 MiB. Limits are 240 characters for titles, 2,048 for URLs and 80 for each metric. Use plain HTTP(S) links without embedded credentials. Bad links and repeated normalized URLs are skipped. Identical linkless records collapse. The first occurrence wins.

- Dates support year-first hyphens or slashes, Chinese year/month/day, and English month names such as Jan 3, 2026 or 3 January 2026. No guesses for relative dates.
- Durations accept m:ss, h:mm:ss, 4m 15s or 4分15秒. Views accept comma groups and K, M, B, 千, 万 and 亿. Bars compare the two metrics to their respective maxima across the full library. Abbreviated counts are only as precise as the page.
- Reading uses visible text and links in rendered video cards, articles and ordinary list rows, including rendered rows below the fold. Detection is heuristic. It can miss custom layouts, clipped or virtualized content, shadow roots, frames and fields shown only as images. It checks at most 6,000 links, 1,500 candidate blocks and 500 cards. Hidden metadata and restricted browser pages are outside the intended scope. It cannot change server sorting, play a queue or synchronize an account.

## Source and verification

Extract **LXSlidePeony-Source.zip**. In the extracted project, run `node build.cjs` to regenerate the standalone file with Node.js 20+ built-ins. Run `node --test tests/core.cjs` for the core suite. [Browser checks](docs/testing.md) use Playwright separately. No test dependencies ship at runtime. Compare the files with **SHA256SUMS.txt** before use.

[Rights and independence](RIGHTS.md)