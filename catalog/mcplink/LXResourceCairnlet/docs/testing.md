# Desktop and protocol checks for 0.1.0

Tested 2026-12-27 on Windows 11 build 22631 with Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Test documents are synthetic.

| System | Browser or process | Observed result |
| --- | --- | --- |
| Windows | Edge 159.0.4402.78 | Passed offline file URL, import, edit, export, adapter readback, keyboard and language checks |
| Windows | Chrome 158.0.8127.108 | Passed the same scenario in a fresh offline context |
| Windows | Node.js 24.22.3 | Passed four core and four child-process/CLI tests |
| macOS | Desktop browsers and Node.js | Not tested |

## Reproduce from the source root

Use Node.js 20+ with standard built-ins. The minimum version was not separately exercised.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/LXResourceCairnlet.html" msedge
node tests/browser.cjs "/absolute/path/LXResourceCairnlet.html" chrome
```

For the last two commands, provide the named desktop browser and a resolvable Playwright installation. To repeat the optional accessibility scans, set AXE_PATH to a trusted local copy of axe.min.js. Set ADAPTER_DIR to the extracted adapter directory to run protocol and browser readback tests against those files. SHOTS optionally selects an existing output folder for three screenshots and an exported synthetic catalog.

## Coverage and boundaries

- Validation covers schema, UTF-8, duplicate normalized identifiers, duplicate text, byte limits, URI escapes and Unicode ranges.
- A spawned stdio server handled initialization, ping, version negotiation, a tools-only workflow, 70 entries across three pages, a replaced source file, invalid and oversized lines, unsupported calls, unauthorized paths, invalid cursors and subsequent valid reads. A fresh session rejects another session's cursor.
- A browser-exported catalog was read through both methods by a real adapter process. The returned excerpt matched the preview. The browser also exercised canceled replacement, sample isolation, repeat names, inert markup, reopening, invalid imports, language persistence, invalid settings and unavailable storage. Clipboard writes were intercepted in the test context for content checks.
- Desktop layout checks covered widths 960, 1280 and 1440 CSS pixels, plus 125% and 200% equivalents via CDP viewport and device scale overrides. These were not physical display or browser menu zoom tests. The English sample, tool excerpt, Chinese view and empty catalog were scanned with axe-core. No violations were reported for those states.
- No third-party assistant account, production client profile, screen reader or human participant was used. These checks establish local behavior only.
