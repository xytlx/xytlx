# Testing LXGalleryPhlox 0.1.0

## Local results

Tested on 2026-12-29 with Node.js 24.22.3 and Playwright 1.62.1. The four Node tests passed. The following are actual desktop browser channels in headless mode using disposable profiles.

| OS | Browser | Offline HTML | Unpacked MV3 extension |
| --- | --- | --- | --- |
| Windows 11 (10.0.22631) | Chrome 159.0.8154.113 | Passed | Passed |
| Windows 11 (10.0.22631) | Edge 159.0.4402.78 | Passed | Passed |

No macOS hardware or live social-network session was tested. Extension scenarios use independently authored HTML and image responses intercepted inside the browser. They demonstrate the loaded-image workflow on controlled pages. They do not establish compatibility with every site.

## Automated replay

From this source root, use Node.js 22 or newer. For browser tests make Playwright resolvable by Node and have desktop Chrome and Edge already installed. The extension tests require a browser build that supports the CDP Extensions domain, including loadUnpacked and triggerAction. The tests never install into your normal profile.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXGalleryPhlox.html" chrome
node tests/browser.cjs "LXGalleryPhlox.html" msedge
node tests/extension.cjs "extension" chrome
node tests/extension.cjs "extension" msedge
```

Absolute paths are also accepted. For package validation, point the two browser commands at the delivered HTML and the two extension commands at the directory extracted from the extension ZIP. Run the commands from the extracted source directory. The test fixture uses src/samples.js, while the loaded extension uses only files in the supplied extension directory.

- Core tests check visibility filtering, first occurrence and limit reporting, navigation across incomplete rows, preference fallback and bounded sheet dimensions.
- HTML tests exercise the offline page with a Chinese browser locale, English default, language changes during detail review, reload, invalid and blocked storage, changing columns, keyboard focus, action search, drag and drop, invalid files, long filenames, escaped text, clearing and loading samples. The PNG is downloaded locally, decoded and checked against the supplied color. The page must make no HTTP or HTTPS requests. The suite checks accessible names and horizontal overflow at 150% CSS zoom in a desktop window.
- Extension tests wait for the worker listener, use the browser toolbar grant, inspect the region and actual grid, discard duplicates, hidden, clipped, tiny and broken images, and check the order of the survivors. They verify the initial document markup, focus and scroll after cancellation, including cancellation before scanning. They exercise an empty region, narrower selection, repeat selection, language persistence, invalid preference fallback and a jump to an offscreen image. The first fixture checks that no additional requests were made and the page origin's local storage remains empty.

## Hands-on checks

1. Double-click the HTML while offline. Press Alt+/ and type “export”, then Enter. Focus moves to Export PNG. Repeat and press Escape to restore focus.
2. Open two of your own pictures with different aspect ratios. Switch languages and select a thumbnail. Check fit and order. Save the sheet and inspect the output and filenames. Try a damaged file alone. The previous sheet should remain.
3. Load the unpacked extension as described in the README. Open a regular page with multiple loaded images. Invoke the extension, click inside the article and check the outline. Try the region controls, open the grid, press End, inspect the last picture, then choose Show on page. Repeat and press Escape to leave without jumping.
4. Try a section without images. Check the recovery message, then select a valid section or close. Revisit an image-heavy page after removing the extension and check that nothing is injected.
