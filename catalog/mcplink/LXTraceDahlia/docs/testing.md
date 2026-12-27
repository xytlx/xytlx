# LXTraceDahlia 0.1.0 verification

Local run on 2026-12-27 with synthetic data and an actual stdio subprocess. This is a reproducible functional check. It does not certify third-party clients or accessibility conformance.

| Platform | Runtime / browser | Observed |
| --- | --- | --- |
| Windows 11 x64, build 22631 | Node.js 24.22.3 | 8 core and 9 process tests passed |
| Windows 11 x64 | Edge 159.0.4402.78 | Offline file workflow and axe checks passed |
| Windows 11 x64 | Chrome 158.0.8127.108 | Offline file workflow and axe checks passed |
| macOS | Desktop browsers | Not tested |

## Local reproduction

Run in the source root with Node.js 20 or later. The build uses only built-ins and generates the standalone HTML alongside the source. Node 20 itself was not exercised in the recorded run.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXTraceDahlia.html msedge
node tests/browser.cjs LXTraceDahlia.html chrome
```

- The first suite tests typed ID and progress-token isolation, fractions, elapsed and unknown time, reordered timestamps, invalid calendar dates, unknown totals, cancellation, errors, late notifications, token reuse, ambiguous ownership, regression, missing updates, threshold boundaries and size limits.
- The second suite exchanges UTF-8 JSON-RPC over real pipes. It checks initialization, discovery, ping, two interleaved calls, cancellation, bounded batching, invalid and absent tokens, validation and recovery, oversized frames, Chinese messages, prefix analysis, append and CLI output before EOF. To exercise an extracted adapter, set `DAHLIA_MAIN` to its absolute `main.cjs` path for that suite.
- Desktop tests use a locally resolvable Playwright (tested with 1.62.1) plus installed browsers. To run all axe rules, set `AXE_PATH` to a trusted local copy of `axe.min.js` (tested with 4.10.3). Without it the suite explicitly reports that axe is unavailable. No test package is needed in production.
- Playwright uses fresh offline contexts with a Chinese browser locale and English first use. The suite checks switching, keyboard selection and shortcuts, reload, invalid and denied storage, playback, threshold changes, issue filtering, event inspection, malformed and oversized input recovery, literal markup in messages, append, long labels, confirmation, empty state, file selection and JSON download. It imports the actual output of `probe.cjs`. Layout checks use 960, 1280 and 1440 desktop widths plus 1440-wide 125% and 200% equivalents via CSS viewport and device scale. These are reflow simulations. No physical monitor zoom setting was changed.
- For visual review set `SCREENSHOTS` to an existing output directory. This writes English sample, live probe capture analysis and Chinese issue views as PNG. The controlled run used only synthetic inputs. No everyday browser profile, real conversations or external host integration were used.

To reproduce the two-way comparison without the test framework, run `node probe.cjs > trace.jsonl` in the adapter directory with UTF-8 redirection, then open the trace via **Add events**. A fresh trace should contain two starts, twelve progress updates for request 21 and two successful responses. The timestamps will vary.
