# Verification of 0.1.0

Tested on 2026-12-27 using synthetic inputs. No account, API key, live model or actual conversation was used.

| Host | Software | Evidence |
| --- | --- | --- |
| Windows 11 | Node.js 24.22.3 | 17 parser tests and 6 CLI/MCP process tests passed |
| Windows 11 | Edge 159.0.4402.78 | Headless Playwright 1.62.1, offline file URL, browser suite passed |
| Windows 11 | Chrome 158.0.8127.108 | Headless Playwright 1.62.1, offline file URL, browser suite passed |
| macOS | Desktop browsers | No physical Mac verification |

Node 20 is the intended minimum. Only the version listed above was exercised. The stdio tests use real child processes, including a live connection. They do not install or configure a third-party client.

## Reproduce

In the extracted source directory use the following commands. For the browser checks, replace the example HTML argument with the absolute path to the standalone release file to exercise that copy. Playwright must already be resolvable by Node, with both browser channels available. Keep browser checks sequential as they copy a synthetic string to the clipboard.

```sh
node --test tests/core.cjs
node --test tests/adapter.cjs
node build.cjs
node tests/browser.cjs LXStreamLodestar.html msedge
node tests/browser.cjs LXStreamLodestar.html chrome
```

Set `ADAPTER_ROOT` to the absolute directory of an extracted adapter to test that copy. Set `AXE_PATH` to a local axe-core script to include accessibility checks. Optionally set `SHOTS` to an existing empty output directory for three browser captures. No third-party test tools are included.

## Coverage and boundaries

- Core tests cover CRLF, multiline SSE, comments, heartbeats, open frames, JSONL, repeated and interleaved text, tool blocks, block gaps and reordering, bad fields, interrupted JSON, sequence numbers, Unicode offsets, output limits, missing stops, mixed inputs and size caps.
- Stdio tests cover line framing, split UTF-8, negotiation, initialization, notifications, ping, discovery, real recovery, malformed or oversized requests, unsupported data and error recovery. One-shot CLI tests include a truncated final character and rejection of interior byte errors. The example in each README was replayed against the process.
- Each browser used a fresh context with a Chinese locale. Checked English first use, both manual language directions, reload, invalid preference, denied storage, retained input and choice, sample data, file upload, paste, Ctrl+Enter, Escape, source selection, clipboard round trip, TXT/JSON contents, error recovery, confirmation and cancellation. HTTP(S) requests and page errors fail the run.
- Desktop layout checks ran at viewport widths 960, 1280 and 1440 CSS pixels with CSS zoom 100%, 125% and 200% in both languages. This simulates zoom inside the page. The preview is a 1440 × 900 Edge capture.
- axe-core 4.10.3 returned zero violations in each browser for the English sample, Chinese sample, paste error and empty workspace. These automated checks and keyboard exercises do not establish full accessibility conformance.
