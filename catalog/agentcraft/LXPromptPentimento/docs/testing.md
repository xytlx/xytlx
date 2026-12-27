# Verification for 0.1.0

Windows 11 desktop, build 22631. Node.js 24.22.3, Playwright 1.62.1, English UI and Simplified Chinese UI, browser locale zh-CN. Tests used isolated headless contexts and synthetic records. No daily browser profile, network service or model API was required.

| Environment | Observed result |
| --- | --- |
| Windows, Edge 159.0.4402.78 | Offline file flow passed, including a complete personal notebook and export round trip |
| Windows, Chrome 158.0.8127.108 | Same desktop flow passed |
| Windows, Node.js 24.22.3 | Five core tests and four CLI and MCP process tests passed |
| macOS, Node.js 20, third-party MCP hosts | Not exercised |

## Reproduce

In the source directory run the following commands. Core and process tests need only Node.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXPromptPentimento.html" msedge
node tests/browser.cjs "/absolute/path/to/LXPromptPentimento.html" chrome
```

Replace the path with the actual file. Only the browser checks require an externally provided Playwright module and the named installed desktop browser. Set AXE_JS to a local axe-core script to include automated accessibility checks. Set SHOTS to an existing empty output directory for three PNG captures.

Core coverage includes immutable prompt history, restoration, missing parents, duplicates, cycles, cross-version pairing, reversed wins, ties, vote invalidation, malformed references, closed input schemas and exact reconstruction of mixed-language and long text. The process tests drive both languages through real pipes, including all ten tools, protocol negotiation, notification handling, discovery, malformed JSON, excessive line length, invalid input, state errors and recovery.

Browser runs exercised keyboard activation, native dialog dismissal, locale persistence, invalid and blocked storage, optional answer differences, case selection, blind mapping across a language change, an edited answer, ties, publish, freeze, restore, UTF-8 text download, JSON round trip, rejected imports and cancelled replacement. Tests checked for page errors and HTTP requests. Widths were 960, 1280 and 1440 CSS pixels. CSS zoom and equivalent reduced desktop viewports covered 125% and 200%. These are simulations, not OS scaling tests. Axe-core 4.10.3 reported zero violations in each of three captured states on both browsers. This limited scan cannot establish full accessibility conformance.

For a manual sanity check, the fictional sample opens with versions 3 and 4, four of five inputs paired and two decisions. Judge the first case and check that the count increases to three. Change one of its answers and confirm that the count returns to two. Export, reopen and check the same totals. Restoring a prompt must leave the original versions and their answers intact.
