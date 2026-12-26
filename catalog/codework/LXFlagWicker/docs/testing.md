# LXFlagWicker 0.1.0 verification

Tested on Windows 11 build 22631 with Node 24.22.3. The CLI targets Node 20+ but the minimum version was not independently exercised. All fixtures were synthetic. No personal settings, network services or editor profiles were used.

| Environment | Observed result |
| --- | --- |
| Node core | 14 tests passed. Ordering, source positions, root, unset, custom values, globs, malformed input, bounded expansion, LF output, semantic equivalence and repeat export stability. |
| Node CLI child processes | 2 suites passed. Both help languages, invalid input, UTF-8 decoding, composition, query parity, compare, check, exit codes and unchanged inputs. |
| Windows Chrome 158.0.8127.108 | Offline file workflow passed in a fresh headless desktop context. |
| Windows Edge 159.0.4402.78 | Same workflow passed independently. |
| macOS desktop | Not tested. |

Browser coverage used Playwright 1.62.1 and axe-core 4.10.3 supplied separately. A Chinese browser locale opened in English. Explicit switching, persistence on reload, invalid and unavailable storage, editing, renaming, cancellation, deletion, clearing, import, ordering, source navigation, error recovery and actual download bytes were checked. The file input used in-memory fixtures. The comparison path was entered by keyboard. Guide opens with Enter and dismisses with Escape. No HTTP requests or uncaught page errors were observed. Axe reported no violations in the tested English and Chinese views. This does not establish complete accessibility conformance.

Desktop widths 960, 1280 and 1440 were exercised at 100%, 125% and 200% equivalents using CSS viewport dimensions and device scale factors through browser emulation. These checks cover page overflow and switching controls, not operating-system scaling or native browser zoom controls. Screenshots were taken directly from a 1440 × 960 desktop viewport. The optional native Save as dialog was not automated. The normal download path was verified against the shared engine byte for byte. Browsers may rewrite a leading dot in suggested downloads. Rename rules.editorconfig to .editorconfig before use.

## Reproduce

From the source root with Node 20+ run the following commands.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXFlagWicker.html chrome
node tests/browser.cjs LXFlagWicker.html msedge
```

The two browser commands also accept an absolute path to the distributed HTML. They require separately provided Playwright resolvable by Node and installed desktop browser channels. Set AXE_PATH to a trusted local axe.min.js for the accessibility checks. Set LX_CAPTURE to an existing empty directory only if you want to write the three screenshots there. Optional LX_CLI points the process tests at an extracted main.cjs. All product files can run without those test tools.
