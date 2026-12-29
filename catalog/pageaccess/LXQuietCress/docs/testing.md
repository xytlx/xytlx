# Verification notes for 0.1.0

Checked on 2026-12-29 using Windows 11 (10.0.22631) and Node.js 24.22.3. Browser runs used the installed desktop channels in headless mode with separate test profiles.

| OS | Browser | Offline reader | Unpacked MV3 extension |
| --- | --- | --- | --- |
| Windows 11 | Chrome 159.0.8154.113 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome or Edge | Not tested | Not tested |

These tests use original fixtures, including an intercepted HTTPS address on the reserved .invalid domain. They do not use accounts, live social feeds or the user's normal browser. Coverage on a specific social network is unverified.

## Repeat

From the extracted source directory run the first two commands with Node.js 22 or newer. The four browser scripts require Playwright available to Node, desktop Chrome and Edge, and permission to load unpacked extensions into a fresh temporary profile. Replace the two example absolute paths with the actual independent HTML file and the unpacked directory containing manifest.json. Use a writable, isolated temporary directory.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path to/LXQuietCress.html" chrome
node tests/browser.cjs "/path to/LXQuietCress.html" msedge
node tests/extension.cjs "/path to/extension" chrome
node tests/extension.cjs "/path to/extension" msedge
```

The builder writes only LXQuietCress.html. Compare it byte for byte with the standalone release file. The extension harness uses the browser debugging protocol for temporary unpacked installation and toolbar clicks inside its own profile. It leaves the extension manifest unchanged. Set AXE_PATH to an existing local axe-core browser script to include accessibility scans of the reader. CAPTURE optionally names an existing directory for test screenshots.

## What the checks cover

- Nine Node tests cover English and Chinese number spans, unlabelled and ambiguous values, explicit metadata, literal JSON bodies, tag boundaries, retained separators, size limits and permission scope.
- Reader tests open a file URL while offline and check for network requests and script errors. They exercise a Chinese browser locale with English first use, both language directions, saved and invalid choices, unavailable storage, single-count reveal, restore, confirmation, bad JSON recovery, literal markup and text overflow at several desktop widths. They verify the saved TXT bytes after revealing one count and the manual copy fallback. Keyboard checks cover Alt+/, Enter and Escape. Automated axe checks on the English and Chinese views supplement visual inspection. They cannot establish full accessibility conformance.
- Extension tests cover an untouched second tab, initial idle state, real action popup, English and Chinese, storage failure, click and Alt-click, the exact numeric highlight ranges, intact host markup, new and changed counts, an empty page that later receives an explicitly marked count, toolbar and popup restoration. They check that a subsequent change stays unmasked after restoration.

## Manual check

Open the HTML, hide the sample counts, reveal one and check the excerpt before saving. Paste “Day 19” and a second line “5 likes”. Only the first line should be exported. Try an invalid JSON object, correct it and verify the preview recovers.

Load the unpacked extension as described in the README. On an ordinary page with a visible “25 likes” label, check that nothing changes until you choose the action. Look for a blue mask over just 25. Verify that the original label remains, then use the toolbar to reveal and restore. On restricted pages the browser can deny access. Try a regular website to resume. No blanket coverage or screen-reader suppression is intended.
