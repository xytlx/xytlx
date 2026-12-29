# Verification for 0.1.0

## What was exercised

Local checks on 2026-12-29 used Node.js 24.22.3. The service targets Node.js 22 or newer. Node.js 22 was not separately run.

| OS | Browser or process | Evidence |
| --- | --- | --- |
| Windows 11, build 22631 | Chrome 158.0.8127.108 | Real desktop browser engine, headless, offline file URL, English and Simplified Chinese, exported JSON read back |
| Windows 11, build 22631 | Edge 159.0.4402.78 | Same isolated desktop workflow, including failure recovery |
| Windows 11, build 22631 | Node.js subprocess | Core and stdio suites including live replies before EOF, language selection, malformed and oversized lines |
| macOS | Desktop browsers | Not tested |

The preview is a 1440 × 900 capture of the English sample. Browser checks use isolated Playwright sessions with a Chinese locale. They cover English first use, storage unavailable or invalid, language persistence after reload, switching without losing pins, Alt+/ with Enter and Esc, a rendered accessible heading, chart and legend order, attachment indexing, invalid JSON and orphaned tools, one-step undo, a non-executing HTML-like input, a long attachment name, an empty filter, file import, original file preservation, actual JSON download, and a desktop layout check at 200% CSS zoom. The session checks for unexpected HTTP(S) requests and uncaught page errors.

These are automated and visual walkthroughs. They do not certify screen-reader behavior, clipboard permissions, every MCP host, model token counts, or other platforms. No actual model or private conversation is required.

## Reproduce from source

Run in the source folder with Node.js on PATH. No build dependencies are required. For browser tests, make Playwright available to Node and have Chrome and Edge installed. The browser scripts accept an absolute HTML path and a browser channel. Temporary profile and download files use the process temporary directory.

```powershell
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
$html = (Resolve-Path ./LXBudgetTansy.html).Path
node tests/browser.cjs $html chrome
node tests/browser.cjs $html msedge
```

To verify an independent distribution, point the browser tests at the delivered HTML. Set `TANSY_ADAPTER` to the extracted adapter’s absolute `main.cjs` path before running `node --test tests/adapter.cjs` in the source folder. The [adapter guide](../adapter/README.md) also provides a live protocol check.

## Manual checks

1. Disconnect, open the HTML and check the sample. Its window is 4,096, its reply reserve is 1,024 and its packed input uses 2,194. The remaining space is 878. Inspect turn 03 for the paired tool.
2. Set the window to 2,000. Mandatory groups and the reply reserve exceed it by 72, so review is blocked. Restore 4,096, switch to Chinese and check that the conversation has not changed.
3. Try importing malformed JSON. Cancel and verify the original groups remain. Import the small example from the README, then save the message object and check the attachment suffix and absence of the first turn.
4. Press Alt+/, find the reply reserve, press Enter and check focus. Repeat with Esc to check the return path. Reload to reset the conversation and verify the chosen language when storage works.
