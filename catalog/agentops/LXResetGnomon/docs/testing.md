# Testing 0.1.0

Local verification on 2026-12-27 used Windows 11 (10.0.22631), Node 24.22.3 and synthetic data. The page was opened directly with file URLs. No provider account or user profile was involved.

| Platform | Desktop browser | Result |
| --- | --- | --- |
| Windows | Chrome 158.0.8127.108 | Offline journeys passed |
| Windows | Edge 159.0.4402.78 | Offline journeys passed |
| macOS | Any | Not tested |

## Reproduce

Run from an extracted source archive with Node.js 20+.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

Six engine tests and four subprocess tests passed. These cover cross-day offsets, explicit zones, daylight-saving gaps and overlaps, invalid dates, missing and used credits, expiry boundaries, ordering, recovery, escaped and UTF-8 folded calendar lines, UTC, stable event IDs and optional alerts. Subprocess tests start the actual adapter, exercise CLI output, split messages, handshake, ping, discovery, bilingual calls, malformed input, size limits and recovery.

Browser checks require Playwright resolvable by Node and the named desktop browsers already installed. Use an isolated test environment. Set the optional LX_AXE variable to a trusted local axe-core script to include the accessibility checks. Replace the HTML argument with the absolute release file path for package checks.

```sh
node tests/browser.cjs LXResetGnomon.html chrome
node tests/browser.cjs LXResetGnomon.html msedge
node tests/zoom.cjs LXResetGnomon.html
```

- A fresh browser with Chinese locale opened in English. Explicit language changes persisted when allowed. Invalid preferences returned to English. Denied storage still allowed session switching. Keyboard switching and Escape worked.
- Tests exercised the sample, empty list, draft preservation, time picker, error recovery, creation, edits, toggling used status, expiry ordering, filters, canceled and confirmed deletion, JSON round trip, rejected imports, canceled replacement, long text, literal HTML input and actual ICS downloads. No attempted HTTP requests or page errors were observed.
- Widths of 960, 1280 and 1440 CSS pixels were checked using desktop viewport and pixel-ratio emulation at 1, 1.25 and 2. The separate zoom test used clean temporary profiles with actual 125% and 200% browser zoom on both channels. It checks page and dialog widths at both language settings. Profiles remain in the test temp folder.
- Automated axe checks on the English workspace, calendar dialog and Chinese details returned no violations on both browsers. This is a limited automated check. No screen reader study or human user trial was conducted.
- The preview is an unmodified 1440 × 900 capture of the English sample view. The browser clock, region and test times affect the displayed values.

No hosted connection, graphical MCP client, third-party calendar import, notification delivery, macOS machine or Node 20 runtime was tested. Verification covers generated files and the local protocol boundary.
