# LXDiscussVervain 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find new and edited public replies since your last saved visit. Jump to each change in the browser or review two sanitized lists offline.

[简体中文](README.zh-CN.md) · [Verification](docs/testing.md) · [Rights](RIGHTS.md)

![Offline workspace with an original sample discussion](docs/preview.png)

## Quick start

- **Compare your own lists** — double-click `LXDiscussVervain.html` in desktop Chrome or Edge. The first view is a sample. Choose **Open snapshots**, paste or load a baseline and a later visit, then **Compare**. No installation or network is needed.
- **Jump on a web page** — extract `LXDiscussVervain-Extension.zip` into a permanent folder. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`. If using the source ZIP, select its `extension` folder. Pin the extension. Keep the folder in place.
- **Source and verification** — `LXDiscussVervain-Source.zip` includes code, tests and documentation. Compare your downloaded file's SHA-256 to `SHA256SUMS.txt`. Each download works independently.

English is the initial and fallback language. Use **简体中文** or **English** to change it. The file and extension have separate preferences and data.

## On a public discussion

1. Open a single public HTTPS discussion, load the replies you want, then click the toolbar icon. Confirm **This is a public discussion** and choose **Check replies**. Avoid account pages and private messages. If you cannot verify visibility, stop.
2. Check the count. **Save baseline** stores that observation on this device. Simply checking never replaces it.
3. On a later visit to the same address, repeat step 1. Choose **Next unseen** to cycle through changes or **Jump** to outline one reply for three seconds. **Mark seen** applies to that specific revision and can be toggled. A new edit appears unread. If the target has changed, check again.
4. Open **Uncertain** for unmatched and previously visible entries. Expand collapsed content, load more or return to the same page, then check again. A missing entry may be filtered or outside a virtual list. It is never proof of deletion.
5. Save again only when ready. This uses the most recent check, replaces the baseline with the currently visible set and keeps one undo copy with its read marks. **Undo save** restores that copy, or removes the baseline if no copy remains. **Clear all data** asks before permanently clearing all discussions, undo copies, marks and the language preference. Use it before removing the extension if desired.

### What can be matched

The top frame must expose visible text and stable reply identifiers. Examples include comment or reply containers such as `li#comment-77`, `article#reply-121`, `data-reply-id`, `data-comment-id`, a numbered post with `.cooked`, or a status with `.status__content` and a supported same-origin timestamp permalink. Identifiers must contain a digit. Only a subset of layouts is supported. The popup shows numeric IDs or a local ordinal. Unknown IDs and duplicate keys are unreliable. Never use the ordinal as a permanent ID.

The comparison key uses the HTTPS origin, path, query and fragment except common numeric reply anchors. A different URL may have its own baseline. Only the DOM currently rendered by the site is available, including content below the fold. No private chat support, automatic subscription, polling, background fetch, frame or shadow-tree traversal. Browser pages and restricted sites cannot be inspected. Some sites have no suitable markup. Use the independent file there.

“New” means newly observed under that key. “Edited” means normalized visible text changed. Whitespace-only changes may be ignored. Site-generated text, collapsed passages, localization, reused IDs or markup changes can cause misleading differences. Verify the page before relying on a change. Maximum 500 replies per check, 1,500 candidate elements, 50,000 traversed text nodes and 16,384 text characters per reply. A large page may need a smaller view.

## Offline data

Use UTF-8 text with one `ID | text` per nonblank line, or a JSON array. The first delimiter splits each line. Keep long numeric IDs quoted in JSON. Use `[]` for an empty visit. Times are optional display strings. Enter the earlier list on the left.

```text
17 | Meet at the footbridge.
18 | I can bring a map.
```

```json
[{"id":"17","text":"Meet at the east gate.","time":"19:00"},{"id":"19","text":"I have a spare light."}]
```

Here 17 changed, 19 is new and 18 is not visible. **Next unseen** focuses the next change in the local list. **Export JSON** includes both input lists, text, IDs, times, English status codes, localized labels and review marks. Keep exports private. To reuse a list, copy its `baseline` or `current` array. Exported files and extension fingerprints are separate. Closing or reloading the file discards in-memory work. Limits per list are 1 MiB and 500 replies, with IDs up to 100 characters, text up to 8,192 and time up to 64.

## Permissions and privacy

| MV3 permission | Purpose |
| --- | --- |
| activeTab | The toolbar invocation temporarily grants access to the selected tab. |
| scripting | Run a bundled function on demand in the main frame to compare or locate replies. |
| storage | Keep the explicit language choice, per-address baseline, previous copy, capture time and version-specific read marks in extension-local storage. |

No persistent host, tabs, history, notifications or account permission. No worker, resident content script, remote code, sync or telemetry. The extension computes SHA-256 fingerprints locally. It saves no raw URL, reply text, timestamps from accounts or author names. Fingerprints can reveal matches to guessed content. Local storage is not an encrypted vault. The page itself may load resources as a result of normal scrolling. Private-route and visibility filters are precautionary and cannot establish whether a discussion is public. Check only material you are authorized to read. If storage fails, retry after making space. A failed read permits preview only. The offline file stores only an explicit language choice. Browser settings may prevent persistence.

## Rebuild and test

With Node.js 20 or later, run `node build.cjs` to regenerate the HTML using built-in modules and `node --test tests/core.cjs` for logic tests. Browser regression instructions and actual environment details are in [docs/testing.md](docs/testing.md). No runtime package is required. This is the first release. For rollback, keep any exported lists, clear the extension's data and remove it through the browser's extensions page.

MIT © 2026 xytlx.
