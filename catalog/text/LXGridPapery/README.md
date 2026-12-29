# LXGridPapery

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Make graph paper for a printer or a whiteboard in one offline HTML file. Export a true-size vector PDF and a transparent PNG from the same grid.

[Instructions in Simplified Chinese](README.zh-CN.md) · [Testing](docs/testing.md) · [Release notes](docs/releases.md) · [MIT license](LICENSE)

![LXGridPapery showing a landscape A4 grid, page controls, ink colors and export buttons](docs/preview.png)

## Open the app

1. Save `LXGridPapery.html` from the version 0.1.1 distribution to a local folder. The source ZIP is for rebuilding.
2. Double-click the HTML file. If it opens in an editor, use **Open with** and select a current desktop browser. The app needs JavaScript. No server, installation or account is required.
3. Click **Export PDF** to try the A4 example. Look in your browser’s downloads. For a digital sheet, choose **Whiteboard** and click **Export PNG**.

English is the initial language. Use the top-right controls to switch between English and Simplified Chinese without losing edits. Only the language preference is stored locally. If storage is blocked, the choice lasts until the page closes or reloads. No files or settings are uploaded.

## Set up the sheet

- Pick a preset or type a width and height. The arrows swap the dimensions. Changing units keeps the physical size. One inch equals 25.4 mm or 96 board pixels.
- Set cell size and minimum margin. The app centers complete cells and measures to the outer line centers. Each edge may have extra space. At zero margin a stroke on the paper edge may be clipped.
- Use **Major line every** to count cells between heavier lines, starting at the upper left. Enter 0 for uniform lines. Pick colors and widths separately or choose an ink preset.
- **Blueprint** boosts contrast on a blue background for inspection. **Print view** shows the ink on white. Preview zoom is relative to the fitted page and does not affect the files.

## Get the right scale

**Paper.** Open the PDF, select the matching sheet and print at **Actual size (100%)** with page fitting disabled. Check ten 5 mm cells with a ruler. They should span 50 mm. Increase the margin if the printer clips the outer grid.

**Whiteboard.** Pick 1× for native pixels, 2× for extra detail or 0.5× for a smaller file. Insert the PNG into the board, keep its aspect ratio and lock it behind the writing layer if possible. It is a static image. Pen strokes cannot snap to it. Thin lines may fade when zoomed out. Increase line thickness or resolution if needed.

**Batch.** Open **Batch**, choose **Add current sheet**, then close the panel. Change the grid and repeat. **Download ZIP** saves a PDF and PNG per snapshot. Export before reloading or closing the page. Reset only restores the current mode’s example.

PNG output is limited to 8192 pixels per side and 24 million pixels per file. Lower the resolution if PNG is unavailable. A batch holds up to eight sheets and 48 million pixels in total. The PDF remains available when only the PNG limit is exceeded.

## Build from source

Extract `LXGridPapery-Source.zip`. In the extracted version directory, run `node build.cjs` with Node.js 24. Open the resulting `LXGridPapery.html`. The build uses only built-in modules. See [test instructions](docs/testing.md) and [rights information](RIGHTS.md).
