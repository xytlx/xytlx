# Testing LXEvalSprig 0.1.0

Local checks on December 27, 2026 used synthetic records only.

| System | Runtime | Evidence |
| --- | --- | --- |
| Windows 11 23H2 (22631) | Node.js 24.22.3 | 8 engine tests and 5 real CLI/stdio tests passed |
| Windows 11 23H2 | Edge 159.0.4402.78 | Offline file workflow passed |
| Windows 11 23H2 | Chrome 158.0.8127.108 | Offline file workflow passed |
| macOS | No device available | Untested |
| Other Node releases and third-party MCP clients | No compatibility run | Untested |

## Reproduce

From the extracted source directory, use Node.js 20 or later. Building and running unit and adapter tests requires only Node built-ins.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The stdio tests exercise the actual process, including two languages, a split UTF-8 message, initialization and version negotiation, tool discovery, evaluation before EOF, malformed input, oversized lines and recovery. Set `SPRIG_ENTRY` to an absolute extracted adapter `main.cjs` path to repeat against that copy.

For the browser checks make Playwright available to Node and have the two browsers installed. The test machine used Playwright 1.62.1. Replace the placeholder with the absolute file path. Optional `SPRIG_SHOTS` points to an existing directory for three screenshots. Optional `SPRIG_AXE` points to a trusted, local axe-core browser script.

```sh
node tests/browser.cjs "/absolute/path/to/LXEvalSprig.html" msedge
node tests/browser.cjs "/absolute/path/to/LXEvalSprig.html" chrome
```

Both runs used fresh headless desktop contexts, Chinese browser locale, offline mode and network interception. They exercised the synthetic example, selection, filtering, rule edits across language switches, error recovery, partial imports, deletion confirmation, an invalid rule, a near-limit file, suite and report downloads, keyboard activation and blocked or invalid preferences. The layout checks used desktop widths of 960, 1280 and 1440 at effective 100%, 125% and 200% via adjusted CSS viewport and device scale factor. This approximates zoom without operating the browser menu.

Axe reported no violations on the English overview, rule editor, Chinese evidence view or guide in these runs. These checks do not establish full accessibility conformance. No physical screen-reader or user study was conducted. No browsers, testing libraries, Node executables or private data are included.
