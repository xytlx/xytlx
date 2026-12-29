# LXOutputFjord 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Turn a local notebook into a static report. Keep the plots, tables and explanations you need, choose which cells show code or run numbers, and share a single HTML file readers can open offline.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [Rights](RIGHTS.md)

## Open and use

Double-click **LXOutputFjord.html** in a current desktop Chrome or Edge browser. Keep JavaScript enabled for the editor. The exported report needs no JavaScript. No server, kernel, account, extension or installation is needed.

1. Explore the synthetic sample or choose **Open notebook** and select a UTF-8 nbformat 4 `.ipynb` file. The original stays unchanged.
2. Click a cell name to inspect its contents. Check **Code**, **Run #** or **Output** to include that part. Output also controls Markdown and raw text. A dash means there is nothing to select. Column headings toggle a whole column in the current list.
3. **Errors** includes error outputs and stderr. **Blank** finds cells with no meaningful source or output. Filters affect the list only. **Reset** hides all code, run numbers and results of error cells, and restores the other supported outputs.
4. Inspect the preview. Use **Print preview** for the continuous draft, then **Print** for browser pagination. Disable browser headers and footers if they show a local address. **Export HTML** downloads `report.html` using your browser's download settings.

![Cell visibility controls and a synthetic tide report](docs/preview.png)

## Privacy and format

Only files you choose are read. Work stays in memory and is replaced on the next successful open or reload. The app saves only a manually chosen English or 简体中文 preference in local storage. English is the initial and fallback language. A browser that blocks local storage can still switch for the current session. File URL storage policies vary.

The report is built from selected fields. It excludes the original notebook, metadata, unchecked fields, scripts, linked resources and interactive media. **Review every included result.** A visible plot, table, message or traceback can repeat hidden source or expose sensitive information. This tool does not redact visible data or verify reuse rights. Browser downloads and printed files remain on your device.

- Code and raw text are literal. Markdown supports simple hash headings and paragraphs. Complex formatting, math and link syntax remain text. Very long Markdown cells use plain text. Plain text tables keep monospaced spacing. HTML-only tables are omitted.
- Each display result uses the first supported PNG or JPEG, with plain text as fallback. Images are decoded and redrawn. JPEG recompression can change pixels. Invalid or excessive images are skipped. No SVG, HTML rendering, attachments, widgets or remote embeds. A notice counts results with omitted formats, even when a fallback is available.
- Up to 16 MiB of input, 1,000 cells and 3,000 output entries. Each raster is limited to 3 MiB, 4,096 pixels on either side and 8 million pixels. The decode budget is 100 attempts and 20 million pixels, with 20 MiB for encoded image URLs. The complete report must fit in 24 MiB. If the selection is too large, deselect items. For an oversized input, use a smaller notebook.
- Requires a modern desktop browser with Canvas and image decoding support. Windows Chrome and Edge were tested. macOS was not tested.

## Source and checks

The standalone HTML is the ready-to-use file. The optional **LXOutputFjord-Source.zip** contains the source and tests. Extract it, enter the versioned folder and run the following with Node.js 20 or newer. The build and core tests use built-in modules only.

```sh
node build.cjs
node --test tests/core.cjs
```

The build recreates `LXOutputFjord.html` beside the sources. See [testing](docs/testing.md) for browser checks. The checksum list covers the HTML and source archive. This initial version has no persistent document format or migration step. To remove it, delete the app file. Keep any reports you need.

[MIT](LICENSE) © 2026 xytlx
