# Desktop verification · 0.1.0

Local checks on 2026-12-27 with synthetic inputs. Tests use Node.js 24.22.3 on Windows 11 build 22631. The runtime target is Node.js 20+ for the optional adapter. Node 20 and macOS were not directly tested.

| Environment | Exercise | Observation |
| --- | --- | --- |
| Windows, Chrome 158.0.8127.108 | Offline local page, both languages, keyboard, saves and recovery | Passed |
| Windows, Edge 159.0.4402.78 | Same local page and actions | Passed |
| Node subprocesses | CLI and stdio in English and Simplified Chinese | Passed |
| macOS | Desktop browsers | Untested |

## Reproduce from the source directory

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXRefSedum.html" chrome
node tests/browser.cjs "/absolute/path/to/LXRefSedum.html" msedge
```

The first three commands need only Node. The browser suite expects Playwright (tested with 1.62.1) available to Node and installed Chrome and Edge. To replay accessibility checks set AXE_PATH to an existing axe.min.js. With that file present the suite runs axe without disabling rules. The tested English example and Chinese inherited view had zero reported violations on both channels. This limited automated check does not certify accessibility.

- Thirteen core cases cover priority, shadowed subtrees, nested aliases, sequences, quoting, precision, line numbers, invalid data, bounds, recursion and round trips. A separate local comparison using PyYAML 6.0.5 on 60 generated documents in the common subset found equal data before and after expansion. That optional cross-check is outside the runtime and public suite.
- Four real subprocess tests cover CLI success and failure, split frames, initialization, version negotiation, ping, schema, calls, oversized frames, invalid parameters, recovery and clean stdout. No hosted client or deployment service was involved.
- Browser checks cover desktop widths 960, 1280 and 1440, reduced logical widths and CSS zoom at 125% and 200%, English first under a Chinese browser locale, persisted and invalid preferences, inaccessible storage, sample replacement, cancellation, file selection, error recovery, long text, busy state, tracing, keyboard selection and reading back both downloads. No HTTP(S) page requests were observed. A separate Windows run using fresh browser profiles also verified native default zoom at 125% and 200% on both channels.

Only the language preference may persist in the page. Rebuilds are deterministic from the included UTF-8 files. Keep originals to compare or revert. No online workflow or remote publication is required for local testing.
