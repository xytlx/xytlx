# Verification for 0.1.0

## Observations

Windows 11 desktop, build 22631. The standalone file and unpacked MV3 extension passed on Google Chrome 159.0.8154.113 and Microsoft Edge 159.0.4402.78. Tests used Node.js 24.22.3, Playwright 1.62.1, separate temporary profiles and synthetic inputs. No extension was added to a daily profile. macOS and Firefox were not tested.

- Seven built-in Node tests covered URL validation, duplicate and bad-line reporting, tag intersections and unions, immutable merges, bulk updates, malformed data, limits and permission scope.
- The offline browser run exercised English startup with a Chinese browser locale, switching both ways, remembered and invalid preferences, disabled storage, retained input, sample isolation, filtering, selection, keyboard search, import review, JSON recovery, TXT export, local deletion, undo and reload. Requests to HTTP and HTTPS were monitored. None were observed on this offline path.
- The extension test loaded the unmodified manifest through the browser debugging protocol and invoked the toolbar action after the worker registered. It checked the review step, exclusion of non-repository links, selection, original page HTML, language and tag persistence, a second website and a restricted browser page. Test pages were supplied locally by intercepting requests. No live signed-in GitHub page was tested.
- Desktop review covered 1440 × 900, 1100, 900 and 720 CSS-pixel widths. A separate Chrome walkthrough checked long tags, literal markup, 200% text at 960 pixels, stale writes across two tabs, damaged storage, accessible names and heading structure. This was a functional review, not a conformance certification.

## Repeat from source

Use Node.js 22+ for the build and core tests. For browser automation, make Playwright available to Node and install the two desktop browsers separately. Run in a disposable test environment that allows local extension debugging. The last argument selects the installed channel. In PowerShell from the extracted source directory run

```powershell
node build.cjs
node --test tests/core.cjs
foreach ($browser in 'chrome','msedge') {
  node tests/browser.cjs (Resolve-Path ./LXStarPhacelia.html).Path $browser
  node tests/extension.cjs (Resolve-Path ./extension).Path $browser
}
```

To check a release, substitute the standalone HTML path and the folder containing the extracted extension manifest. Test profiles and downloads use the operating system's temporary directory.

## Manual checks

1. Open the single HTML file offline. In the sample collection click Research and Python. Match all gives two rows. Match any gives six. Select two, switch languages and confirm both selections stay checked.
2. Paste the same repository homepage twice and an invalid line. Review, check the duplicate count and skipped line, then merge. Tag it, export JSON, remove it locally and undo. Import the backup and confirm tags remain unique.
3. Edit a sample, then import only an already saved link. Verify no sample undo is offered in the personal library. Reload and verify the personal tag.
4. Load the extracted extension in an isolated browser. Open a page with two visible GitHub repository links. Invoke the extension and read the page. Uncheck one entry before merging. Only the selected link should appear. Repeat on a restricted browser page to verify the paste fallback.
5. Before an upgrade, retain the original files and a JSON backup. Restore by opening the previous standalone copy or reloading the previous extension directory and reviewing the backup in an empty collection.
