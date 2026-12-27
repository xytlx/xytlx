# LXTransferOriole 0.1.0 test notes

## Environment

Windows 11 x64, Node.js 24.22.3 and Playwright 1.62.1. The headless desktop channels used new, separate data directories. No daily profiles or external download sources were used.

| Platform | Browser | Exercise |
| --- | --- | --- |
| Windows 11 | Google Chrome 158.0.8127.108 | Local HTML, unpacked Manifest V3, loopback downloads, popup |
| Windows 11 | Microsoft Edge 159.0.4402.78 | Local HTML, unpacked Manifest V3, loopback downloads, popup |
| macOS | Desktop browsers | Not tested |

## Repeat

From the extracted source directory, use Node 20 or newer. For the two browser scripts, Playwright must be resolvable and the chosen desktop browser installed. Replace the sample absolute paths with your files. Run each browser script again with `msedge` in place of `chrome`.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXTransferOriole.html" chrome
node tests/extension.cjs "/absolute/path/unpacked-extension" chrome
```

The extension test uses a browser-level CDP pipe, isolated profile and temporary local HTTP server. The test folder is retained. To choose a test parent directory set `ORIOLE_TEST_DIR` to a dedicated writable directory. No external service, signing key or store account is required. To include axe checks, set `ORIOLE_AXE` to a trusted local copy of axe-core. Optionally set `ORIOLE_CAPTURE` to a new, empty output directory for screenshots and synthetic snapshots. Run the extension test first so the viewer can load that channel's real export. Files with the same output names in this directory are replaced.

## Checks

- Eight core tests cover whitelisted snapshot fields, action eligibility, estimates, dropouts, reset and pause handling, imports, browser size normalization, icon dimensions, permissions and invalid input.
- The browser script opens the HTML via file URL offline with a Chinese locale. It checks English first use, selection and cursor persistence, both languages, reopening, invalid and blocked storage, keyboard use, dialog recovery, file import, playback, oversized data and long labels. Desktop widths of 960, 1280 and 1440 use CDP viewport and device-scale equivalents of 100%, 125% and 200% in each language. This tests reflow, not the operating system's zoom menu.
- The extension script loads the actual folder using CDP. A local page starts four synthetic downloads, including one without a declared size and a short completed file. The test operates the declared popup document in a stable extension tab to preserve focus while starting several downloads. It checks individual pause and keyboard resume against the real downloads API, unaffected neighboring transfers, export, reopening, page isolation and language persistence. It additionally opens the native toolbar popup via the action API over a restricted browser page and checks its context and layout. No page injection or browser-history clearing is used.
- Unavailable search, rejected pause and clipboard denial use controlled test doubles. The normal transfer controls use the real API. Tests avoid writing to the system clipboard. Real-world server resumability, managed browser policies, screen reader sessions and macOS remain unverified. Automated accessibility checks and inspection of accessible names do not establish WCAG conformance.

The viewer sample and preview are synthetic. A QA screenshot of the extension uses real local transfers at the popup document's design width.
