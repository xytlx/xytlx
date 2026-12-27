# Local verification · 0.1.0

Desktop tests on 2026-12-27 used Windows 11 (22631), Node.js 24.22.3 and Playwright 1.62.1. Chrome 158.0.8127.108 and Edge 159.0.4402.78 were run as installed desktop channels in headless mode with separate fresh profiles. No daily profile, public account or real photo was used.

| Platform | Offline HTML | Unpacked MV3 |
| --- | --- | --- |
| Windows 11 / Chrome | Tested | Tested |
| Windows 11 / Edge | Tested | Tested |
| macOS | Untested | Untested |

## Reproduce

Use the root of the extracted source with Node 20+ and the following commands. Substitute actual absolute paths to the HTML and the directory containing the unpacked manifest. For browser checks, Playwright must be resolvable by Node and the selected desktop channel must support CDP Extensions.loadUnpacked and Extensions.triggerAction. No package is needed to run the product or core tests.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXCardTamarin.html" chrome
node tests/browser.cjs "/absolute/path/LXCardTamarin.html" msedge
node tests/extension.cjs "/absolute/path/unpacked" chrome
node tests/extension.cjs "/absolute/path/unpacked" msedge
```

The browser tests keep separate temporary profile folders. Optionally set CARD_QA to an existing writable directory for these profiles and screenshots. AXE_PATH enables the additional local axe-core checks with a supplied axe.min.js. The screenshots in a single output directory use the same filenames between runs.

## What was checked

- Seven core tests cover both TIFF byte orders, short inline text, external offsets, XPComment, ignored tags, malformed lengths, invalid encodings, control characters, literal markup and reviewed-only pairs.
- The file URL runs with networking disabled. Checks include generated samples, no-caption writing, invalid files, literal text, keyboard access, switching and remembering the language, invalid and unavailable storage, protecting edits, practice fill and undo, and reading the actual JSON downloads.
- Offline desktop layouts were checked at 960, 1280 and 1440 CSS pixels with additional 125% and 200% CSS zoom checks. A short 1280 × 680 window verifies language controls stay visible. CSS zoom does not measure OS scaling or browser chrome.
- The extension is installed from the unpacked folder and activated through the toolbar action in CDP. A routed, synthetic HTTPS form is then exercised offline. Tests inspect the actual target value and input event, preview before writing, undo, prevention of stale writes after edits or element replacement, length limits, password exclusion, tab isolation, restricted-page feedback, reopening and storage failures.
- Local axe-core checked the offline English, Chinese and empty states and the extension fill result. A rendered accessibility tree and keyboard controls were also exercised. This is limited coverage, without a screen reader or formal conformance certification.

To check manually, load the unpacked extension, open an ordinary test form, select a field, and change it from the page while the preview is open. Applying must stop. Return to the editor, reselect, fill and undo. Check what the site actually retained. Real-world site integrations and organization-managed browser policies vary.
