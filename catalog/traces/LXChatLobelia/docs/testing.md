# LXChatLobelia 0.1.0 validation

Tested on 2026-12-29 with synthetic data. Playwright 1.62.1 ran installed desktop browsers headlessly. No account or real chat was used.

| Platform | Runtime | Observed |
| --- | --- | --- |
| Windows 10.0.22631 | Node.js 24.22.3 | Nine converter tests and two stdio process tests passed. |
| Windows 10.0.22631 | Chrome 158.0.8127.108 | File launch, bilingual editing, download and print rendering passed. |
| Windows 10.0.22631 | Edge 159.0.4402.78 | File launch, bilingual editing, download and print rendering passed. |
| macOS | Desktop browsers | Not tested. |

The browser suite opens the actual HTML with a Chinese browser locale. It checks English first use, switching both ways without losing edits, remembered choice after reload, invalid preference and inaccessible storage. It covers control names, Alt + /, Enter and Escape, empty selection, filtering, failed import, pasted messages, UTF-8 JSONL, preserved filenames, exclusion, aliases, folds, tables and Markdown preview. It downloads both formats, opens the resulting HTML and generates a nonempty A4 PDF via the browser engine. It checks for active elements from untrusted input, unexpected requests and page errors. No HTTP(S) requests were observed. Desktop layout checks used 1440 × 900 and 1000 × 680, with an extra 125% CSS zoom check.

The stdio suite launches Node as a child process. It exercises initialization, tool discovery, bilingual results, ping, unknown methods and tools, invalid data, size limits and subsequent recovery. These runs do not certify a third-party MCP client, Markdown viewer, physical printer, screen reader or accessibility standard. The minimum supported Node version is 22. Only the version in the table was exercised.

## Replay

In the source directory with Node.js 22+, run the following commands. They use only built-in modules.

    node build.cjs
    node --test tests/core.cjs
    node --test tests/adapter.cjs

For the browser tests, make Playwright resolvable by Node and use installed Chrome and Edge. Pass an absolute HTML path. Example in PowerShell from the project folder:

    $page = (Resolve-Path ./LXChatLobelia.html).Path
    node tests/browser.cjs "$page" chrome
    node tests/browser.cjs "$page" msedge

Set LOBELIA_ADAPTER to the absolute path of the extracted main.cjs before the adapter test to check the separate adapter archive. Set LOBELIA_SHOTS to an existing empty folder before a browser run to keep the three captures.

## Manual check

1. Double-click the HTML file in a fresh desktop browser profile. Check the sample badge and change the language twice.
2. Import an unmatched opening brace. Verify the error and cancel. The sample should still be there. Import the JSON example in the README.
3. Exclude the first turn, inspect it without reselecting it, rename the assistant and collapse tool records. Check the count and preview.
4. Save both formats. Check that the first message is absent, the table has two columns and the tool value is present after expansion. Open the HTML offline and inspect print preview.
5. Use the [stdio example](../adapter/README.md) to compare a second conversion with the same title, selection and aliases.
