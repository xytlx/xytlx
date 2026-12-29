# LXIconWaxbill

Build inline MCP icon declarations from your PNGs, compare light and dark variants, and repair existing icon lists offline. [简体中文](README.zh-CN.md)

![The desktop editor comparing two original bird icons](docs/preview.png)

## Start in the browser

1. Double-click **LXIconWaxbill.html** in a current desktop Chrome or Edge browser. No installation, account, network or Node.js required. The first launch is English. Select 简体中文 to switch.
2. Choose **Import PNG** or drop one or more files onto it. The first import replaces the sample, then further PNG imports append. For an existing list, choose **Import MCP JSON**, paste JSON and import. Choose a group when prompted. Each JSON import replaces the set. Use Undo to recover.
3. Set each row to Light, Dark or Both. Both omits theme. Select a row to move, replace or remove it. **Add size** creates a smaller copy with the same aspect ratio and theme. Choose a target pixel width under the previews, or use Fit to inspect edges. The rail shows capped thumbnails. The two canvas captions show source dimensions.
4. Check **Report**. Corrected field case, MIME or size declarations are ready to review. Replace invalid bytes or addresses. Pick a valid theme, or remove duplicate size and theme pairs. Export stays disabled while an error remains. **Save report** writes icon-report.json, including source names and diagnostics.
5. **Export JSON** downloads mcp-icons.json. Copy its icons field into your serverInfo or tool definition. **Copy** copies the full fragment and offers a text fallback when clipboard access is unavailable. Preview text is shortened. Re-import the exported JSON to verify the set.

Alt+/ opens action search. Type a keyword, press Enter to focus a control, or Esc to return. The guide is available from the top bar. Undo retains up to 12 changes in memory. Export before closing or refreshing.

## Input and privacy

Use a plain icon array, an object with icons, serverInfo, a single tool, a tool list or an MCP result wrapping these fields. For several tools, work on one icon group at a time. Only the icons fragment is emitted. Unrelated fields are never copied. A preview prefers theme-specific images, then falls back to unthemed ones, using the nearest width in that group. Actual clients may choose differently or ignore icons.

The editor accepts up to 24 static non-interlaced PNGs per set, at most 256 KiB each, 1–1024 px per side and 2 MiB per input or encoded set. It checks PNG signature, chunk boundaries, CRC, supported headers, compressed rows, filter types and indexed palette references. These are application limits. This is not a general PNG conformance test. Animated or interlaced images need re-exporting. The editor accepts canonical Base64 and never retrieves URLs. It does not edit files in place.

Original image bytes and metadata survive embedding. Resized copies are re-encoded. Share only material you have rights to use. Only your explicit language choice is stored locally. The browser handles downloads and clipboard access. The application has no telemetry, server or external assets.

## Use the MCP service

Extract **LXIconWaxbill-Adapter.zip** into its own folder. With Node.js 22+ installed, configure a local stdio server using command `node` and the absolute path of main.cjs as its only argument. In the source archive this is adapter/main.cjs. Reconnect and call **lxiw_icons**. Supply either icons with src or base64, or document with the original MCP JSON. Set language to zh-CN for Chinese diagnostics. Select a group index starting at zero for a multi-tool input. See [the adapter guide](adapter/README.md) for a working JSON-RPC sequence, limits and output. The service validates and normalizes declarations. Interactive preview and resizing are browser features.

## Build and verify

Extract **LXIconWaxbill-Source.zip**. From its top-level directory use Node.js 22+ for the commands below. The first three need no packages. Browser tests require Playwright available to Node and the corresponding installed browsers. Substitute your absolute HTML path.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/LXIconWaxbill.html" chrome
node tests/browser.cjs "/absolute/path/LXIconWaxbill.html" msedge
```

Version 0.1.0 is the first local build. Compare file hashes against SHA256SUMS.txt before use. To remove it, close the page, remove the client entry and delete the extracted files. See [testing notes](docs/testing.md), [rights](RIGHTS.md) and [MIT license](LICENSE).
