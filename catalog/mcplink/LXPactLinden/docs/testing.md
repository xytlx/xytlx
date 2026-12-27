# Offline checks for 0.1.0

Tested on 2026-12-27 using synthetic records. No live assistant, real account data, network server or external MCP server was used.

| System | Browser or runtime | Result |
| --- | --- | --- |
| Windows 11 Pro, build 22631 | Microsoft Edge 159.0.4402.78 | Passed offline desktop flows |
| Windows 11 Pro, build 22631 | Chrome 158.0.8127.108 | Passed offline desktop flows |
| Windows 11 Pro, build 22631 | Node.js 24.22.3 | 9 core tests and 5 real process tests passed |
| macOS | Desktop browsers and Node | Not tested |

The browser script launches installed browser channels in fresh headless contexts with networking disabled. It opens the local HTML file, checks the sample and the saved JSON from a supplied synthetic file, exercises recovery, confirmation, keyboard actions, English default, Chinese selection, persistence, invalid preferences and blocked storage. Both languages and the preview are checked at desktop widths 960, 1280 and 1440 with CSS zoom factors 1, 1.25 and 2. This is a layout test, not physical monitor scaling. The optional axe run evaluates the two English states and the Chinese combined view with all default rules enabled. An automated scan does not establish WCAG conformance.

Core checks cover literal text, UTF-8, skipped media, private fields, duplicate keys, numeric precision, object comparison, safe limits, errors and idempotence. Process checks start Node, exercise the CLI, split a UTF-8 frame, negotiate initialization, discover and call both tools, reject bad requests and recover after invalid or overlong input. Only the local protocol exchange was verified. Node 20 is the target minimum and was not run separately.

## Replay from extracted source

Use a disposable working copy. The build writes only the generated HTML. No packages are needed for the build, CLI, server or Node tests.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXPactLinden.html msedge
node tests/browser.cjs LXPactLinden.html chrome
```

For browser tests, supply Playwright through the test environment and install the selected browser separately. An absolute release HTML path also works. Set `LINDEN_SHOTS` to an existing temporary folder for PNG captures. Set `LINDEN_MAIN` to the extracted adapter entry to test it independently. Set `LINDEN_AXE` only to a trusted local axe-core file for the optional accessibility pass. That pass allows test script injection in its isolated context. Leave it unset to check with unmodified page policy. No test library ships with the application.
