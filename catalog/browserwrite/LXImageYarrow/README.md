# LXImageYarrow

Copy the image URL your browser chose, compare it with the alternatives declared in HTML, or save checked references in a JSON file. Version 0.1.0 includes a standalone HTML workspace and an optional desktop browser extension.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [MIT license](LICENSE)

![Offline workspace with a sample of seven image references](docs/preview.png)

## Try it offline

1. Double-click **LXImageYarrow.html** in a current desktop Chrome or Edge browser. The built-in example shows three images. No server, installation or network is required.
2. Paste HTML over the example or use **Open file** to read UTF-8 HTML. Enter the original page URL for relative paths. The first `base href` in the HTML can override it. For example, `../photo.jpg` from `https://example.org/field/notes/` resolves to `https://example.org/field/photo.jpg`.
3. Select **Find image addresses**. Use the copy icon on a row, or check the rows you want and choose **Export JSON**. Look for `image-references.json` in the browser downloads. The source file is never modified.

**Alt + /** opens action search. Type a few letters and press Enter to focus an action. Esc returns to your previous control. The page URL is used only for resolution. The tool never visits it.

## Read an open page

1. Extract **LXImageYarrow-Extension.zip** into its own folder. Keep the folder in place. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked**, then select the folder containing `manifest.json`. Browser policy may prevent this.
2. Open a permitted HTTP(S) page. For a partial selection, drag across the part of the document containing the images first. Open **LXImageYarrow** from Extensions.
3. Choose **In view**, **Whole page** or **Page selection**, then **Scan images**. The default checks visible element rectangles against the viewport. Overlapping elements may still count. The whole-page option includes offscreen or hidden declarations. Scroll or wait for dynamic content yourself and scan again if necessary.
4. Copy or export before closing the popup. Closing, rescanning or changing scope clears the result. Remove the extension from the browser's extensions page to uninstall.

## Read and select results

- `currentSrc` comes from the live browser. `src` is the declared fallback. `srcset` candidates come from the image or preceding sources in a picture element. Each row keeps its provenance, even when two URLs match. A declared candidate may be inactive, unavailable or unloaded.
- Headings show the image's alt text and, when available, its density-corrected intrinsic size for the current resource or its declared width and height. A candidate's **w** or **x** is a declaration. Offline input cannot establish currentSrc, measure pixels or verify a link.
- Filter by URL, alt text or source. Click an address to expand it. Focus a row checkbox and press **↑ / ↓** to move, **Space** to toggle or **Enter** to copy. When clipboard access fails, copy the selected text manually with Ctrl+C or ⌘C.
- **Select visible** applies to all filtered rows. Export includes every checked row, including hidden selections. **Clear selection** resets all checks. The JSON `references` array contains image numbers, source kinds, resolved URLs, alt text, dimensions, descriptors and applicable media/type hints. Missing alt is null and intentionally empty alt is an empty string.

## Privacy and limits

The extension uses **activeTab** for temporary access to the invoked tab and **scripting** for a single isolated read after Scan. There are no host grants, background scripts, analytics, uploads, remote dependencies or requests for image bytes. Only an explicit English or Simplified Chinese choice is remembered locally where supported. English is the default. The two editions have separate preferences.

Use only content you may inspect. Review URLs, parameters and alt text before sharing. Signed links can disclose private access. Only HTTP(S) references without embedded credentials are accepted. Data, blob and local file URLs, CSS backgrounds, shadow trees, frames, canvas, custom lazy-load attributes and network-only assets are outside scope. HTML is parsed inertly. The reader handles ordinary width and density candidates without simulating the browser's resource selection.

Limits include 2 MB for imported files, 2 million characters for pasted markup or collected fields, 500 images, 1,500 references, 100 picture sources per image and a bounded traversal and output size. Reduce the range or fragment if prompted.

The source archive contains the extension folder and the offline build. For rebuilding use Node.js 22+ and `node build.cjs`. See [test evidence and replay](docs/testing.md) and [rights](RIGHTS.md).
