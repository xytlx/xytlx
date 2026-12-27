# LXYamlGlint 0.1.0 test evidence

Local desktop run on 2026-12-27. Tests used fictional configurations and temporary browser contexts.

| System | Environment | Result |
| --- | --- | --- |
| Windows 11, build 22631 | Node.js 24.22.3 | 16 core and 3 adapter cases passed |
| Windows 11 | Edge 159.0.4402.78, Playwright 1.62.1 | Offline file workflow passed |
| Windows 11 | Chrome 158.0.8127.108, Playwright 1.62.1 | Offline file workflow passed |
| macOS | Desktop browsers | Not tested |

The supported runtime floor is Node.js 20. Only the version above was exercised. No assistant profile was changed. The protocol tests use real server processes with a test client, without a live assistant integration.

## Reproduce

From the source directory run these commands.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXYamlGlint.html msedge
node tests/browser.cjs LXYamlGlint.html chrome
```

The first three commands use only Node built-ins. The last two need a locally resolvable Playwright package and the named installed desktop browser. The HTML argument may also be an absolute path to a standalone copy. To exercise an unpacked adapter, set `GLINT_ADAPTER` to its directory before the adapter test. Optional `AXE_PATH` points to a trusted local axe-core script for automated checks. No test library is shipped with the application.

## What was checked

- The parser tests include compact maps in lists, escapes, CRLF, literal and folded blocks, comments, type paths, decimal normalization, duplicate keys, invalid Unicode, reserved keys, depth, size limits, error coordinates and 75 generated nested round trips. An additional local interoperability check read 118 synthetic records with PyYAML 6.0.5, including small scientific values. This spot check does not imply general YAML compatibility.
- The adapter tests exchange newline-framed JSON-RPC over real pipes. They cover negotiation, notification handling, ping, discovery, both directions, UTF-8 split across writes, bad parameters, oversized input, malformed frames, recovery, English and Simplified Chinese messages, CLI help and exit behavior.
- Each headless browser opened a local file offline with a Simplified Chinese browser locale. The run checked English startup, preference recovery, storage failure, live language changes, input retention, format selection, keyboard operation, error correction, loss confirmation, undo, path filtering, source navigation, an actual file chooser, Copy feedback and downloaded JSON and YAML contents.
- The layout matrix used 960, 1280 and 1440 CSS-pixel desktop viewports at 100%, 125% and 200% using CSS zoom in both languages. This simulates enlargement and does not test the browser's native zoom menu. The three 1440 × 900 screenshots were inspected separately. axe-core 4.10.3 reported no violations on the English sample, English input error and Chinese reverse sample in the tested browsers. Automated checks do not establish full accessibility conformance.
- No installation, online publishing, third-party client setup, browser extension or mobile test is needed for the standalone tool.
