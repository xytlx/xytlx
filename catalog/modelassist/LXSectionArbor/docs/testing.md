# LXSectionArbor 0.1.0 · Local checks

## Environment

Tested on 2026-12-27 on Windows 11 desktop (build 22631) using Node.js 24.22.3, Playwright 1.62.1, installed Edge 159.0.4402.78 and Chrome 158.0.8127.108 in isolated headless contexts. Tests opened the standalone file via a file URL with network access disabled. The preview image is the English sample in Edge.

## Repeat from the source root

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute-path-to-LXSectionArbor.html>" msedge
node tests/browser.cjs "<absolute-path-to-LXSectionArbor.html>" chrome
```

The build and Node test suites require no packages. For browser checks, use an environment with Playwright resolvable by Node and the corresponding desktop browsers available. Set `ARBOR_AXE` to an existing trusted local axe-core script for accessibility checks. Set `ARBOR_SHOTS` to a dedicated existing output directory for three PNG captures. To exercise a separately extracted adapter, set `ARBOR_MAIN` to its absolute `main.cjs` path.

## Observed results

- **9 core tests passed.** Checked heading levels, prefaces, duplicate labels, literal records, fences, protected blocks, byte caps, Unicode boundaries, BOM and CRLF, exact overlap, resource limits and reconstruction. The deterministic sweep covers 80 inputs.
- **4 adapter tests passed.** A child process answered a live session before EOF. Verified 2025-11-25 negotiation, tool discovery, split and indexed reads, fragmented UTF-8, multiple requests per write, invalid input, an oversized frame followed by a ping, CLI JSON and help in both languages.
- **Both browsers passed.** A fresh Chinese-locale context opened in English. Verified both language directions, reload, invalid preference fallback, blocked storage, editor preservation, keyboard skip, sample, replacement cancellation, malformed UTF-8, invalid JSON, limit recovery, clipboard fallback, literal markup, source location, repeated headings and downloads. Parsed Markdown and section JSONL downloads matched core output. No HTTP(S) page requests or uncaught page errors were observed.
- Checked both languages at widths of 960, 1280 and 1440 CSS pixels at 900 pixels high, with 100%, 125% and 200% body CSS zoom. Checked horizontal overflow and control bounds. The zoom check simulates enlarged content, not operating system magnification. Optional axe-core 4.10.3 checks with WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags returned no violations in the tested views.

No macOS device, Safari, Node 20 runtime, external assistant client, native browser zoom menu, screen reader or human usability panel was tested. Automated checks do not establish full accessibility conformance or compatibility with every client.
