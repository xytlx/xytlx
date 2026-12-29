# LXFeedJunco

Review posts with visible automation badges, protect accounts you want to keep reading and fold the rest temporarily. See the badge behind each decision before you change the view. [简体中文](README.zh-CN.md)

![Feed review with rule switches and protected accounts](docs/preview.png)

## Try it offline

1. Double-click **LXFeedJunco.html** in a recent desktop Chrome or Edge browser. No installation, account or internet connection is required. The first view contains eight fictional posts. Choose **简体中文** in the top bar if preferred.
2. Select a post to inspect its badge. Choose **Bot accounts** and/or **Automated posts**. Select the shield beside a post or enter a full handle under **Protected accounts**. All posts from that exact handle stay visible.
3. Check the preview and select **Fold**. Select **Restore all** before changing the rules or the list. The total on the button includes matches outside the current search or tab.
4. For your own data, choose **Import posts**, paste text or open a UTF-8 JSON or TSV file, then **Review posts**. A valid import replaces the current preview. **Export JSON** downloads every row with its label family and decision. The report includes your post text. Keep it private when appropriate.

The offline file changes its own preview only. Press Alt+/ to find an action. Enter moves focus to it, Esc returns to your previous control. The sample and imported feeds have separate protection lists. The imported list lasts for the open session across imports.

### Input

Provide an array like this, or tab-separated rows without a header in the same field order. Leave a missing badge empty. Paste the actual label you saw.

```json
[
  {"account":"@lake@river.example","badge":"Bot","text":"High tide at 16:42."},
  {"account":"@fern","badge":"","text":"A robot appears in my story."}
]
```

Limits are 500 posts, 1 MiB input, 160 characters for the handle, 80 for a single-line badge and 4096 for text (UTF-16 units). Use @name or @name@host with letters, marks, numbers, dots, underscores and hyphens. Handles compare case-insensitively, including the host if shown. A short handle cannot distinguish two sites. Use JSON for embedded tabs or newlines in post text. Imported extra fields are ignored. Reimporting a report recalculates the decisions from the three input fields with the current rules.

## Use it on a web page

1. Extract **LXFeedJunco-Extension.zip** into its own folder. Keep the folder in place. In Chrome open `chrome://extensions`, or in Edge open `edge://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. This requires a browser that permits local extensions.
2. Open an HTTP or HTTPS feed you are allowed to access. Select **LXFeedJunco** in the extensions menu. Opening the popup scans the current document once. Use the same rules and shields as in the offline preview. Click **Fold** to hide the matching cards in this tab.
3. Reopen the extension on that tab and choose **Restore all**, or reload the page. If cards changed after review, **Rescan** and check again. Scroll first and rescan to include newly loaded posts. Remove the extension on the extensions page when no longer needed.

### What counts

A supported card has a visible @handle and an author header. Examples include an article with a header, a .handle and a .badge, or a .status with .status__info and .display-name__account. The scanner checks dedicated badge elements in that header. It uses the first recognized text label. Select **Help** for the full vocabulary. Matching trims outer spaces and ignores letter case. Unknown labels, a name containing "bot", hashtags, post text, icons without visible label text and hidden metadata never constitute evidence.

Labels are claims displayed by the page. There is no account verification. Custom layouts, unusual styling, recycled cards, multiple authors or missing hosts can lead to omissions or ambiguous attribution. Inspect results before folding. The tool does not inspect frames, shadow trees, the platform API or unloaded content. Up to 500 supported cards are reviewed, with a 600-unit excerpt per card and additional size guards. If a page redraws while folded, reload it to reset the view. No accounts are blocked, muted or unfollowed.

### Permissions and privacy

The Manifest V3 popup uses **activeTab** for temporary access after a toolbar action and **scripting** to inspect the main document and change or restore local display styles. There are no permanent host grants, background service, tracking, remote code or network requests by the tool. A page can observe its own display changes. The page snapshot and restoration references stay in that document's isolated extension context. Reload to discard them.

Only explicit language choices are remembered by the offline tool. The extension also stores rule choices and protected handles per site origin in local extension storage. Preferences are separate between the file and the extension. When storage is unavailable, controls still work in the current view. Keep a backup of important data before replacing the file or removing the extension.

## Build and check

Version 0.1.0. No runtime packages. With Node.js 22+ run `node build.cjs` to rebuild the HTML and popup resources, then `node --test tests/core.cjs`. See [desktop tests](docs/testing.md) for browser requirements and commands. Verify the release files against SHA256SUMS.txt. The source archive includes the complete editable project.

[MIT license](LICENSE) · [Rights and compatibility](RIGHTS.md)
