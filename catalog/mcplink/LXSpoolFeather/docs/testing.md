# Testing LXSpoolFeather 0.1.0

## Reproduce

From the source directory with Node.js 22 or newer, run the following commands. The build uses only built-in modules. The generated HTML must match the distributed HTML byte for byte.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

Browser checks require Playwright resolvable by Node and installed desktop browsers. Replace the first argument with the absolute path to the HTML under test. A path with spaces must stay inside the quotes. Each test launches an isolated, offline browser context.

```sh
node tests/browser.cjs "<absolute path to LXSpoolFeather.html>" chrome
node tests/browser.cjs "<absolute path to LXSpoolFeather.html>" msedge
```

To exercise a standalone adapter ZIP, extract it into a fresh directory. Set the environment variable `SPOOL_ADAPTER` to the directory containing its main.cjs and rerun the adapter test. Omit that variable for the source-tree test. Optionally set `SPOOL_SHOTS` to an existing empty folder to save test screenshots.

The browser test checks the search field's role, accessible name and description through the Chromium accessibility tree. To include an axe scan, set `AXE_JS` to the absolute path of a trusted local `axe.min.js` before running the two browser commands. This optional library is injected into the isolated test tab only. Neither the HTML nor the adapter needs it.

## Local evidence

Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1, 2026-12-29.

| Surface | Checks passed |
| --- | --- |
| Shared index, five tests | Mixed line endings, blank lines, exact range boundaries, Unicode continuations, bounded context, same-line hits, previews, size and line limits |
| MCP stdio, four tests | Child processes, initialize and initialized, tool discovery, all four calls, search for line 10,001 of 20,000, long-line reconstruction, language flag, quota and recovery, process isolation, malformed JSON, oversize frame, stale handles and path rejection |
| Chrome 159.0.8154.113 | Offline file, generated sample, keyboard focus, pagination, search, supplied text, UTF-8 download comparisons, confirmations, limits, language and layout tests |
| Edge 159.0.4402.78 | Same desktop browser suite |

Browser checks used 1440 × 900 and 960 × 700 desktop viewports, a 200% CSS zoom check, a Chinese browser locale, English first launch, both language directions, reload, invalid and inaccessible storage. They covered reaching line 200,000, rejecting 200,001 lines, a query crossing a page boundary, markup as text and mixed separators. The test dispatches paste events using controlled text and exercises typed input. It does not read or replace the machine clipboard. No HTTP(S) request from the page or uncaught page error was observed.

The dialog regression tests run cancel, reopen and confirm in one JavaScript task. They check the row count immediately and also after a previous dialog's close event arrives during the next confirmation. They exercise a reopened draft, Escape while replacing text, and interrupted indexing both before and after the first animation frame. The old build left 64 rows after confirmation and could erase a fresh draft. The corrected build clears synchronously and keeps the new draft intact.

The English opening view and the Simplified Chinese last-page view each reported zero violations in both browsers with axe-core 4.10.3 and tags `wcag2a`, `wcag2aa`, `wcag21aa`. Both browsers exposed the search field as a textbox with its localized name and a separate case-sensitive search description. The decorative icon has no accessible label. Automated checks cover only the selected rules and views.

These checks do not establish compatibility with every MCP host, the minimum Node version, a physical macOS system, Safari, screen readers or OS clipboard policies. No human usability study was performed.

## Manual walkthrough

1. Disconnect from the network and open the HTML. Search the example for `retry`, press Enter once and select the match with context. Expect lines 92–96 including a hit on 94. Switch languages without losing that selection.
2. Choose Paste output and enter three lines containing `first`, `中间` and `last`. Open the text. Set From to 2 and To to 1. Check that the export control is disabled. Change To to 2. Save the range and verify that only the middle line and its separator are present.
3. Start clearing and press Esc. Check that the text remains. Clear again and confirm. Verify an empty reader. Use Alt + /, type part of the paste action name and press Enter. The action should receive focus without opening the dialog.
4. Connect the extracted server and follow the [four tool calls](../adapter/README.md). Check that a released handle no longer works and restarting yields a new session.
