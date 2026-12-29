# LXAsideMallow 0.1.0 test record

Local checks on 2026-12-29 used original, synthetic text. No private document was needed.

| Platform | Runtime | Observed |
| --- | --- | --- |
| Windows 11 23H2, build 22631 | Node.js 24.22.3 | 21 parser tests and 2 real stdio process tests passed |
| Windows 11 23H2 | Chrome 158.0.8127.108 | Offline file workflow passed |
| Windows 11 23H2 | Microsoft Edge 159.0.4402.78 | Offline file workflow passed |
| macOS | Desktop browsers | Not tested |

Playwright 1.62.1 drove installed desktop browser channels in isolated headless contexts. Checks covered English startup with Chinese locale, manual two-way language changes, invalid and unavailable preferences, sample and empty states, line navigation, a long filename, selective conversion, Alt+/ focus and Escape, UTF-8 rejection and recovery, inert markup, report contents and byte comparisons of a CRLF download. No HTTP requests or page errors were observed. The browser script checks layout at desktop viewport sizes and a reduced CSS width for zoom, including a dark color scheme check. Screen reader interaction and third-party rendering engines were not tested.

Parser checks include each cross-format direction, same-format identity, folding, custom and suppressed titles, aliases, mixed line endings, nested blocks, fences, BOM handling, invalid selections and size limits. Stdio tests send JSON-RPC messages through the real entry point and verify negotiation, discovery, calls in both languages, bad input and recovery.

## Repeat

From the source root with Node.js 22 or newer, run the first two commands. For the last two commands, ensure Playwright is resolvable by Node and the named browsers are already installed. Use an absolute path to the standalone HTML.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
node tests/browser.cjs "<absolute-path-to-LXAsideMallow.html>" chrome
node tests/browser.cjs "<absolute-path-to-LXAsideMallow.html>" msedge
```

To test the separately extracted adapter, run `node tests/adapter.cjs "<absolute-extracted-adapter-directory>"`. An optional ASIDE_CAPTURE environment variable pointing to an existing test directory enables three example screenshots.

For a manual check, open the HTML offline, choose GitHub on the sample and look for three loss entries on lines 6 and 9. Uncheck the second block. The title and fold marker on line 6 should remain in the downloaded Markdown. The JSON report should now have one title change. Try an invalid UTF-8 file and check that the draft is unchanged. Switch languages and confirm selection survives. Reload only after saving the draft.
