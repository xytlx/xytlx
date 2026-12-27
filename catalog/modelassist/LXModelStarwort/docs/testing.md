# Verification for 0.1.0

These are local checks using synthetic inputs. No real model, personal hardware inventory or third-party assistant was used.

| Platform | Component | Evidence |
| --- | --- | --- |
| Windows 11 Pro 10.0.22631 | Node.js 24.22.3 | 7 arithmetic and validation tests, 5 CLI and stdio process tests passed |
| Windows 11 Pro 10.0.22631 | Edge 159.0.4402.78 | Offline local file, forms, keyboard, output round trip, storage failures and recovery passed |
| Windows 11 Pro 10.0.22631 | Chrome 158.0.8127.108 | Same browser suite passed |
| macOS | Desktop browsers and Node.js | No native run available |

Node 20 is the intended baseline. Only the Node version above was exercised. Both browsers were driven in isolated headless contexts by Playwright 1.62.1. Widths were 960, 1280 and 1440 CSS pixels. For 125% and 200% layout checks, a 1440 × 1024 desktop was emulated using a proportionally smaller CSS viewport and matching device scale factor. These are layout equivalents, not changes to system settings or browser zoom menus. No horizontal page overflow or HTTP(S) requests were observed. Full axe-core 4.10.3 scans returned no violations in the tested states. This does not establish full accessibility conformance or substitute for screen-reader or participant testing.

## Reproduce

From the extracted source directory run the following commands. Provide the installed Playwright module on the Node resolution path and the named desktop browsers for the last two commands. Replace the HTML path with a release copy to verify it. To repeat axe checks set the environment variable `LX_AXE` to a trusted local axe-core script. The script is test-only.

```powershell
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "$PWD/LXModelStarwort.html" msedge
node tests/browser.cjs "$PWD/LXModelStarwort.html" chrome
```

- Core tests exercise unit conversion, the one-byte boundary, non-integer measured rates, parameter-based weights, simultaneous uncertainty, independent CPU/GPU constraints, zero growth in a pool, invalid input and batch isolation.
- The subprocess suite exercises UTF-8 split across writes, line framing before EOF, the initialization exchange, ping, schema discovery, 32 cases, errors, oversize recovery, bilingual output and CLI agreement.
- The browser test starts under a Chinese locale with English content, edits the context and session count, checks a stable slider range and opens calculations. It switches language, reopens, tests blocked storage and an unknown preference, enters custom split scenarios, cancels replacement, exports JSON, checks actual values and reloads after an invalid import. Exported names containing markup remain text.
- The screenshot in this folder shows an unmodified example in Edge. The application does not include Playwright, axe-core or any test runtime.
