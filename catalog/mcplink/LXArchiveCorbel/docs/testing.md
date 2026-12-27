# Local verification · 0.1.0

Recorded on 2026-12-27. All inputs were generated for testing. The screenshot in this folder is the English sample view in a desktop browser.

| Environment | Evidence |
| --- | --- |
| Windows 11, Node.js 24.22.3 | 9 parser cases and 6 adapter cases passed with the built-in test runner. Node 20 is the intended minimum and was not separately run. |
| Windows 11, Edge 159 | Isolated headless desktop channel, local file offline. English and Simplified Chinese UI, keyboard, selection, manual clipboard fallback, errors, layout and zoom passed. |
| Windows 11, Chrome 158 | Same isolated desktop checks passed. |
| macOS | No physical Mac tests. |

## Reproduce

From the source directory run

~~~sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXArchiveCorbel.html" msedge
node tests/browser.cjs "/absolute/path/to/LXArchiveCorbel.html" chrome
~~~

Browser tests use Playwright (tested with 1.62.1) resolved through normal module lookup and installed browser channels. The tests use fresh temporary profiles and leave them separate from daily settings. Set LX_TEST_ROOT to an existing temporary directory to direct test files there. Set LX_AXE to the absolute path of an external axe-core script for optional checks. LX_SHOTS selects an existing screenshot output directory. Set LX_ADAPTER to a separately unpacked adapter directory to retest that package with tests/adapter.cjs.

## Coverage and boundaries

- The core tests construct actual ZIP buffers including Store, raw Deflate, data descriptors, UTF-8 paths, empty files, partial ranges, dense newlines, long Unicode lines and corrupt data. They cover traversal, aliases, name collisions, links, split and encrypted archives, ZIP64 markers, invalid sizes, CRC mismatches, nested ZIP data, binary content, excessive directory growth and an 8 MiB expansion claiming four bytes.
- The adapter suite launches Node child processes and exchanges newline-delimited JSON-RPC messages. It checks initialization, notification silence, ping, tool discovery, filtering, excerpts, invalid requests, recovery after oversized input, language fallback, source isolation, unchanged archive bytes and CLI operation. A separate interoperability run used Python zipfile with streaming descriptors, Unicode names and a ZIP comment. A live server retained its startup snapshot after the synthetic file was replaced. Ten reads of a 4 MiB entry succeeded with a 64 MiB V8 old-space limit. This limit does not cap total process memory.
- Browser checks exercise both real file selection via the file input and built-in example bytes. They cover English startup under a Chinese locale, explicit choice, reopen, blocked storage, invalid values, keyboard breadcrumbs and line selection, display of literal markup, clipped output, failed imports, corrupt entries and recovery. Copy fallback is forced to check the precise output without relying on desktop clipboard permissions.
- Layout checks cover 960, 1280 and 1440 desktop widths and the corresponding reduced CSS viewports at 125% and 200%. Separate isolated browser profiles also apply native 125% and 200% zoom at a 1440-wide window and check the scale and live controls. No HTTP(S) requests were observed from the page. axe-core 4.10.3 reported no violations on the tested English and Chinese views. This is a scoped automated check, with no claim of full conformance or human assistive-technology testing.
- The MCP tests use a protocol client in a test harness. They do not install the tool into a real assistant, configure accounts, test cloud services or establish compatibility with every client.
