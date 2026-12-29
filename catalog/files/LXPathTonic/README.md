# LXPathTonic

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md) · [Release notes](CHANGELOG.md)

Check a folder or a list of relative paths before handing files to a Windows user. Compare names, see which entries could collide, and export a review sheet. **The app never renames, moves or uploads files.**

![A folder handoff with the original paths, suggested names and reasons side by side](docs/preview.png)

## Open the app

1. Save **LXPathTonic.html** from the release files to a local folder. This single file is the complete application. Use the source ZIP only if you want to build or inspect the code.
2. Double-click the HTML file. If it opens in a text editor, choose **Open with** and select a current desktop version of Chrome or Edge. No server, account, installation or internet connection is needed.
3. The first view is a working example in English. Select **Simplified Chinese** in the top bar for the Chinese interface. The app remembers only your explicit language choice where browser storage is available.

## Check a batch

- **Choose folder** reads the paths supplied by the browser, including the selected folder name. Some browsers call this an upload. The app uses the names locally and does not read the contents of these files. Empty folders can be missing.
- **Import TXT** reads one or more UTF-8 plain text lists together. **Paste paths** accepts the same format. Select **Check paths** or press Ctrl+Enter or Command+Enter. Escape closes the editor. Each successful import replaces the previous batch.
- Put one relative path on each line. Use forward slashes or backslashes between components. End a directory with a separator. Empty lines are ignored. Spaces are significant. For a filename containing a literal backslash or newline, use folder selection where supported.

Try these three paths together.

```text
Audio/CON.wav
Audio/_CON.wav
Audio/_CON (2).wav
```

The first proposal becomes `Audio/_CON (3).wav` because the simpler alternatives are taken. Select a row to see the reason and related row numbers. **Name conflicts** is a subset of **Needs review**. A marked name may keep its spelling while another entry changes. Search matches both columns.

**Export CSV** and **JSON** include every row, even when filtered or paginated. CSV uses UTF-8 with a byte order mark. Possible spreadsheet formulas receive an apostrophe. Import columns as text or choose JSON for exact original strings. Check reports for sensitive paths before sharing. Closing the page discards the batch.

## Scope and limits

Version 0.1.1 screens common Windows device names, forbidden characters, trailing dots and spaces, direction controls, duplicate paths, file/folder conflicts and case or Unicode variants. A visible ␠ denotes a trailing space in the preview. Proposed paths use forward slashes and NFC normalization. The checker reserves existing sibling names before allocating suffixes and keeps shared directory changes consistent. Input order can break ties.

**Not sure** keeps every entry marked **To verify** using Windows rules as a reference. Absolute paths, drive prefixes and empty or traversal components require manual correction. Length warnings start at 260 UTF-16 units for a relative path or above 255 for a component. The checker cannot see the destination prefix, its existing files, application settings or volume-specific comparisons. Test important transfers on the receiving system.

Each batch is limited to 20,000 paths, 120,000 parts and 4 MiB of UTF-8 text. Each path can use up to 4,096 UTF-16 units. Split larger inputs by independent folders. Separate batches cannot detect conflicts with one another.

## Build and verify

Extract **LXPathTonic-Source.zip**, open a terminal in the extracted project directory, and run the following with Node.js 24.

```sh
node build.cjs
node --test tests/core.cjs
```

The build writes **LXPathTonic.html** beside the build script. [Testing](docs/testing.md) covers browser checks and the Windows test environment. macOS has not been tested.

[MIT license](LICENSE) · [Rights and provenance](RIGHTS.md)
