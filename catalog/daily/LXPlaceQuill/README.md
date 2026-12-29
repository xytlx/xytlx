# LXPlaceQuill

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Find a saved place across GPX and KML exports on your computer. Compare matching names with their coordinates, folders and source files, then save just the results you need. Everything runs in one offline HTML file.

![English interface showing a sample place list, categories and a coordinate plot](docs/preview.png)

## Open the app

1. In the release assets, save **LXPlaceQuill.html** to a folder you can find. The source ZIP is for rebuilding the app.
2. Double-click the HTML file on Windows or macOS. If it opens in an editor, use **Open with** and select a current desktop browser. No server, account or package installation is needed.
3. Try **Same names** in the fictional sample. Compare the two entries for Stone Gate. Click **All places** to clear the filters.

The interface starts in English. The top bar switches between English and Simplified Chinese. The app remembers your explicit choice when local storage is available. Switching languages preserves your search, selection, height unit and imported text.

## Search your files

- Choose **Import files**, drag one or more files onto the page, or choose **Add folder** where supported. The folder picker includes subfolders. A browser may label this action “Upload” even when reading files locally.
- The first successful import replaces the sample. Later imports append records, including repeated imports of the same file. If no valid points are found, the current index stays in place. Open **Import report** for a breakdown by file.
- Press **/** and type part of a name, description, category or filename. Separate terms with spaces to require all of them. Select a source or category to narrow the list. Press the up and down arrows in the list to move between places.
- **Same names** compares nonempty names across the full index, ignoring case, extra spaces and Unicode compatibility differences. Select a duplicate and use **Compare** to see the whole group, even across filters. No entries are merged. Repeated filenames get separate source numbers.
- Select a dot or a row to read its details. The chart scales latitude and longitude independently. Points can overlap. Use the list for individual records. The chart is unsuitable for navigation or measuring distance.
- **Export CSV** saves all matching records in the current order, including coordinates, source numbers, descriptions and heights in the chosen unit. Headers follow the interface language. Save the CSV somewhere private. The app prefixes formula-like text with an apostrophe and quotes text fields.
- **Clear index** asks for confirmation. It only clears the active page. Reloading returns to the sample. Reimport your original files to restore the index.

## Input and privacy

Use your own UTF-8 exports. GPX reads top-level `wpt` elements, their `desc` and `cmt`, and `type` with a fallback to `sym`. KML reads Placemark Point geometries, including those inside MultiGeometry, and uses the nested Folder names as the category. Routes, track samples, lines, polygons, external links, styles, map tiles and archives such as KMZ are excluded.

Coordinates must be finite decimal degrees within ±90 latitude and ±180 longitude. KML uses longitude first and one tuple per Point. GPX elevation and the optional KML third component start in meters. Height display and export round to two decimal places. A KML altitude mode can be relative, absolute or clamped. A clamped value may be ignored by a map viewer. Missing heights stay blank in CSV.

Limits are 8 MiB per file, 32 MiB per batch, 100 source files and 20,000 places per index. Deeply nested containers and excessive expanded text are rejected. Split large collections. The app blocks DTDs and processing instructions other than the XML declaration. Descriptions are plain text. It never loads online maps, sends coordinates or saves an index to browser storage. Files you download remain on disk.

## Build and verification

With Node.js available, extract **LXPlaceQuill-Source.zip**, open its top-level folder in a terminal and run `node build.cjs`. Open the generated **LXPlaceQuill.html**. The build uses only Node.js built-ins. See [Testing](docs/testing.md) for repeatable checks and platform coverage. The macOS instructions describe the intended workflow and have not been verified on a Mac.

[Release notes](CHANGELOG.md) · [Rights and attribution](RIGHTS.md) · [MIT license](LICENSE)
