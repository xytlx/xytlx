# LXSpotVetch

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Keep a post or paragraph in place when a page inserts new entries above it. Visit the updates when you want and return to your reading spot. Version 0.1.1 works locally without an account or runtime installation.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT license](LICENSE)

![Offline reader holding the second entry in a sample feed](docs/preview.png)

## Try it in one click

Double-click **LXSpotVetch.html** in a current desktop Chrome or Edge browser. Choose **Insert an update**. The highlighted story stays in place as **New above** increases. Try **Enlarge image above**, **View new** and **Return to spot**. Select another entry to move the anchor.

**Use my text** accepts plain text, one entry per nonblank line, up to 200 entries and 20,000 UTF-16 code units. It treats markup as text. Inserts are synthetic examples. Returning to the sample asks for confirmation and keeps the current draft until you reload or close. Keep the original elsewhere. This file controls only its own reader.

## Use on a website

1. Extract **LXSpotVetch-Extension.zip** into a folder you will keep.
2. Open `chrome://extensions` or `edge://extensions`. Turn on **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Pin LXSpotVetch from the extensions menu for quick access.
3. On a regular HTTP or HTTPS page, click the extension and then a post or paragraph. During selection, **Next block** and **Anchor here** also work with Tab and Enter. Escape cancels selection. Use **Move panel** if it covers the text.

Scroll to pause or select **Pause**. **Resume** deliberately returns to the saved position. **View new** moves to the first available addition above the anchor. **Return to spot** clears that batch and retains later arrivals. **Choose again** replaces the reference. **Stop** removes the panel and disconnects tracking. Reloading the page also ends the session. Remove the extension from the browser extensions page to uninstall it.

A **!** badge indicates that injection failed. Hover over it for help and retry on an ordinary page. If a page removes or hides the selected item, choose another one. The browser must permit unpacked extensions. This is the initial release and requires no data migration.

## Permissions and privacy

- `activeTab` grants temporary access following the toolbar action.
- `scripting` runs the bundled code in the top frame of that tab.
- `storage` remembers only the extension language in local browser storage.

No standing host permissions, background page monitoring, network requests, automatic submission or reading history. The extension uses element references and geometry without collecting page text or form values. The offline file and extension each start in English and remember a manual selection of English or 简体中文 separately. Missing or invalid preferences fall back to English. A storage failure leaves the current session usable.

## Scope

Works best in ordinary vertical documents and one identifiable scroll pane. The browser may do part of the correction. The tool estimates additions from rendered blocks inserted along the path above the selected element. Counts are cumulative until return or reselection. Batches in a wrapper can count as one, and non-post blocks can count too. Only the latest 512 added element references are kept as jump candidates. Image growth alone does not count.

Virtualized or recycled rows, cross-frame content, shadow trees, complex nested or transformed layouts, sticky headers, scroll snapping, scripted navigation and scroll limits can prevent exact positioning. Browser pages and protected stores can block extensions. The tool does not fetch posts or restore a previous session.

## Build and verify

The source ZIP includes the generated HTML. From its extracted root use Node.js 20+ to run `node build.cjs` and `node --test tests/core.cjs`. Both use built-in modules only. For real-browser tests see [docs/testing.md](docs/testing.md). Compare the delivered files with SHA256SUMS.txt before use.

See [RIGHTS.md](RIGHTS.md) for ownership and compatibility.
