# LXHoverFinchlet

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Read a tooltip or reveal a JavaScript menu with one letter, without following the link. Version 0.1.1 for desktop Chrome and Edge.

[简体中文](README.zh-CN.md) · [Test details](docs/testing.md) · [MIT](LICENSE)

![Offline keyboard practice](docs/preview.png)

## Try it in seconds

Double-click **LXHoverFinchlet.html** and press **A**. The sample trail map opens in the preview. Choose any other marked letter to change targets. No installation, server or internet connection is required for practice.

Use **Use my text** to paste plain text or add a UTF-8 .txt file. Files append to the draft. Each nonempty line contains a label, a vertical bar and a tip. Use up to 100 pairs, 80 characters per label and 600 per tip, measured in UTF-16 code units. Files are limited to 200,000 bytes and drafts to 72,000 code units.

```text
Trail map | Choose a route to see its elevation.
Weather | Cloudy near the summit.
```

Choose **Use these hints**, then **S** to read the weather note. The draft stays available when switching back to the sample. Reloading or closing the practice tab discards it. Text is never interpreted as a web page. The practice file only works on its own examples.

## Use it on a website

1. Extract **LXHoverFinchlet-Extension.zip** into a folder you will keep. The source archive also includes this folder as `extension/`.
2. Enter `chrome://extensions` or `edge://extensions` in the address bar. Enable **Developer mode**, choose **Load unpacked** and select the directory containing `manifest.json`. No store account is needed.
3. Open a regular web page. Click **LXHoverFinchlet** in the extensions menu or pin the bird and click it on the toolbar. Type a yellow letter. Leave any text editor first.

| Key | Effect |
|---|---|
| Displayed letter | Preview that target. Repeat the letter to leave. |
| ← / → | Previous or next group when more than one is available. |
| Esc | Leave the target and remove the overlay. |

Scroll to find other targets. Activating again replaces the session. Hiding the tab also ends it. There is no default global shortcut. On a restricted page, look for **!** and the toolbar icon's explanation. Retry on an ordinary HTTP or HTTPS page. To remove, use **Remove** in the extensions manager. To restore a previous copy, remove the extension and load the saved folder.

## What it can see and do

- Only the top document is scanned. Up to 600 visible candidates are grouped by 12. The overlay reads title and description text, then falls back to an accessible label or visible text. It shows up to 1,600 characters. It skips editors, forms, disabled and download targets, non-web links and some sensitive actions. Checks are conservative heuristics. Frames, shadow trees, canvas contents and some custom or obscured controls are outside coverage.
- Synthetic pointer and mouse entry and exit events can open menus that listen for them. They cannot force CSS `:hover`, move a physical pointer or satisfy checks for trusted input. Some pages may ignore the events, intercept keys or react with their own behavior, including network requests. Use on pages you trust. The extension itself never clicks, submits, loads remote code or sends data.
- **activeTab** grants temporary access on invocation. **scripting** inserts the packaged logic in the active document. **storage** keeps only a manual language choice locally. No persistent host access, background page scanner, credentials, account or analytics. No automatic changes to browser settings.
- The overlay and practice file each start in English. Choose English or 简体中文 on either surface. Each remembers its own explicit choice when local storage works. Invalid settings use English. Language changes leave user text and site content untouched.

## Build and test

The shipped files have no runtime dependencies. To rebuild the practice file from the source root, run `node build.cjs` with Node.js 20 or newer. The script inlines the practice sources and shared core. Run `node --test tests/core.cjs` for dependency-free checks. The [browser procedure](docs/testing.md) also needs Playwright and installed desktop browsers. Windows was tested. macOS is unverified.

The first release includes practice, temporary keyboard hints, large text previews and bilingual controls. No previous data migration is required.
