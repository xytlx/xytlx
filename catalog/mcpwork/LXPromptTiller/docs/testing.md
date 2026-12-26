# Verification for 0.1.0

Test data consists of synthetic gallery prompts. The browser operates on a standalone HTML file in an isolated offline test profile. The stdio tests use child processes and never edit a host configuration.

## Reproduce

In the unpacked source directory, run the following with Node.js 20 or later.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The desktop tests additionally require a locally resolvable Playwright module and the corresponding installed browser. Replace the sample path with the absolute path of the standalone file. To include the accessibility audit, set AXE_PATH to a trusted local axe.min.js. To check a separately unpacked adapter, set ADAPTER_MAIN to its absolute main.cjs path. Leave these variables unset for the normal source-only Node tests. The browser tests create and remove their own temporary test folders.

```text
node tests/browser.cjs "/path/to/LXPromptTiller.html" msedge
node tests/browser.cjs "/path/to/LXPromptTiller.html" chrome
```

## Observed on 2026-12-26

| Environment | Result |
| --- | --- |
| Windows, Node.js 24.22.3 | Seven core and four process tests passed. These cover one-pass substitution, required and optional arguments, repeated references, invalid structure and duplicate keys, size limits, bilingual help, initialization, ping, metadata, retrieval and recovery. |
| Windows, Microsoft Edge 159.0.4402.78 | Passed the desktop workflow at widths 960, 1280 and 1440. Verified actual 125% and 200% page zoom in separate temporary profiles. |
| Windows, Google Chrome 158.0.8127.108 | Passed the same workflow and zoom checks. |
| Windows, Python MCP client 2.4.1 and Node adapter | Independent stdio client sessions used 2025-11-25 initialization and 2026-07-28 discovery. Both listed the exported template, rejected missing arguments and returned four messages matching browser roles and text on retry. |
| macOS desktop and other browsers | Not tested. |

Playwright 1.62.1 exercised editing, insert and rename, role changes, deletion and cancellation, reorder, invalid import recovery, template switching, copying or the manual fallback, keyboard access, long names and language changes. The tests cover English first use with a Chinese browser locale, preference persistence, invalid preferences and disabled storage. An exported JSON download excluded trial values. The Node subprocess read this very download and returned the same four messages. The browser reimport retained structure and started with empty values.

Axe-core 4.10.3 reported no violations on the checked English and Chinese workspaces and guide. Automated checks do not establish full accessibility compliance. The suite does not read the system clipboard, exercise a particular vendor's prompt picker, call an AI model, or verify manual setup in every client. Node.js 20 is the minimum target and was not the runtime used here.
