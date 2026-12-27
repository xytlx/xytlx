# Verification for 0.1.0

Local checks on 2026-12-28 used Windows 11 (10.0.22631), Node.js 24.22.3 and Playwright 1.62.1. Each browser suite used a new temporary profile, headless desktop mode, a Simplified Chinese browser locale and offline networking. The page under test came from a local file or an intercepted synthetic HTTPS fixture. No live user pages were used.

| Windows browser | File and language | MV3 toolbar | Native desktop zoom |
| --- | --- | --- | --- |
| Chrome 158.0.8127.108 | Passed | Passed | Passed |
| Edge 159.0.4402.78 | Passed | Passed | Passed |

macOS and other browser versions were not tested. Browser zoom was checked at 100%, 125% and 200% for widths of 960, 1280 and 1440 pixels. The additional viewport simulation checks use the corresponding CSS widths and pixel densities.

## Reproduce

In the extracted source folder use Node.js 20+ for the build and unit tests.

```sh
node build.cjs
node --test tests/core.cjs
```

For the integration tests provide Playwright and locally available desktop Chrome and Edge builds that support the CDP Extensions domain. Supply the standalone HTML and the directory where you extracted the extension ZIP. Example paths below use the identically structured source tree.

```sh
node tests/browser.cjs LXWrapSandpiper.html chrome
node tests/browser.cjs LXWrapSandpiper.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
node tests/zoom.cjs LXWrapSandpiper.html chrome extension
node tests/zoom.cjs LXWrapSandpiper.html msedge extension
```

The extension suite loads the original manifest using CDP in its own profile and triggers the toolbar action. The zoom suite uses the browser zoom API from a separate extension test tab. The product does not change browser zoom. Test profiles remain in the temporary directory. Optionally set WRAP_PROOF to an existing output folder and WRAP_AXE to a local axe-core script. The recorded checks used axe-core 4.10.3 on the English and Chinese workspace, its English setup dialog and the English popup. Automated checks do not establish full accessibility conformance.

## What was checked

- Five core checks cover the language fallback, settings boundary, JSON fields, icon dimensions, permissions and matching labels.
- The offline checks exercise example, empty input, keyboard switching, markup treated as text, bilingual state, invalid or unavailable storage, cancellation, oversized and malformed files, recovery, layout-only export and no HTTP requests.
- The extension checks exercise one-block and bulk actions, tabs, line height, a long URL, mixed-language logs, an inner scrolling code element, hidden or editable blocks, rescan, popup reopening, denied pages, restoration and an untouched second tab. The two original fixture blocks showed 787 and 420 CSS pixels of overflow. Both reached zero in long-string mode.
- The test checks DOM text, selection text, highlighting color, the site's default tab size, original markup after restore and a synthetic copy button's payload. It never writes to the system clipboard. This does not guarantee the behavior of third-party copy handlers or independently positioned line-number gutters.
