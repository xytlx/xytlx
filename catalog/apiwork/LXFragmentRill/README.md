# LXFragmentRill 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Build one standalone GraphQL document from an operation and shared fragments across local files. Trace a missing or circular reference to its original line before exporting. Everything runs offline, without executing a query.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT license](LICENSE)

![The sample operation with five linked fragments](docs/preview.png)

## Start

Double-click **LXFragmentRill.html** in a current desktop Chrome or Edge with JavaScript enabled. Keep the HTML alone for everyday use. The source ZIP is for inspection and rebuilding. No server, installation, account, schema or network permission is needed.

1. Choose **Import files** to select several UTF-8 .graphql or .gql documents, or choose **+** to paste. The first import replaces the untouched example. Later imports append files.
2. Search for an operation and choose it on the left. Select a dependency, file or issue to open the original line. Use **Edit file** to repair the in-memory copy. Return to **Assembled** to inspect the result.
3. **Copy** or **Export .graphql** includes the operation followed by each required fragment once, in depth-first order of first use. When clipboard access fails, copy the selected text manually. Folding changes the view only. **Format** adjusts whitespace between tokens in the output, preserving literals, arguments and directives.

Try ProductDetails in the example. Five fragments are included. ShippingInfo is unused across all operations and stays out of the output. The file markers point to source lines. The gutter in Assembled counts lines in the exported document.

## What gets saved

**Save library** downloads a plain JSON file containing all file names, text and the selected operation index. Import that file by itself to reopen it. Use the menu beside Save library to clear the session or restore examples. Original files are never overwritten. Save before closing or reloading. Downloads and clipboard contents can contain sensitive text.

The page only reads files you select. It never contacts a server or evaluates source text. The manual English / 简体中文 choice is the only local storage entry. Missing or invalid preferences start in English. When storage is unavailable the switch works for the session.

## Scope

- Handles executable queries, shorthand, mutations, subscriptions and named fragments. Inline fragments do not create dependencies. The first-reference tree lists a shared fragment once and caps visual indentation at four levels. Traversal continues to the end.
- Reports missing, ambiguous, cyclic and duplicate references or definitions. Unused means unreachable from all operations. Missing or cyclic references outside the chosen operation do not block its export. Structural parse errors in any file block export until repaired.
- This is a structural scanner. It cannot certify complete syntax, directive rules, variable use, types, schema compatibility or execution safety. Separate schema definitions and embedded host-language templates before import. Comments outside selected definitions are omitted from standalone output. The library retains the original source. Browser editing may normalize line endings.
- Maximum 100 files, 500,000 UTF-16 code units in the library, 4,000,000 bytes per import batch, 150,000 tokens per file and 256 levels of delimiter nesting. Large previews load in sections. Export uses the entire result.

## Build and test

From the extracted source directory with Node.js 20 or newer, run `node build.cjs` to recreate the standalone HTML using built-in modules. Run `node --test tests/core.cjs` without dependencies. For the optional Playwright browser suite, see [testing](docs/testing.md). Windows desktop runs are recorded there. macOS has not been tested.

Version 0.1.1 is the first local release. Keep a copy of the HTML and a saved library before changing versions. Use the two entries in SHA256SUMS.txt to check the HTML and source ZIP.
