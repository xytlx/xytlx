# Verification for 0.1.0

Tested on 26 December 2026 with original synthetic data only. The host ran Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1. Each browser run used a fresh offline context, with a temporary profile for the extension. No everyday profile was used.

| Platform | Desktop browser | Evidence |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Offline file, axe checks, installed MV3 toolbar invocation and navigation checks passed |
| Windows 11 | Edge 159.0.4402.78 | Offline file, axe checks, installed MV3 toolbar invocation and navigation checks passed |
| macOS | Chrome and Edge | Not tested on a Mac |

## Reproduce

Extract the source and extension separately. In the extracted project root run the following with Node 20 or newer. Replace the two example paths with the actual absolute paths to the standalone file and the directory containing the extracted manifest. The core tests and build need no packages. The two browser runners require a resolvable Playwright module, installed desktop browser channels and support for the CDP Extensions domain. Set `AXE_PATH` to a trusted local axe-core script to include the accessibility checks. No runner downloads components.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXEndpointCove.html" chrome
node tests/browser.cjs "/absolute/path/LXEndpointCove.html" msedge
node tests/extension.cjs "/absolute/path/unpacked-extension" chrome
node tests/extension.cjs "/absolute/path/unpacked-extension" msedge
```

## Observations

- Twelve core tests cover installation and startup handler registration, multi-field queries, referenced and inherited parameters, schema fields and aliases, ambiguous names, local pointer escaping, shared path items, invalid documents, reference cycles and a synthetic 3,000-operation list. Searching for the final entry returned one result.
- The standalone browser runner opens the file under a Chinese locale, checks the English default, switches languages with work intact and verifies reload, invalid and unavailable storage. It operates a keyboard search, disclosure and sample highlight, opens the guide, follows a model link, rejects malformed JSON and loads a corrected document from a synthetic file and pasted text. A markup-like description stayed text. The copy control produced feedback without reading the host clipboard.
- Long identifiers were checked in both languages at desktop widths 960, 1280 and 1440 using CSS viewport equivalents for 100%, 125% and 200% zoom. The extension additionally ran with actual browser zoom factors 1.25 and 2 in its temporary profile. The English workspace, guide and Chinese schema view passed axe-core without disabled rules. A browser accessibility snapshot provided control names. No screen-reader or human participant study was performed.
- For a first-click regression the runner prepares the two intercepted synthetic pages before installing the unpacked extension via CDP. It waits for that extension's worker to activate, verifies its click listener and toolbar state, then dispatches one toolbar action. Exactly one matching workspace must open. There is no startup sleep or click retry. The original 9-second event timeout remains a failure bound.
- The extension runner uses a fresh profile. It checks two method/path rows, two model heading patterns, visible parameter labels, ignored form data, mismatched paths and versions, an unrendered forecast and the selected operation's highlight and viewport bounds. The other tab kept its scroll position. The original markup and synthetic field stayed unchanged. A second workspace verified language synchronization. A vanished row, a reloaded document and a restricted browser page produced recoverable errors. No non-fixture application network requests were observed.
- The previous runner could send the action before the worker registered its listener. In a controlled Edge reproduction, installation returned at 674 ms, the action was sent at 675 ms, the worker target appeared at 711 ms and no workspace opened. A separate check stopped the activated worker via CDP in each browser and verified that one action woke it and opened a working index. Profile startup is covered by a unit test. The disposable debug installation was absent on Chrome profile relaunch, so retained installation across full browser restarts has not been verified.
- These checks establish behavior on the synthetic structures. They do not certify every Swagger variant, browser policy or operating system. There is no automated update, account requirement or server fallback.
