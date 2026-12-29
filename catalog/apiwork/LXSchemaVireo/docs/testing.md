# Testing LXSchemaVireo 0.1.0

## Reproduce

Use Node.js 22 or newer. The build, unit tests and stdio tests use built-in modules exclusively. Run these commands from the source directory.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
```

The browser harness also requires Playwright available to Node and the corresponding installed desktop browser. Pass the page's absolute path as a quoted argument. In PowerShell run the following commands.

```powershell
$page = (Resolve-Path ./LXSchemaVireo.html).Path
node tests/browser.cjs "$page" chrome
node tests/browser.cjs "$page" msedge
```

Use an optional third argument for an existing screenshot directory. It writes en.png, action.png and zh.png. For a separate extracted adapter, set LXSV_ADAPTER to its absolute directory before running tests/adapter.cjs. Leave it unset for the source copy.

## Observed on 2026-12-29

| Environment | Exercise | Result |
| --- | --- | --- |
| Windows 11, build 22631, Node 24.22.3 | 13 core cases and 2 stdio sessions | Passed |
| Windows 11, Chrome 159.0.8154.113, Playwright 1.62.1 | Offline file and interaction checks | Passed |
| Windows 11, Edge 159.0.4402.78, Playwright 1.62.1 | Offline file and interaction checks | Passed |
| macOS | Desktop browsers | Untested |

The parser cases cover SDL, introspection shapes, nested wrappers, aliases across lines, mutation and subscription roots, arguments, defaults, deprecations, fragment reuse, unresolved parents, missing fields, malformed input, escaping and expansion bounds. The stdio tests start a child process and check negotiation, discovery, calls, English and Chinese output, errors and recovery after an oversized frame.

The browser checks used isolated headless sessions with a Chinese locale. Both started in English, remembered a manual switch after reload, fell back on an invalid preference and switched with storage blocked. Tests exercised action search and keyboard focus, filters, cancellation, empty input, syntax recovery, custom SDL and query text, file input with a Unicode file name, JSON introspection, a literal markup string, and reading both downloads. No HTTP requests or page errors were observed. Layout checks include 1440 × 900 and a narrower desktop window with CSS zoom. These checks are not a full accessibility audit.

## Manual check

1. Open the HTML with networking disabled. Select planets and check that the list type is [Planet!]!, first defaults to 10 and the supplied value is 3.
2. Select Needs review and inspect legacyCode. The replacement is catalogId. Select magnitudeV and confirm that it has no declared type. Use the line button to return to the query.
3. Switch language while editing a draft. The text must stay unchanged. Leave the query unfinished, apply, correct it and retry. Inspect both downloads for the expected paths.
4. For keyboard use, try Alt+/, type a label, press Enter to focus it, and press Space to activate. Esc closes the action search without activating a command.
