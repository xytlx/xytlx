# Reproducing the 0.1.0 checks

Tested on Windows 11 (build 22631) using Node 24.22.3, Playwright 1.62.1, desktop Chrome 158.0.8127.108 and Edge 159.0.4402.78. These are headless runs of the installed browser channels. No macOS, screen reader, third-party site or signed store installation was tested.

From the extracted source root, use Node.js for the build and core tests. The browser commands additionally require a local Playwright installation on the Node module search path, installed Chrome and Edge with the CDP Extensions domain and permission to load an unpacked extension in a fresh test profile. No such tools are needed to use the product.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "ABSOLUTE_PATH_TO/LXFoldHickory.html" chrome
node tests/browser.cjs "ABSOLUTE_PATH_TO/LXFoldHickory.html" msedge
node tests/extension.cjs "ABSOLUTE_PATH_TO/EXTRACTED_EXTENSION" chrome
node tests/extension.cjs "ABSOLUTE_PATH_TO/EXTRACTED_EXTENSION" msedge
```

Use the HTML from the release and the directory containing the manifest from the extension ZIP. To run browser tests directly from the source tree, the corresponding arguments are LXFoldHickory.html and extension. Optionally set AXE_PATH to a local axe.min.js for full default axe checks in the reader and LX_SHOTS to an existing screenshot output directory. The extension test leaves its isolated profile in the test temp directory. It uses synthetic content via offline Playwright routing and CDP to load the unchanged manifest and invoke the browser action. It does not use your normal profile.

## Observed results

- Seven core tests passed. Indentation, nested counts, independent inclusive thresholds, path reveal, view round trip, 20,000 code lines, invalid state and language fallback are covered.
- Reader passed on both browsers. Tested file launch, keyboard navigation, example, invalid indentation, literal markup, protected replacement, CRLF preservation on text file import, large code import, JSON download and reload, invalid preferences, blocked storage and switching languages. The desktop matrix uses widths 960, 1280 and 1440 with effective 100%, 125% and 200% layouts via viewport and device scale emulation. It checks horizontal page overflow. This is not OS zoom testing. Default axe runs reported no violations in the two sampled reader views. This does not establish full accessibility conformance.
- Extension passed on both browsers. Tested toolbar invocation, pre-activation isolation, nested lists, articles, comment roles, long and short code, Enter and Space, invalid thresholds, ancestor reveal, repeated activation, panel movement, minimized restore access, language selection, storage failure, empty and protected pages, and explicit rescanning. A second tab remained unchanged. Original body markup, node identity, a click listener, form draft and native disclosure state survived restoration on the fixture.

If a page replaces content after a scan, restore and scan again. No ongoing page observer is installed. Results on arbitrary sites depend on visible markup.
