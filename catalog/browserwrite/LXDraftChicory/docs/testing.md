# Testing LXDraftChicory 0.1.0

The following local desktop checks passed on Windows 11 Pro 10.0.22631. Node.js 24.22.3 and Playwright 1.62.1 were used for development. Only a browser is needed to run the product.

| Operating system | Browser | Standalone file | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Pass | Pass |
| Windows 11 | Edge 159.0.4402.78 | Pass | Pass |
| macOS | Chrome or Edge | Unverified | Unverified |

## Repeat locally

Use Node.js 20+ with the source directory as the working directory. The build and core checks use Node built-ins. The desktop integration checks require Playwright available to Node, installed desktop browsers and CDP support for Extensions.loadUnpacked and Extensions.triggerAction. Supply the full file path and the unpacked directory containing manifest.json to test separate artifacts. The commands below use the included equivalents.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXDraftChicory.html chrome
node tests/browser.cjs LXDraftChicory.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

Browser tests run headlessly and offline. Use a dedicated temporary directory. Each extension run creates a fresh browser profile in the OS temporary directory and keeps it for inspection. Browser debugging is scoped to those test processes. Do not use a personal profile. Optionally set STUDIO_AXE to the path of a local axe.min.js and STUDIO_SHOTS to an existing screenshot folder.

## Coverage

- Seven core tests cover block and inline syntax, literal fallback, safe links and reference deduplication, line endings, extended graphemes, heading boundaries, split and export separators, oversize code and URLs, and input limits. A worker test simulates temporary, denied and inactive targets. A cold Chrome run initially reported a restricted target on a synthetic site. The action now checks that the tab is still active before each of at most two capture attempts. A write is never retried.
- The standalone suite opened the file with a Chinese browser locale, checked English startup, keyboard switching, retained input and post, preference reload and invalid or blocked storage, sample replacement confirmation, editing toolbar, practice insertion and undo, recovery from invalid limits, actual UTF-8 download contents and inert HTML. Clipboard success and denial were simulated without touching the system clipboard.
- Both languages were checked at desktop widths of 960, 1280 and 1440 CSS pixels with document zoom factors of 100%, 125% and 200%. Local axe scans of the English and Chinese sample screens reported no violations. The checks also inspect accessibility names and exercise Enter and Escape. This is partial accessibility evidence. No screen-reader user study or native OS zoom test was performed.
- The extension suite installed the actual manifest using CDP and invoked its action against isolated synthetic HTTPS pages. It verified cancellation, a single confirmed selection replacement, a single input event, exact undo and restored range, unchanged unrelated fields and tab, no form submission, stale value, selection, focus, background tab, navigation, read-only and maxlength guards, rejected late undo, unsupported targets and the browser's internal version page. It checked language persistence, unavailable storage, forced worker termination and a new browser process with the isolated profile. No live accounts or sites were used.

A passing fixture cannot predict the behavior of a site's custom editors, counting rules, moderation or autosave.
