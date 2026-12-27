# Test notes for 0.1.0

The test system was Windows 11 (build 22631), Node.js 24.22.3 and Playwright 1.62.1. The adapter targets Node.js 20 or newer. Node.js 20 itself, macOS, Safari and screen readers were not exercised.

## Reproduce

In a fresh copy of the source tree, use Node.js with no package installation for the build and the first two suites.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The build writes LXShardMoraine.html next to build.cjs. The process tests use the bundled adapter directory. Set LX_ADAPTER to the absolute directory of an independently extracted adapter to target it instead.

For desktop checks, make Playwright available to Node's module resolver and use an installed desktop browser. Replace the placeholder with the absolute path to the HTML under test.

```sh
node tests/browser.cjs "<absolute-html-file>" msedge
node tests/browser.cjs "<absolute-html-file>" chrome
```

Set LX_AXE to an existing local axe.min.js for an optional audit. Set LX_SHOTS to an existing output directory to write en.png, action.png and zh.png. Browser runs use new offline contexts and synthetic files. No real user models or browser profiles are required.

## Observed results

| Environment | Evidence |
| --- | --- |
| Node.js on Windows | 11 engine tests and 4 child-process tests passed. |
| Windows, Edge 159.0.4402.78 | Offline file URL, both languages and task flow passed. |
| Windows, Chrome 158.0.8127.108 | Offline file URL, both languages and task flow passed. |

- Engine checks include equal file counts with both gaps and duplicates, numeric order, zero origin, distinct prefixes and totals, v2/v3 little-endian fields, array skipping, conflicting versions and identifiers, invalid and truncated headers, repeated keys, unsupported versions, and limits. A synthetic 512 GiB logical input with a small header required only the first 64 KiB. This fixture measures slice requests, not actual disk throughput or process memory.
- Process tests cover the MCP initialization sequence, ping, discovery, real tool calls, a split frame on an open pipe, Unicode, malformed and oversized messages, prohibited paths, language options and recovery.
- Browser checks include English in a Chinese locale, keyboard activation, switching and reopening, invalid preference fallback and blocked storage, an empty selection, pasted and imported lists, unreadable formats, cancellation at a controlled async read boundary, output protection and JSON download. The action scenario selects eight generated binary headers, with the third version differing from the other seven. The images contain no real model data.
- Layout checks used desktop widths of 960, 1280 and 1440 CSS pixels at 100%, 125% and 200% CSS zoom. The browser test checks document overflow and controls in both languages. Axe-core 4.10.3 reported no violations on the English initial sample, Chinese aligned sample and selected version conflict. Automated checks cover those states only and do not establish accessibility conformance.
- Weight validation, model loading, external clients, remote downloads and marketplace installation are outside this test scope.
