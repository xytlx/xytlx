# LXFeedTerrace

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Flatten nested RSS folders into one level of OPML categories. For example, a feed filed under **Science → Earth → Oceans** moves to a folder named **Science / Earth / Oceans**. Review repeated URLs and name collisions before moving to a new reader.

![English workspace showing a three-level source tree, eight output folders and a renamed folder](docs/preview.png)

## Open the app

1. Save **LXFeedTerrace.html** from the distribution to a folder on your computer. Keep the .html extension. No installation, account or server is required.
2. Double-click the file on Windows or macOS. If it opens in an editor, use **Open with** and choose a current desktop browser. See [tested platforms](docs/testing.md).
3. Explore the built-in sample. Select a folder to see its source and feed addresses. The top bar switches between English and Simplified Chinese. English is the default. The browser remembers an explicit choice when local storage is available.

The source archive is for rebuilding the app. If you only have **LXFeedTerrace-Source.zip**, extract it, open a terminal in the extracted project folder and run `node build.cjs` with Node.js 24. This creates the standalone HTML file. No packages are required for the build.

## Move your subscriptions

1. Export a subscription list from your current reader and keep an untouched backup. Choose **Open OPML** or drop one or more UTF-8 files. Each successful import replaces the view. A batch produces one combined copy.
2. Choose a separator that your target reader displays well. Check the highlighted paths and expand rows to see the actual addresses. **Repeated URL** marks an address kept in multiple entries. **Renamed** marks a path that would collide with another name.
3. Choose **Export OPML**. Look for `subscriptions-flat.opml` in your browser downloads. Test it in a spare reader profile first. Export from that reader, then use **Compare file** to compare the returned list against the current preview.

**Compare file** checks folder paths, feed labels, exact URLs and occurrence counts. Order is ignored. A move or rename can appear as one missing and one extra item. The view lists the first 50 differences and counts them all. Changing the output settings clears this comparison.

## What survives

- Each folder with direct feeds gets one full-path label. Empty leaf folders are included, intermediate names are encoded in paths, and root feeds stay unfiled.
- Matching full paths receive a suffix such as ` (2)` or ` #2`. The first keeps its spelling. Matching trims outer whitespace, applies Unicode NFKC and lowercases the key. Reserved literal names are skipped when assigning numbers.
- The output is an OPML 2.0 subscription list. It carries category names, feed labels and feed URLs. Other metadata, site links, tags and read state are omitted. Display labels use the source text, then the title, then the feed URL as a fallback.
- A reader can merge repeated addresses, change titles or discard folders. This tool cannot change the reader’s behavior. A flattened name cannot reliably reconstruct the original tree. Use your backup to start over.

## Limits and privacy

Use trusted lists. The app never fetches feeds, follows external references or uploads files. Only the language preference is saved by the app. Downloads and browser history are managed separately by your browser. Private feed URLs can contain tokens. Inspect them before importing or sharing a copy.

Use UTF-8 OPML with named folders and `xmlUrl` feed entries. Limits are 32 files per batch, 32 folder levels, 6,000 outlines and 8 MiB in total. The output must fit too. Split larger lists. DTDs, entity declarations, external includes, processing instructions other than the XML declaration, malformed XML and unsupported links are rejected. A rejected batch leaves the previous preview available.

The URL filter accepts HTTP and HTTPS domain names on default ports. It rejects credentials, IP literals, single-label hosts, common local suffixes and unsafe characters. It does not resolve DNS, check redirects or certify a destination. Review addresses before a reader goes online.

[Testing and build instructions](docs/testing.md) · [Release notes](CHANGELOG.md) · [Rights](RIGHTS.md) · [MIT license](LICENSE)
