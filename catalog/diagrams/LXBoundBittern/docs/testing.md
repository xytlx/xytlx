# Verification for 0.1.0

Tests ran on 2026-12-29 on Windows 11 (build 22631), with Node.js 24.22.3. The service targets Node.js 22 or newer. Node.js 22 itself and physical macOS systems were not tested. No mobile checks were performed.

| Surface | Environment | Evidence |
| --- | --- | --- |
| Domain engine | Node.js, built-in test runner | Six tests passed covering ownership and lexical warnings, model immutability, references, invalid input, limits, quoting, SVG escaping, formula prefixes, disconnected nodes, parallel and symmetric links. |
| MCP stdio | Real child processes using JSON-RPC lines | Two tests passed covering initialize, notifications, schema, listing, ping, custom model calls in both languages, protocol and model errors, an oversized line and recovery. |
| HTML | Chrome 159.0.8154.113 on Windows | Offline desktop workflow passed. |
| HTML | Microsoft Edge 159.0.4402.78 on Windows | Offline desktop workflow passed. |

Browser checks used Playwright 1.62.1 with fresh offline contexts and a Chinese browser locale. The initial view was English. The checks cover explicit selection, language persistence, invalid settings, blocked storage, draft preservation, search and keyboard focus, an invalid JSON retry, imported data, stateful filtering, owner assignment, context and term renaming, undo, a new Chinese model with two contexts and one mapping, file reload, deletion protection, map zoom and four downloads. No HTTP or HTTPS requests or page errors were observed. A 720 × 450 CSS viewport checks reduced desktop workspace size. The example screenshot is from Chrome at 1440 × 900.

A local axe-core scan on the map and review views reported no violations for the tested WCAG A/AA tags. This is a limited automated check. No screen reader certification, external MCP client or cloud integration testing was performed.

## Repeat

From the extracted source root, run the following in PowerShell. Browser tests expect Playwright on the Node module search path and installed Chrome and Edge desktop channels. A local copy of the axe-core browser script can optionally be supplied via AXE_JS. No scanner is bundled.

```powershell
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
$html = (Resolve-Path ./LXBoundBittern.html).Path
node tests/browser.cjs $html chrome
node tests/browser.cjs $html msedge
```

To exercise an extracted adapter, set BITTERN_ADAPTER to the absolute path of its main.cjs before the adapter test. For a manual smoke test open the standalone page, inspect the Orders to Billing contract, assign Shipping an owner and verify that the review count drops from three to two. Save JSON and reopen it. Confirm that the owner remains, then try a malformed JSON draft and verify that cancelling leaves the map intact.
