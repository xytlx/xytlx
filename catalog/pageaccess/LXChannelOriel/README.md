# LXChannelOriel

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Filter a busy feed by the languages declared inside its posts. Unlabelled and multilingual entries stay visible for review by default. Reopen any folded post or bring the whole feed back in one click.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![English offline reader with a sample feed](docs/preview.png)

## Choose an entry point

- **Try it offline** — double-click `LXChannelOriel.html` in a current desktop Chrome or Edge. Select English in the left list. The 12 fictional posts become seven visible posts, including two unlabelled and two mixed posts. Use **Show all** to reset. This file works by itself, including the illustrated extension setup guide.
- **Filter a live tab** — extract `LXChannelOriel-Extension.zip` into a folder you can keep. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Open an ordinary HTTP(S) feed and click **LXChannelOriel** under Extensions. Select a language in the panel.
- **Inspect or rebuild** — extract `LXChannelOriel-Source.zip`. No server, account or build step is needed for the standalone file or the unpacked extension. The accompanying `SHA256SUMS.txt` covers all three files.

## Reading a feed

**Language** groups single-tag posts by primary subtag. **Exact tag** distinguishes regions and scripts, including `en-US`, `en-GB`, `zh-Hans` and `zh-Hant`. Choose one group at a time. The count for all single-language posts excludes the two independent review groups. Switching modes clears the selected language. Changing filters clears manual exceptions.

- Each nonblank text node inherits the nearest `lang` inside its outermost post. Empty values block inheritance. Outside values, including the page language, never count. The tool never translates, reads profile settings or detects the language from words.
- Matching ignores case. Validation checks BCP 47 structure locally, without verifying registry membership or replacing aliases. Private-use and irregular i-prefixed tags keep their full key. The browser supplies display names when available.
- A missing, empty, malformed, undetermined (`und`) or nonlinguistic (`zxx`) declaration goes to **Unlabelled**. Distinct tags, `mul`, or a mix of known and unknown text go to **Multilingual**. Even two variants in one post count once in this group. The two switches control these groups independently.
- On live pages, **Show post** restores one entry. The panel can move to the other side or minimize. **Show all** resets while watching for changes. **Restore & stop** removes the panel, placeholders and filter, and stops observing. Reloading the page also ends the session. To remove the extension, restore any active pages first, then choose **Remove** in the extensions manager.

## Import and export

**Import feed** accepts pasted text and UTF-8 files up to 2 MiB and 2,000 posts. Use HTML posts, top-level paragraphs or list entries, a CSV/TSV table with `lang` and `text` headers, or a JSON array. Blank language values are allowed. Example:

```html
<article lang="en-GB"><p>The pier is open.</p></article>
<article><p lang="zh-Hant">港口</p><p lang="en">Harbour</p></article>
<article>08:30</article>
```

```csv
lang,text
en-US,"Coast, west"
zh-Hans,码头
,08:30
```

HTML is read in an inert template. Only extracted text is rendered. Block boundaries and line breaks can change spacing. **Export draft** saves visible entries in order to `LXChannelOriel.json` with `text` and the distinct original `lang` values (a string, null, or an array). It omits markup, images and extra fields. You can import this draft again. The live extension does not export page content.

## Privacy and scope

Only a manual interface language choice is remembered locally, separately for the extension and the offline file. English is the default, including with invalid preferences. Switch to 简体中文 at any time. Storage restrictions can limit the choice to one session. The tools perform no network requests, analytics or automatic posting. The host page can observe changes to its own layout. The extension needs:

- `activeTab` for temporary access to the tab you invoke it on.
- `scripting` to run packaged code in the top frame's isolated world.
- `storage` for the interface language only.

There are no permanent host permissions. An **!** badge indicates a restricted or inaccessible page. Try a normal web page. Browser settings, store pages, local files and embedded frames are outside the supported scope. A managed browser can forbid loading unpacked extensions.

The reader recognizes outer `article`, `[role=article]`, `[data-post]`, `.status` and `[data-testid=tweet]` elements. Where available, body markers such as `[data-post-body]`, `.status__content`, `.e-content` and `[data-testid=tweetText]` narrow the scan. Forms, headers, controls and selected hidden elements are skipped. Nested quotations may make a post mixed. Virtualized lists can reuse nodes. Custom layouts, shadow roots, missing or incorrect tags and content hidden by site CSS can affect results. Check the review groups before relying on a filtered view.

## Development

Use Node.js 20+ for `node build.cjs` and `node --test tests/core.cjs`. The build only reads project files and rebuilds the root HTML. [Test instructions and scope](docs/testing.md) include the separate Playwright checks. Windows desktop Chrome and Edge were tested using synthetic data. macOS and live accounts were not tested. See [rights and compatibility](RIGHTS.md).
