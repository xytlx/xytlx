# Testing LXTypeFloret 0.1.0

## Local evidence

Desktop checks on 2026-12-27 used Windows 11, Node.js 24.22.3, Playwright 1.62.1 and clean, offline browser contexts. No personal browser, editor or assistant profile was used.

| OS | Browser or runtime | Observed result |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Local file opened. Both languages passed at widths 960, 1280 and 1440 with 100%, 125% and 200% CSS zoom. |
| Windows 11 | Chrome 158.0.8127.108 | Same offline interaction and layout matrix passed. |
| Windows 11 | Node.js 24.22.3 | Nine core checks including strict compilation, plus four adapter process checks passed. |
| macOS | Desktop browsers | Not tested. |

The matrix uses CSS zoom within a desktop viewport. It does not measure OS scaling or browser toolbar zoom. The browser test starts with a Chinese locale, verifies English first use, reads the synthetic example and checks selected literal marks. It exercises clearing, cancellation, file input, formatting, malformed JSON, unsafe numbers, error positioning, invalid names and selectors, keyboard activation, both array strategies, broad types, the downloaded declaration contents, fallback copying with the clipboard unavailable, storage failures and language retention. The preview is a 1440 × 900 capture of the English start state in Edge.

Axe-core 4.10.3 reported zero violations in the initial English and populated Chinese states in both browsers. Keyboard actions and accessible names were inspected. These checks do not certify accessibility. Screen readers, OS clipboard writes, a named assistant client, Node.js 20 and macOS were not tested.

An existing TypeScript 6.0.3 compiler API checked declarations with strict mode and no emit, including escaped keys and strings, empty structures, optional fields and negative examples for unknown modes, incorrect field types and writes to readonly properties. The protocol checks use real child processes with UTF-8 lines and verify initialization, version negotiation, discovery, ping, path-only results, merged arrays, translated help, bad frames, oversized frames, errors and recovery.

## Repeat from the source folder

Use Node.js 20+ and run

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The build only uses Node built-ins. It inlines local resources into `LXTypeFloret.html`. To include the optional strict compilation test, point `TYPESCRIPT_JS` at an existing TypeScript library entry (`lib/typescript.js`). Without that variable the compiler test is marked skipped. To test a separate extracted adapter, set `ADAPTER_DIR` to the folder containing its `main.cjs`.

With Playwright available to Node and the respective desktop browser installed, use the absolute path to the standalone HTML in each command.

```sh
node tests/browser.cjs "/absolute/path/to/LXTypeFloret.html" msedge
node tests/browser.cjs "/absolute/path/to/LXTypeFloret.html" chrome
```

For an optional accessibility scan set `AXE_JS` to a trusted local copy of axe-core. To record synthetic screenshots, set `CAPTURES` to a dedicated, existing test folder. That option writes `en.png`, `action.png` and `zh.png`. Test tools are separate from the application.
