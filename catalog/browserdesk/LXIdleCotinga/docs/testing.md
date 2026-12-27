# Testing LXIdleCotinga 0.1.0

## Local evidence

Windows 11 (build 22631), 27–28 December 2026. Node 24.22.3, Playwright 1.62.1 and axe-core 4.10.3 were used for testing. No dependencies are shipped.

| Desktop browser | Offline HTML | Unpacked MV3 |
| --- | --- | --- |
| Chrome 158.0.8127.108 on Windows | Passed | Passed |
| Edge 159.0.4402.78 on Windows | Passed | Passed |
| macOS | Untested | Untested |

Both browsers ran headless with fresh isolated profiles, a Chinese browser locale and offline networking. Page fixtures were intercepted locally at reserved test names. No personal browser or live site was used. The browser automation triggers the extension action over the DevTools protocol with the original manifest. Installation through a managed device's policy and manual toolbar interaction were not tested.

- **Real tabs.** All rows began unchecked. The browser discarded two explicitly selected synthetic tabs. A third pinned between preview and confirmation was skipped. The URL inventory stayed intact and all untouched IDs remained. On Chrome a successful discard changed the numeric tab ID. Activation reloaded a discarded page. The original page retained its input. Restricted, grouped and muted rows, cancellation, worker stop and subsequent invocation, a second window and a tab moved after preview were checked. The quick live test used Any duration. Long idle thresholds were checked by deterministic timestamps.
- **Failure and recovery.** A separate injected rejection at the discard adapter tested busy controls, failure text and refresh after the real workflow. This was an artificial error and did not alter the manifest. Unit cases include incomplete metadata, URL changes, time thresholds, stale and already discarded tabs, missing returns and duplicate IDs.
- **Offline.** Checked the sample, search, exclusions and undo, JSON pasted and selected from a file, oversized and malformed input, empty lists, cancelled replacement and exported JSON contents. The page made zero HTTP(S) requests.
- **Language and accessibility.** Checked English default, Simplified Chinese and back, explicit persistence, invalid and unavailable storage, selection retention, keyboard activation and Escape. Desktop widths of 960, 1280 and 1440 CSS pixels were checked for horizontal overflow at normal and reduced effective widths corresponding to 125% and 200% zoom. Separate DevTools visual scaling checked 1.25× and 2×. These are automation checks, not OS scaling tests. Axe scans with default rules covered both simulator languages, preview, extension confirmation and results. This is not a full accessibility certification.
- Full browser restart and long-running memory usage were not measured. The stateless click handler has no scheduled work. Reloading an existing review clears choices and requires a fresh scan.

## Reproduce

From the extracted source directory, use Node 20+ for the first two commands. For browser tests provide Playwright via normal Node module resolution and install the corresponding browser separately. Use recent releases supporting Extensions.loadUnpacked and Extensions.triggerAction over a pipe. No normal browser profile is needed.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXIdleCotinga.html" chrome
node tests/browser.cjs "/absolute/path/to/LXIdleCotinga.html" msedge
node tests/extension.cjs "/absolute/path/to/unpacked-extension" chrome
node tests/extension.cjs "/absolute/path/to/unpacked-extension" msedge
```

To test the actual distribution, point to the standalone release file and the folder containing the extracted extension manifest. To test the source tree, substitute LXIdleCotinga.html and extension. Optional AXE_PATH selects a trusted local copy of axe.min.js for the audit. Optional LX_SHOTS selects an existing private folder for Chrome screenshots. Test profiles are created under the process temporary directory. No browser shutdown or cleanup affects the user's existing profiles.
