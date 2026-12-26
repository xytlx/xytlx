# Verification for 0.1.0

Local checks on 2026-12-26 used synthetic inputs. Node.js 24.22.3 and Playwright 1.62.1 ran on Windows 11. The runtime requires Node.js 20+ for the CLI or a modern desktop browser for the single HTML file. Node 20 itself was not exercised.

| OS | Browser | Observed result |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed the offline workflow and accessibility scans |
| Windows 11 | Edge 159.0.4402.78 | Passed the same checks. Source of the 1440 × 940 preview |
| macOS | Desktop browsers | Untested |

## Replay

Run from the extracted source root. The build and unit tests use only Node built-ins. Browser tests use a separately available Playwright module and the indicated installed browser channel. Set AXE_PATH to a trusted local axe browser script to include the automated scans. No external scripts ship in the app.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXSpecSpindle.html chrome
node tests/browser.cjs LXSpecSpindle.html msedge
```

The browser script also accepts the absolute path of a standalone copy. ADAPTER_DIR selects an extracted adapter for the CLI tests. CLI tests copy it to a temporary directory so language preferences and synthetic files stay isolated.

- 20 core tests passed. They exercise eight methods, pointer escaping and cycles, rejected external references, falsy examples, parameter overrides, query deletions, path moves, colon actions, ambiguous identities, manual JSON, redaction, unsupported media, plan validation and limits.
- Four process tests passed. They exercise help and local language memory, deterministic replay, explicit files, refusal to overwrite, conflict reporting and errors.
- Both browser runs used a fresh, offline context and a Chinese browser locale. The application opened in English. Tests exercised the sample, search, filters, keyboard activation and dismissal, file inputs, invalid paste and recovery, empty operations, conflicts, global and per-row choices, removal, preview and downloaded bytes. They compared exports against the shared engine, checked a long route, retained scroll across languages for 80 operations, and tested stored, invalid and blocked preferences. No HTTP or HTTPS requests were observed.
- Checked desktop widths of 960, 1280 and 1440 CSS pixels. Used CSS zoom and equivalent reduced viewports at 125% and 200%. OS display scaling and physical macOS hardware were not tested. No axe violations were reported for the sampled workspace, export, import error and Chinese views. This does not establish full accessibility conformance or screen-reader usability.
- The generated sample collection passed a local Draft 7 validation using the [Postman Collection v2.1 schema](https://schema.postman.com/collection/json/v2.1.0/draft-07/collection.json). No live API, external client import or online synchronization was tested.
