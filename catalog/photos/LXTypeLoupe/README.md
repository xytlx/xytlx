# LXTypeLoupe

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


Extract a region from a screenshot and check each line against the original before copying it. This portable Windows app keeps multiple selections from one image together.

[English guide](README.md) · [Simplified Chinese guide](README.zh-CN.md) · [Testing and build instructions](docs/testing.md)

![An English LXTypeLoupe window comparing a possible O with a zero in a synthetic sample code](docs/preview.png)

## Getting started

1. Use 64-bit Windows with .NET Framework 4.8 or later. Extract **LXTypeLoupe-Windows-x64.zip** to a local folder and double-click **LXTypeLoupe.exe**. There is no installer. The executable is unsigned. Verify its source and compare the archive digest with the supplied SHA256SUMS.txt before running it.
2. Choose **Open image** and pick a local PNG, JPEG or BMP you have permission to use. Drag a rectangle around one text block. **All** selects the entire image. **Fit** resets the zoom.
3. For automatic recognition, select **Set up OCR**. Choose an already installed, trusted local Tesseract 5 executable named `tesseract.exe` and check the full path before confirming. This choice lasts until exit. The executable runs with your permissions. Only approve an installation whose program, libraries and language files you trust.
4. Choose the language of the image separately from the interface language. Select **Read area**. With no engine or missing data, type directly on the right. **Add manual area** lets you transcribe another selection without losing earlier work.
5. Select a line to see its enlarged source. Press **F6** to step through possible mix-ups such as O and 0. Choose a character to replace the selection or edit the text yourself. A line number with an exclamation mark indicates a low-confidence word. These are prompts to inspect the image. Always verify the result.
6. Draw another rectangle and read it. Use the arrows by the area count to revisit an earlier selection. **Copy text** and **Save TXT** act on the current area. Select **All areas** to join them in creation order with a blank line between areas.

Save before changing images or closing the app. Text, images, region history and the engine location stay in memory during the session. The top-right language buttons preserve the current work. English is the default. An explicit choice is saved in `LXTypeLoupe.lang` next to the executable when possible. Remove that file to reset the preference. To uninstall, close the app and remove its folder after moving out any saved work.

## Recognition requirements

The executable and the portable archive include no OCR engine or language files. The selected program needs a sibling `tessdata` directory.

| Image language | Files in tessdata |
| --- | --- |
| English | `eng.traineddata` |
| Simplified Chinese | `chi_sim.traineddata` |
| Chinese + English | Both files |

Use a local installation on a fixed or removable drive. Network paths, shortcuts and reparse points are unsupported for images and engine files. The app starts the selected program only on a recognition request, checks version 5, sends a metadata-free PNG crop through standard input and reads TSV word boxes. It does not take screenshots, fetch models, contact a server or monitor the clipboard. The external process is not sandboxed. Clipboard history and files saved to synchronized folders are subject to your Windows settings.

## Controls and limits

- **Ctrl+O**, **Ctrl+Enter** and **Ctrl+S** open an image, read an area and save UTF-8 text. Use **Ctrl+Z** in the current editor to undo an edit before changing areas.
- Use **Ctrl+wheel** to zoom. With the image focused, arrow keys move the selection and **Shift+arrows** resize it. Hold **Ctrl** for one-pixel steps.
- Images can be up to 32 MiB, 16 megapixels and 12,000 pixels per side. Select at least 8 by 8 pixels and at most 8 megapixels. Each image supports up to 32 areas. Each pass supports up to 300 lines with 4,096 characters per line.
- Recognition assumes a single horizontal text block. Columns, varied spacing, blank lines, faint text and visually similar codes can be misread. Select smaller blocks or transcribe manually. Output is plain text in reading order.

## Source and license

**LXTypeLoupe-Source.zip** contains source and tests. See [build and verification](docs/testing.md), [version notes](CHANGELOG.md), [license](LICENSE) and [rights and dependencies](RIGHTS.md).
