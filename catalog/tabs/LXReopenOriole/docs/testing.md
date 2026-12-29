# Test notes for 0.1.0

The desktop checks used Windows 11 build 22631 with Node.js 24.22.3 and installed browsers running headless in disposable profiles. The extension tests call real browser APIs. Synthetic web responses for the reserved coast.test domain are supplied locally through Playwright routing. These checks use neither a signed-in profile nor live third-party sites.

| Platform | Browser | Checks observed |
| --- | --- | --- |
| Windows | Chrome 158.0.8127.108 | Offline workspace, language changes, exports and real tab and window restoration |
| Windows | Edge 159.0.4402.78 | Offline workspace, language changes, exports and real tab and window restoration |
| macOS | Chrome, Edge and Safari | No hardware validation |
| Other | Arc and other browsers | No compatibility claim |

The four Node tests cover native session shapes, window search, ordering and repeated URLs, size and input validation, changed or ambiguous records, errors and duplicate consent.

The file test opens a local copy offline with a Chinese browser locale. It checks English first use, language persistence, invalid or blocked storage, action search and keyboard focus, custom input, invalid import recovery, long labels, empty filters, selection across sessions, saved TXT and JSON contents, layout at desktop sizes and CSS zoom. It records HTTP(S) requests from the view and expects none.

The extension test checks the unpacked manifest, triggers the toolbar action, closes two tabs and restores the older one, tests a record consumed elsewhere and confirms the newer record stays closed. It cancels and then approves an already-open URL. It closes a two-page window and a later tab, finds the window by its second URL, saves a snapshot and checks the actual restored window's tab order.

## Repeat locally

Use Node.js 22+ and an environment where Playwright can be resolved by Node. Installations of Chrome and Edge must support the DevTools Extensions commands in an isolated headless browser. Do not pass a daily profile. The signed browser binaries and Playwright are separate test prerequisites. The build and Node tests use only built-ins.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXReopenOriole.html" chrome
node tests/browser.cjs "LXReopenOriole.html" msedge
node tests/extension.cjs "extension" chrome
node tests/extension.cjs "extension" msedge
```

Replace the quoted paths with the full path to the standalone file and the unpacked extension directory to test the delivered artifacts. There is no need to load the extension by hand for these automated tests.

## Manual check

In a fresh test profile, load the unpacked extension and close two harmless HTTP(S) pages. Choose the first one in the workspace, verify its URL and restore it. Confirm the other stays closed. Save a snapshot, import it into the standalone file, select a page and save the text list. Check each line against the preview. Try a malformed file and confirm the previous selection is still present. Use Alt+/ to locate Import snapshot and Enter to focus it. Open the finder again and use Escape to return.

The tests do not establish screen-reader conformance, network availability of restored sites, compatibility with every managed browser policy or recovery of deleted history.
