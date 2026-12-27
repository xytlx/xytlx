# Testing 0.1.0

## Reproduce

With Node.js 20+ in the extracted source root, run the following commands.

```sh
node build.cjs
node --test tests/core.cjs
```

The browser checks use Playwright available to Node and recent desktop Chrome and Edge with the CDP Extensions domain. Extract the extension ZIP to a clean directory first. Pass absolute paths in place of the placeholders.

```sh
node tests/browser.cjs "<absolute path to LXTabSamara.html>" chrome
node tests/browser.cjs "<absolute path to LXTabSamara.html>" msedge
node tests/extension.cjs "<absolute extension directory>" chrome
node tests/extension.cjs "<absolute extension directory>" msedge
```

Set the optional environment variable `LX_AXE` to a trusted local axe-core bundle for accessibility checks. Set `LX_Q` to an existing private output directory for screenshots and test profiles. Otherwise the tests make fresh profiles in the system temporary directory. They leave those profiles in place. They never use your normal profile. The extension test enables extension debugging only in its own isolated browser. All page HTTP(S) requests are intercepted. No external sites need to be reachable.

## Observed results

Windows 11, Node.js 24.22.3, Playwright 1.62.1, axe-core 4.10.3, English and Simplified Chinese. Tests used installed browsers in headless mode and synthetic data.

| Desktop system | Browser | Offline HTML | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Pass | Pass |
| Windows 11 | Edge 159.0.4402.78 | Pass | Pass |
| macOS | Chrome and Edge | Untested | Untested |

- Seven core tests cover URL resolution, scheme and userinfo rejection, normalization, limits, domain matching, reversible order and JSON validation.
- The file test exercises keyboard access, English first use under a Chinese locale, language switching, reload, invalid and denied storage, the sample document, domain filtering, reordering, skip and undo, blocked-open simulation and real tab retry. It also checks cancellation, clearing, invalid import, progress recovery from a downloaded JSON file and TXT input.
- Width checks use 960, 1280 and 1440 CSS pixels at 100%, 125% and 200% document zoom with a long URL. The extension check additionally exercises browser tab zoom at 125% and 200%. The tested views passed axe checks with all default rules enabled.
- The extension test installs the unpacked directory with CDP, waits for the real action listener and invokes it on a selected page. A second page verifies isolation. Candidates include relative, repeated and rejected addresses. No destination request occurred before opening. One click created one tab for the expected address. The script checks export, undo, clearing, restricted-page fallback and explicit manual selection.

## Confirmation regression

A pre-release build could close a dialog while seven candidates were still visible to the next operation. In an ordered reproduction, the count only reached zero after the native close event. Cancelling and immediately reopening a dialog also allowed that old event to consume the next confirmation. The earlier passing checks missed this race.

Both entry points now run `tests/dialogs.cjs` in English and Simplified Chinese. The tests keep the original immediate empty-list assertion and inspect state inside the confirmation click itself. They open a second dialog in the same task and deliver the previous native close while it is open. Cancel and Escape preserve the draft, selection, queue and progress. Confirmed JSON and TXT imports replace the old work during the click. A malformed file leaves it intact. No fixed sleep is involved.

These tests do not establish accessibility conformance or website availability. No personal browser profile, live browsing history, real account, extension store or macOS host was used.
