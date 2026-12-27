# Verification of 0.1.0

Local results on 2026-12-27. The checks used synthetic messages and isolated browser contexts. No daily profiles, external delivery or installed assistant configuration were involved.

| Platform | Runtime | Observed result |
| --- | --- | --- |
| Windows 11, build 22631 | Node.js 24.22.3 | All six core tests and three adapter tests passed. |
| Windows 11 | Chrome 158.0.8127.108 | Offline file flow, keyboard, localization, layout, axe and stdio return trip passed. |
| Windows 11 | Edge 159.0.4402.78 | Same checks passed. |
| macOS | Desktop browsers, Node.js | Not tested. |

Node 20+ is the intended runtime. Node 20 itself and specific third-party MCP hosts were not tested. Protocol checks spawn actual stdio processes. The browser suite uses Playwright 1.62.1, desktop browser channels and, when supplied, axe-core 4.10.3. There is no runtime dependency on those test tools.

## Reproduce from the extracted source directory

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXHuddleMantle.html" msedge
node tests/browser.cjs "/absolute/path/to/LXHuddleMantle.html" chrome
```

Replace the sample path with the actual standalone file path. For browser checks make Playwright resolvable and have the chosen desktop browser installed. Optionally set AXE_JS to a trusted local axe.min.js, RELAY_SHOTS to an existing output directory or RELAY_ADAPTER to an extracted adapter folder. Only test scripts consume these options. The browser suite exercises a JSON transfer to a real Node process and back, so it needs Node and the adapter.

## Coverage

- Core checks cover routing, root and parent IDs, reply direction, terminal receipts, repeated confirmations, isolated room and role views, malformed packets, atomic rollback, ID conflicts, duplicate replay, unknown fields, text and capacity limits.
- Process checks cover initialization, version negotiation, notifications, ping, discovery and calls, split UTF-8 frames, multiple lines, invalid JSON, oversized frames, bad arguments, two independent sessions, export/import and recovery. The example in the README was also run against the server.
- Browser checks start with a Chinese browser locale and English UI, switch both ways with drafts intact, reopen, reject invalid preferences and operate with storage blocked. The tests use search, filters, sample data, a new empty room, a question, replies, receipts, a downloaded file, a wrong recipient, retry, repeated import, a long subject, inert markup and colliding message IDs in different rooms. They inspect the accessibility tree when available and run axe on the opening view, export dialog and Chinese workspace when AXE_JS is set.
- Layout checks use 960, 1280 and 1440 desktop pixel widths, CSS zoom at 100%, 125% and 200%, plus equivalent reduced layout viewports for 125% and 200%. These are automated approximations of browser zoom. The review included real 1440 × 900 screenshots. Automated checks are partial, with no screen-reader study or formal accessibility certification.
