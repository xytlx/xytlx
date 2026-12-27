# Verification for 0.1.0

Local run on 2026-12-27. Tests use synthetic names and clean browser contexts. No client configuration, account, live MCP target or personal workspace is required.

| Operating system | Runtime or browser | Evidence |
| --- | --- | --- |
| Windows 11 build 22631 | Node.js 24.22.3 | Core computation, CLI and live stdio subprocess tests |
| Windows 11 | Chrome 158.0.8127.108 | Local file, offline, English and Simplified Chinese, keyboard, workspace round trip and error recovery |
| Windows 11 | Edge 159.0.4402.78 | Same desktop browser suite |
| macOS | Desktop browsers | Not tested |
| Other Node versions | 20+ target | Not tested |

## Repeat from extracted source

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "ABSOLUTE_PATH_TO_LXToolParasol.html" chrome
node tests/browser.cjs "ABSOLUTE_PATH_TO_LXToolParasol.html" msedge
```

Replace the placeholder with the absolute path to the offline file. Browser tests require locally resolvable Playwright (tested with 1.62.1) and the indicated installed browser channel. Optional environment variables are `AXE` for a local axe.min.js file (tested with axe-core 4.10.3), `SHOTS` for an existing screenshot directory and `PARASOL_ADAPTER` for the extracted adapter directory instead of the source copy. No packages are fetched by these commands.

Core tests exercise the empty allow list, deny precedence, unknown names, explicit server state, 576 three-tool policy combinations, replay of changed fields across modes, malformed inputs and workspace validation. Process tests cover a live handshake before EOF, fragmented UTF-8, ping, discovery, both tools, bad parameters, oversized input, recovery and CLI output. The documentation example hides edit and keeps read visible.

The browser suite checks an English first run under a Chinese locale, switching and persistence, invalid or blocked preferences, keyboard toggling, sample loading, unsupported syntax, stale names, conflicts, server gating, comparison, approval invalidation, clipboard fallback, mode management and file download/reopen. It checks horizontal page overflow at 960, 1280 and 1440 desktop widths at 100%, 125% and 200% using CSS zoom. A long roster exercises scrolling through 128 names. With AXE set, the English and Chinese workspace views had no reported violations. This is not a full assistive-technology audit. Browser automation uses headless installed channels, not operating system display scaling. No external web requests were observed in these offline page tests.

The adapter was tested as an independent stdio child process, without registering it with any assistant. The calculation cannot certify any client's actual runtime state.
