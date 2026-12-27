# Local test notes for 0.1.0

Windows 11 desktop checks on 2026-12-27 used Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Browsers ran headless with separate temporary profiles, a Chinese locale and no live accounts.

| System | Browser | Offline HTML | Unpacked Manifest V3 |
| --- | --- | --- | --- |
| Windows 11 | Google Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Microsoft Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome, Edge | Untested | Untested |

## Reproduce from the source root

The build and core checks use only Node.js built-ins. The UI tests also need Playwright resolvable by Node and the named desktop browsers with support for CDP Extensions.loadUnpacked and Extensions.triggerAction. Use absolute paths for the standalone HTML and the folder containing the unpacked manifest.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<HTML file>" chrome
node tests/browser.cjs "<HTML file>" msedge
node tests/extension.cjs "<extension folder>" chrome
node tests/extension.cjs "<extension folder>" msedge
```

Set LX_AXE to the absolute path of a trusted local axe.min.js for the optional accessibility checks. LX_SHOTS can name an existing output directory for en.png, zh.png and action.png. The tests leave their new profiles under the system temporary directory or LX_PROFILE_DIR if specified. They do not use a daily browser profile. The offline test creates a disposable, permission-free zoom helper inside its own test profile.

## Evidence and boundaries

- Nine core tests cover title and URL handling, rejected schemes and credentials, clean text output, parsing limits, language selection and four icon sizes. For each of 16, 32, 48 and 128 pixels, a test checks the extension and toolbar mappings, PNG signature and both dimensions from the IHDR chunk.
- The build draws the 32 × 32 PNG directly using the folded-sheet geometry. Both browsers independently decode all four files from the installed extension and verify their natural width and height against the expected sizes. This checks the toolbar assets without assuming which one a physical display will select.
- The standalone HTML runs via file URLs. Checks include English first launch, manual Chinese, reloading, invalid and unavailable preferences, keyboard actions, sample toggles, paste, UTF-8 import, malformed and excessive input, replacement cancellation and exact downloaded text. Native tab zoom covers widths 960, 1280 and 1440 at 100%, 1280 at 125%, and 960 and 1440 at 200%. The tests compare layout and viewport widths, inspect accessible names and run axe on both languages, setup and error states.
- The extension test uses two identical synthetic pages served by offline request interception. It installs the unpacked extension via CDP and invokes the browser action on the active tab. Four eligible cards include one with a query and fragment. Navigation, controls, avatars, same-host links, ambiguous targets, small boxes, ordinary illustrations and articles are checked separately. Assertions cover host filtering, single and bulk controls, keyboard focus, clean URLs, a second untouched tab, dynamic additions, changed titles and destinations, new controls, exact restoration of fixture markup, panel movement and language. The restricted page opens local guidance. Invalid and unavailable preferences are exercised on that guidance page. Axe checks the injected panel and rows.
- A passing automated scan does not establish full accessibility compliance. No live platform, screen reader, human usability study or macOS hardware was tested.
