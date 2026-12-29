# LXPromptFurl

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Review a long prompt line by line before placing it in a web text area. Compare revisions, check whitespace and confirm the full replacement. The extension never clicks Send or submits a form.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![Offline prompt editor with a line ruler and document map](docs/preview.png)

## Start offline

Double-click **LXPromptFurl.html** in a current desktop Chrome or Edge browser. No installation, account, server or internet connection is needed. The example is fictional. Choose **New**, paste your text and revise it. Alternatively, choose **Open file** for a UTF-8 text file up to 2 MiB. **Copy prompt** and **Save .txt** use the entire draft, even with sections folded.

- Click an outline entry or the small map to navigate. The two arrows go to the start and end. The ruler counts logical lines, including blank ones.
- **Sections** groups text separated by blank lines. **Whitespace** shows spaces, tabs and line breaks. Return to **Edit** to type. These views do not insert markers into the draft.
- **Changes** compares lines with the example, opened file, first paste into an empty new draft, or the linked field's last verified value. Minus and plus show original and new line numbers. Large edits may appear as one replaced block.
- **Try a sample field** uses a local practice box. The standalone page cannot edit another tab. **Browser extension** shows the installation steps.

## Use a web field

1. Unzip **LXPromptFurl-Extension.zip** and keep the extracted folder. In Chrome open `chrome://extensions`. In Edge open `edge://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. From source, select **extension/**.
2. Focus a visible, editable **textarea** on a regular HTTP(S) page. Click **LXPromptFurl** in the extensions menu. A separate editor tab opens. Keep both tabs open.
3. Edit, choose **Fill field**, verify the destination and both texts, then confirm. The whole field is replaced. **Restore previous text** can reverse the latest fill in the same session if the target is still unchanged. Your draft remains in the editor. **Return to page** opens the source tab.

Opening the extension again on the same document to select a field supersedes the earlier selection. Navigation, a changed value or identity, a replaced element and a field that is no longer usable can block writing or restoring. Copy the draft and select the field again. Shorten text that exceeds a site's field limit. For a restricted page, save or copy the draft and use a regular page. If clipboard writing is blocked, use Ctrl+C or Command+C on the selected text.

## Scope and privacy

Version 0.1.1 uses Manifest V3. **activeTab** authorizes temporary access after the toolbar action. **scripting** runs a packaged function in the top document's isolated world to lock, read, verify and update the selected field. No persistent website access, clipboard reading, network requests, analytics, account or background text collection. No global shortcut. No draft history. Only a manually selected language is remembered locally. English is the default. Select 简体中文 for Simplified Chinese. The offline page and extension use separate preferences. Blocked storage leaves the switch usable for the session.

Use only ordinary non-sensitive text. Do not enter credentials or secrets. The field must remain visible and unobstructed. Frames, single-line inputs, password fields, hidden or read-only controls, rich text and browser-internal pages are excluded. An extension cannot reconstruct text already collapsed into a placeholder or converted into an attachment. It does not change desktop clients or contact an AI service.

Filling or restoring triggers an input event. A site may process, save, reformat, reject or transmit text independently. Review the page before sending anything yourself. The read-back is a point-in-time check. Restore cannot undo actions taken by a site. Closing or reloading the editor loses its draft and restore state. Save a copy first. Files are UTF-8 with LF line breaks. Over 10,000 lines or 1,000,000 UTF-16 code units, the editor keeps the text and pauses visual review until it is shortened. A large baseline also disables line comparison.

## Build and check

Run `node build.cjs` in the source root with Node.js 20+ to regenerate **LXPromptFurl.html** from the local extension assets and icon. The build uses built-in modules. The unpacked extension needs no build. Run `node --test tests/core.cjs` for the dependency-free checks. Browser tests require Playwright and a compatible desktop browser. See [testing](docs/testing.md).

To remove the extension, save open work, then choose **Remove** in the browser's extensions manager. To replace it, keep the old folder as a fallback, select the new unpacked folder and reopen the editor. This first release has no saved drafts to migrate. See [rights](RIGHTS.md).
