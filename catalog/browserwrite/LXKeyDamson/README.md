# LXKeyDamson

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Guard Enter in one web text area while composing Chinese or other text with an input method. Keep the browser's own line breaks and send deliberately with the page's Send button.

[简体中文](README.zh-CN.md) · 0.1.1 · MIT

## Try it first

Double-click **LXKeyDamson.html** in a current desktop Chrome or Edge. Click **Load sample**, then **Simulate IME + Enter**. The right pane counts guarded and passed key presses. Try your own text and switch to **IME only** to compare. The example is fictional. Simulated conversion emits keyboard and composition events in this practice field only. It never activates a system candidate window. This file works offline and has no access to other pages.

![English practice screen](docs/preview.png)

## Protect a real page

1. Extract **LXKeyDamson-Extension.zip** into a folder you can keep. From source, use the `extension/` folder directly.
2. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode**, click **Load unpacked**, and choose the folder containing `manifest.json`. Local extension loading must be allowed by your browser administrator.
3. On a regular web page, click **LXKeyDamson** in the extensions menu. Within one minute, click a writable multiline text area or use Tab to reach it. Check for the green outline and **One field protected**.

Use the site's own Send button. To stop, press **Esc** in the field outside conversion, click **Stop**, or click the extension again. Choose again to change fields. Refreshing, leaving the document or removing the field ends protection. If the panel covers a control, click **Move panel**. A **!** badge means the page could not be accessed. Try a regular web page. To remove the extension, use the browser's extensions page and refresh any previously protected tabs.

### Choose a mode

- **Plain Enter** is the default. It stops subsequent keyboard handlers for unmodified Enter, including during conversion. Native editing stays enabled, so a line break may appear.
- **IME only** guards conversion and a 120 ms window after composition ends or an IME key signal. Ordinary Enter outside that window can send. The timing is a heuristic. A very quick intentional Enter may be guarded too.

The guard does not cancel the default keyboard action. Shift, Ctrl, Alt and Meta combinations keep their page behavior and **may send**. Built-in site options to change submission keys can also help.

### Scope and privacy

Only a selected, editable top-level HTML `textarea` is eligible. Single-line and password inputs, rich editors, shadow-root fields, frames, browser settings and terminals are outside scope. A site may handle a key earlier on the window capture path or submit via other events such as input changes. A site can also replace its editor. Check the outline and test with a harmless example first. A guarded event does not prove a site sent nothing.

The MV3 extension uses `activeTab` for a user-invoked temporary grant, `scripting` to run the bundled isolated picker and guard in the main frame, and `storage` for your language choice only. No permanent site grants, automatic clicks, form submissions, message reads, draft history, analytics or network calls. The site itself still sees what you type. English is the default and invalid-preference fallback. English and Simplified Chinese can be selected at any time. The file and the extension remember language separately on this device. If storage fails, switching still works in the current session.

## Source and checks

**LXKeyDamson-Source.zip** contains the source and tests. **SHA256SUMS.txt** covers the HTML and both archives. No runtime packages are needed. From the extracted source root, run `node build.cjs` to rebuild the HTML from `web/`, `extension/guard.js` and `icon.svg`. Run `node icons.cjs` to regenerate the four PNGs. These scripts use built-in Node modules. Run `node --test tests/core.cjs` for the policy tests. Browser checks need Playwright and the actual browsers. See [test coverage and limits](docs/testing.md) and [rights](RIGHTS.md).

This is the first version. To try a later unpacked build, keep the previous folder, disable the old extension and load the new folder. Disable the new one and re-enable the old one to revert. Refresh the page before choosing a field again.
