# Testing LXDimGentian 0.1.0

## Desktop evidence

Windows 11 build 22631, Node.js 24.22.3, Chrome 159.0.8154.113 and Edge 159.0.4402.78. Tests use the installed browser engines in headless mode with temporary profiles. Each extension run loads the unpacked manifest with the browser's test interface, waits for the toolbar listener and activates the target tab before triggering the real action. No persistent site grant or patched manifest is used. The test pages are original fixtures fulfilled locally while offline. The interface screenshot shows a built-in sample.

| Check | Chrome on Windows | Edge on Windows |
| --- | --- | --- |
| Offline file, both languages, comparison, export, storage failures | Pass | Pass |
| MV3 toolbar, two tabs, picking, hover, rescan and removal | Pass | Pass |

The initial Edge automation could trigger the toolbar too early on a new profile. Increasing the timeout alone did not resolve it. The test now verifies listener registration and brings the intended tab forward. No testing on macOS, mobile devices, assistive hardware or third-party live sites is claimed. Desktop layout checks include 800, 1024, 1280 and 1440 CSS pixels and a 125% CSS zoom check. These checks do not certify accessibility compliance.

## Reproduce

From the source directory, use Node.js 22+ with Playwright resolvable by Node for the browser tests. Supply the full path to a local HTML file and the **directory** containing the extracted manifest. The extension tests need recent Chrome and Edge versions supporting the DevTools Extensions test domain. Only use these flags with the temporary profiles created by the tests.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXDimGentian.html" chrome
node tests/browser.cjs "/absolute/path/LXDimGentian.html" msedge
node tests/extension.cjs "/absolute/path/extension" chrome
node tests/extension.cjs "/absolute/path/extension" msedge
```

- Core checks cover brightness bounds and existing filters, language fallback, exempt style notes, manifest permissions and offline packaging.
- The browser script opens a file URL in a Chinese locale. It checks English first use, keyboard and dial adjustments, split view, hold and release, background values, broken file recovery, a local PNG, language persistence, downloaded text, command search, invalid and denied local storage, desktop overflow and absence of HTTP requests.
- The extension script checks independent sliders, existing contrast, a linked image exemption, real image and gradient backgrounds, unchanged text style, hover, keyboard selection, reopening, language preference, empty state and undo. It compares page markup before and after, checks a second tab and verifies that a copied image loses the temporary marker while a site-owned style edit survives.

## Manual checks

1. Disconnect the network, open the HTML and adjust the sample. Compare the white strip on each side. Open a local photo, switch languages and check that its name and adjustments are unchanged. Export and read the downloaded text. Use Alt+/ and search for an action. Try Esc and Enter.
2. Load the unpacked extension as described in the README. On a regular page with images and a background, dim images and exempt one. Pick the background and confirm that its text stays sharp. Toggle original view, restore on hover, then undo. Check a second tab and reload to confirm the scope.
3. On a restricted page try the toolbar action. Navigate back to a normal page to resume. For late-loading images use Scan again. On a busy page watch for site transitions or scripts that override styling.
