# LXCardTamarin

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Reuse a caption already in your JPEG as a starting point for alt text. Check the picture and the original side by side, edit the words, then fill one web field or export reviewed captions in a batch.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Local editor with a sample lighthouse JPEG](docs/preview.png)

## Start offline

Double-click **LXCardTamarin.html** in a current desktop Chrome or Microsoft Edge browser. No server, account or runtime installation is needed. Try one of the four generated studies or choose **Open JPEGs**. Changing to your own photos replaces the sample set. More imports append to your local set.

1. Choose a thumbnail. Compare the selected caption with the picture. If there is no usable caption, type your own. You can enlarge the preview.
2. Edit the alt text for this context. Check the review box. Editing again clears approval.
3. **Copy** the current reviewed text or **Export JSON** for all reviewed files, in order. Each entry has a filename in `file` and the approved draft in `alt`. Check duplicate names and private wording. Drafts exist only in this window.

The offline practice form changes only the local example field. It cannot write into other tabs.

## Fill a field on a website

Extract **LXCardTamarin-Extension.zip** into a folder you will keep. Open `chrome://extensions` or `edge://extensions`, enable developer mode, choose **Load unpacked**, and select the folder containing manifest.json. Managed devices may block this.

Open a normal web page with the destination field visible. Click LXCardTamarin in the browser's extensions menu. Keep the original tab selected in its own window. In the separate editor, open your JPEG and review the draft. Select the destination by name, choose **Preview fill**, check the site and text, then choose **Fill field**. Existing content is replaced. Use **Undo fill** before closing the preview if the same field is unchanged. Recheck the website before posting.

If a field is missing, open its form and refresh the list. If the page navigates, click the extension again. If a website rejects the change, check its form and use Copy if needed. Undo cannot reverse site activity. To uninstall, remove the extension from the browser's extensions page. To revert, load a previous trusted folder if available. This is the first version.

## Scope and privacy

- Only `activeTab` for the clicked tab and `scripting` for an isolated top-level form operation. No permanent host grants, shortcuts, external services, uploads, telemetry or form submissions. Websites can respond to input and save it immediately.
- Only visible editable plain text areas and text inputs labelled for image descriptions. Password, disabled and read-only controls are excluded. Rich editors, embedded frames, browser pages and protected sites are unsupported. Check the numbered field carefully, especially if names repeat.
- Photos stay local and unchanged. Only IFD0 ImageDescription (ASCII or UTF-8) and XPComment (UTF-16LE) are considered. No GPS, device tags, nested directories, XMP, IPTC, OCR or generated descriptions. Previews omit rotation and color profile metadata. A caption itself can disclose sensitive information.
- Up to 24 JPEGs per set, 32 MiB and 64 megapixels each. The scanner examines at most 2 MiB of header data, 512 segments and 512 IFD entries. Candidate size is capped at 8 KiB, draft length at 4096 UTF-16 units. Invalid or unsupported data may yield no text or a rejected file.
- English first. Choose English or 简体中文 at any time. Only the explicit language preference is saved locally if possible. The file and extension may have separate preferences. Switching never translates filenames, captions or JSON keys.

## Source and tests

Extract **LXCardTamarin-Source.zip**. In the project folder use Node.js 20+ and `node build.cjs` to reproduce LXCardTamarin.html from extension files. Run `node --test tests/core.cjs` without dependencies. See [test instructions and measured scope](docs/testing.md) and [rights](RIGHTS.md). SHA256SUMS.txt covers the HTML and both archives.
