# Verification for 0.1.0

Tests used synthetic input on Windows 11 (build 22631), Node.js 24.22.3, Git 2.56.0.windows.4, Playwright 1.62.1, Edge 159.0.4402.78 and Chrome 158.0.8127.108. The supported runtime target is Node 20+. Node 20, macOS and third-party assistant hosts were not directly tested.

## Repeat from the extracted source directory

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXIgnoreEspalier.html" msedge
node tests/browser.cjs "/absolute/path/to/LXIgnoreEspalier.html" chrome
```

Core and adapter tests use Node built-ins. The core comparison requires Git on PATH. Browser tests require separately available Playwright and the respective installed browser. Pass the distribution HTML as the first argument. Optional environment variables are ESPALIER_ADAPTER (absolute extracted main.cjs), ESPALIER_AXE (local axe script) and ESPALIER_SHOTS (existing output folder). Test-only dependencies are absent from the runtime and the archives.

## Checks performed

- Nine core tests passed. Isolated Git repositories with empty configuration supplied an independent check-ignore --no-index -v -n -z oracle for synthetic cases. The assertions compare visibility, deciding file and line. Cases include 156 generated paths, precedence across nested files, escaped literals, negation, blocked parents and rechecking proposed rules. The UI slash is a directory type marker. Tests create the real directory and query its name without the marker to avoid matching a final empty child.
- Four process tests passed. They exercised the standalone CLI, fragmented JSON-RPC, initialization, tool discovery, bilingual error handling, oversized frames, ping, real calls and recovery. They inspected both text JSON and structured data.
- Offline file URLs in isolated Edge and Chrome passed. A Chinese browser locale still starts in English. Checked both directions, reload, invalid and blocked storage, keyboard activation, input errors, deep paths, literal HTML-like filenames, line edits, switch restoration, reset, sample replacement, exported JSON and exception output. No remote requests or page errors were observed.
- Each browser checked both languages at desktop widths 960, 1280 and 1440 with 100%, 125% and 200% document CSS zoom. These are automated layout checks. Browser chrome zoom, hardware displays and assistive technology were not exhaustively tested.
- Local axe-core 4.10.3 found zero violations in the English trace, exception preview, Chinese trace, input editor and guide on both browsers. Automated results are limited to these states. The English preview shows the working sample.

To check manually, preview the built-in harvest.csv exception. Only that file should change among nine supplied paths. Disabling root line 3 also lets its existing exception work. Replacing that line with /build/* still excludes build/reports/. Reset edits to return to the sample.
