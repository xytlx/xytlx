# Test evidence for LXRunVellum 0.1.0

Checked on 2026-12-26 using synthetic records only. This is a local development and packaging check.

| System | Browser or runtime | Evidence |
| --- | --- | --- |
| Windows 11 | Node.js 24.22.3 | 10 core tests passed, including UTF-8 chunk boundaries, oversized and damaged input, mirrored records, summary preservation, sibling replies, missing context, overlap and Markdown fences. |
| Windows 11 | Edge 159.0.4402.78 | Desktop workflow passed. Extra 16,128,963-byte import with 20,000 turns showed 20,000 hits and opened the record labeled 19752 in context. |
| Windows 11 | Chrome 158.0.8127.108 | Desktop workflow passed in an independent browser context. |
| macOS | Desktop browsers | Not tested. |

The browser suite uses Playwright 1.62.1 with isolated, offline contexts in a Chinese browser locale. It exercises English first use, manual switching without losing state, reopening, invalid preferences, storage denial, the built-in archive and synthetic mixed exports. It tests repository and directory filters, compaction navigation, source details, sibling replies, literal markup, duplicate basenames, repeated import, a damaged line, cancellation, rejection of a 65 MiB file, empty results, reset, keyboard selection, review and actual download contents.

Desktop layout checks use viewport widths of 960, 1280 and 1440 CSS pixels with 100%, 125% and 200% document CSS zoom. These checks simulate zoom within the browser page. They do not measure OS display scaling. The English preview, search results and a Chinese import were inspected at 1440 × 900.

With axe-core 4.10.3 supplied locally, the tested sample, language, report and Chinese archive states returned no automated violations. Accessibility-tree inspection and keyboard tests complement this check. This is partial coverage, with no screen reader certification or blanket accessibility claim.

## Repeat locally

Use a current Node.js runtime, Playwright available to Node and the browser channels installed on the test machine. The app itself requires none of the development tools.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXRunVellum.html" msedge
node tests/browser.cjs "/absolute/path/to/LXRunVellum.html" chrome
```

Replace the example path with your copy of the HTML file. To repeat the optional accessibility checks, set AXE_PATH to a trusted local copy of axe.min.js. The browser suite can write the three screenshots when SHOTS points to a dedicated output directory. Use an empty directory for that purpose.

For a manual check, open the HTML offline, search for harbor, select a matching turn, jump to the compaction, select another message, switch languages and review the excerpt. Confirm that the downloaded file contains just those two texts and generated labels. Clear the archive and load the sample again.
