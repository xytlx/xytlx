# Local verification · 0.1.0

Checks on 2026-12-27 used synthetic data, Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1. The service targets Node.js 20 or newer. The minimum runtime was not separately exercised.

| Environment | Observed result |
| --- | --- |
| Windows, Node.js | 7 core tests and 4 real stdio process tests passed |
| Windows, Google Chrome 158.0.8127.108 | Offline local file, both languages, downloads, recovery, keyboard and layout checks passed |
| Windows, Microsoft Edge 159.0.4402.78 | Same desktop checks passed |
| macOS | No hardware test |

## Reproduce

Use the commands in [README](../README.md#source-and-verification). Browser tests require Playwright visible to Node and the actual browser channel installed. Set `AXE_PATH` to a local axe-core script to repeat automated accessibility checks. To check the standalone adapter, set `LACUNA_ADAPTER` to the absolute path of its extracted `main.cjs` before running the adapter suite. No third-party packages are required for the core or service tests.

- **Range fidelity.** Tests compare both untouched slices, including 200 index-specific edits. Fixtures cover mixed CR/LF/CRLF, BOM, large numbers, comments, trailing commas, escaped names, dotted and empty keys, Unicode, root scalars, arrays and string literals containing comment markers. Malformed syntax, duplicate decoded names, out-of-range numbers, invalid paths and excessive inputs are rejected.
- **Stdio.** A client spawns Node, waits for a live response before closing input, checks initialization, discovery, conversion and editing, and exercises split UTF-8, malformed frames, unknown methods, invalid arguments, excess bytes and recovery. No third-party assistant was configured.
- **Browser.** Isolated headless sessions with network disabled and Chinese locale exercise English on first run, immediate switching and retained input, reload, invalid preference, inaccessible storage, help, search, keyboard and pointer resizing, undo, discard, recovery from bad UTF-8 and duplicate keys, and download byte checks. The test uses 960, 1280 and 1440 desktop widths, CSS zoom at 100%, 125% and 200%, plus reduced equivalent desktop viewport dimensions. These are layout simulations, not operating-system scaling measurements.
- **Accessibility.** axe-core 4.10.3 returned no violations on the sample in both languages, the empty page and a duplicate-key error in these runs. The accessible tree and keyboard paths were also inspected. This is limited evidence, not a claim of full compliance or screen-reader testing.
- **Preview.** The English screenshot shows the built file at 1440 × 900 with its bundled sample. The sample is illustrative. Its keys do not describe any particular vendor's schema.

The tests run locally. There is no background updater, telemetry or hosted CI requirement.
