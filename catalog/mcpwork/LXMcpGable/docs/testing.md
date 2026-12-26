# Verification record for 0.1.0

Checked 2026-12-26. The release target is a desktop browser opening a local HTML file. Tests used synthetic data, isolated browser contexts, offline mode and no external MCP connections.

| Operating system | Browser or runtime | Result |
| --- | --- | --- |
| Windows 11, build 22631 | Node.js 24.22.3 | Build succeeds, all 14 core tests passed |
| Windows 11 | Edge 159.0.4402.78, headless | Both languages, desktop layouts and offline interactions passed |
| Windows 11 | Chrome 158.0.8127.108, headless | Both languages, desktop layouts and offline interactions passed |
| macOS | Desktop browsers | Not tested |

## Reproduce

Run from the extracted source directory with Node.js 20+.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXMcpGable.html" msedge
node tests/browser.cjs "/absolute/path/to/LXMcpGable.html" chrome
```

Point the browser commands at the release HTML. Browser tests use an externally available Playwright module (tested with 1.62.1) and an installed browser channel. No Playwright module is needed by the converter or core tests. Set AXE_PATH to a trusted local axe-core bundle to repeat automated accessibility checks. CAPTURE optionally names an existing directory for three PNG snapshots.

## Checks and limits

- Local and HTTP mappings in both directions. Escaped quotes, spaces, backslashes, dotted names, arrays, Unicode, TOML comments, child tables and literal strings. Separate cross-check with Python 3.12 tomllib decoded 128 synthetic TOML outputs and compared arguments and header placeholders.
- Duplicate keys, duplicate tables, conflicting types, malformed shapes, unsupported fields, case-insensitive header collisions, conflicting enable flags and secret replacements. Tests assert that planted values do not appear in output or audit records.
- A Chinese browser locale still starts in English. Manual switching during an invalid draft preserves text and updates feedback. Tests cover reload, invalid preference, unavailable storage, project independence, keyboard toggling, error recovery, long text, empty selection, clearing and inert markup. The copy test intercepts clipboard writes and compares the payload with the rendered text. A missing clipboard triggers manual selection. OS clipboard policies vary.
- Desktop widths of 960, 1280 and 1440 pixels, with 100%, 125% and 200% zoom equivalents using Chromium desktop viewport and device-scale emulation. Automated axe-core 4.10.3 checks reported no violations in the tested states. These checks do not establish complete accessibility conformance or physical high-DPI device coverage.
- No live host installation, authentication, command execution or endpoint access was attempted. Compatibility is limited to the documented input subset. Scope does not include a live connection test or a host repair.
