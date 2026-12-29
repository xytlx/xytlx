# LXPromptAcanthus 0.1.0 verification

## Tested configuration

Windows build 22631, Node.js 24.22.3, Playwright 1.62.1. Installed desktop browser channels launched headlessly with an isolated profile, zh-CN locale, an offline context and a local file URL.

| Operating system | Browser | Result |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed |
| macOS | Desktop browsers | Not tested |

The minimum Node target is 22. A separate Node 22 installation and third-party MCP host were not tested.

## Reproduce

From the extracted source directory, with Node on PATH, run

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXPromptAcanthus.html" chrome
node tests/browser.cjs "LXPromptAcanthus.html" msedge
```

The last two commands need Playwright on the Node module search path and the named browser installed. You can pass the absolute path of another copy of the HTML instead. Set ACANTHUS_ADAPTER to the unpacked adapter directory to exercise that copy. The application and adapter have no package dependencies.

## Coverage

- Ten core and build checks cover field order, duplicate use, literal replacement and highlights, malformed tokens, choices, dates, numbers, missing required columns, optional defaults, CSV quoting, multiline input, TSV, malformed structures, limits and the script digest.
- Four process tests cover initialization, notification, tool discovery and schemas, row and table execution, comparison with the same renderer, English and Chinese diagnostics, malformed input, oversized lines, recovery, and sequential requests before stdin closes.
- Both browsers passed the same script. It exercises first use, language retention and fallback under invalid and blocked storage, action search and keyboard return, editable examples, rule editing, batch correction, new and cancel, JSON reimport, TSV file input, invalid-file recovery, real TXT and JSON downloads, inert markup, fixed date insertion, dark mode, a denied clipboard simulation, and desktop layout checks including 150% CSS zoom. Network and page errors fail the test. Clipboard fallback checks the text selection without writing to the user's clipboard. The browser's download directory and clipboard permissions still depend on local settings.

## Manual check

Open the HTML offline. Change a field and compare the highlighted preview with the downloaded TXT. Select Batch table, change a choice to an unlisted value, and follow the error to the cell. Correct it and verify the JSON order. Switch languages and check that the text is unchanged. Save a template and open it again. Confirm defaults are present and manually entered values are absent. Compare the HTML digest against SHA256SUMS.txt after rebuilding.
