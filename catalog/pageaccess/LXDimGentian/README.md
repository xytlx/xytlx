# LXDimGentian

Dim photos on a bright page without changing the text. Keep a diagram at its original brightness, choose background images separately and undo everything in one click.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [Rights](RIGHTS.md)

![Offline comparison in English](docs/preview.png)

## Preview an image offline

Double-click **LXDimGentian.html** in a recent desktop Chrome or Edge browser. No installation, server or internet connection is required.

1. Try a sample or use **Open image**. You can drop a PNG, JPEG or WebP on the window. One local file is kept at a time. The next successful import replaces it. Limit each file to 20 MiB and 32 megapixels.
2. Drag the dial vertically or use the slider. Compare both sides by dragging the divider, or hold **Hold to see original**. Use **Background** to preview a separate setting on an opaque image. Exemption applies to the selected preview in both modes.
3. **Export style notes** downloads a text file with the settings and CSS for your own page. It includes the background setting after you try Background. It leaves out the file name and image. Match the settings manually in the extension. **Reset** restores the initial adjustments without closing your image.

Use Alt+/ to find an action. Enter focuses the first match. Esc returns to the previous control. English is the default even on a Chinese system. You can switch to Simplified Chinese at any time.

## Adjust a live page

1. Extract **LXDimGentian-Extension.zip** into a folder you will keep. In Chrome open `chrome://extensions`. In Edge open `edge://extensions`. Turn on **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`. From source use the `extension` folder.
2. Visit a regular web page, open LXDimGentian from Extensions and click **Dim images**. Adjust the two sliders independently. **Pick background** opts in one background. **Exempt image** restores a specific image. Repeat either pick to reverse it. Click the target or use arrow keys and Enter. Esc cancels selection.
3. Use **View original** to compare, or enable restoration on hover. Move the panel to the other side with ↔. The minus button collapses the panel without undoing adjustments. Use **Scan again** for new images. **Undo & close** or a page reload clears adjustments. Remove the extension on the extensions page. To update an unpacked copy, replace its files, reload the extension and refresh old tabs.

## Limits and privacy

- Recent desktop Chrome or Edge with Manifest V3. Restricted pages such as browser settings and extension stores block injection. Try a regular HTTP(S) page if the icon shows an exclamation mark. Policies may disable unpacked extensions.
- Only HTML images in the top document and explicitly chosen CSS backgrounds are in scope. Frames, shadow trees, pseudo-elements, inline SVG, canvas and video are outside the scan. Images with inline important filters are skipped. Values describe a brightness multiplier, not measured luminance. No automatic classification.
- Background dimming multiplies the background with a neutral shade. Prefer one opaque layer. Transparent areas, partly filled containers, pre-existing blend modes and multiple layers can give different results. Text colors stay unchanged but contrast against the new background may change. Restore diagrams before making color decisions.
- Page changes, transitions or strong site styles can interfere. Rescan or reload. No site rules are saved. The extension adds a panel, an isolated stylesheet and temporary attributes on the page. Page scripts may observe those changes. Avoid using the picker on sensitive actions.
- **activeTab** grants temporary access after clicking the toolbar action. **scripting** injects bundled code in that tab. **storage** stores only the explicitly chosen language in local extension storage. No permanent host access, browsing history, image uploads, analytics or remote code. The offline file keeps its own language preference in local browser storage. Blocked storage only affects remembering the preference. Neither product edits source images.

## Build and verify

The source archive contains the generated HTML and the complete unpacked extension. Use Node.js 22+ in the source folder for `node build.cjs` and `node --test tests/core.cjs`. Browser checks use an existing Playwright installation as described in [testing](docs/testing.md). There are no runtime packages.

MIT © 2026 xytlx.
