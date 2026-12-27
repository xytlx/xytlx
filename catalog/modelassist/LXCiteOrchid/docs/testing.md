# LXCiteOrchid 0.1.0 checks

Local development checks on Windows 11 (10.0.22631), Node.js 24.22.3 and Playwright 1.62.1. Both browsers used isolated headless contexts, a Chinese locale, offline mode, synthetic data and local file URLs.

| Desktop environment | Checks observed |
| --- | --- |
| Windows / Microsoft Edge 159.0.4402.78 | English launch, Chinese and English interaction, files, recovery, keyboard and layout passed |
| Windows / Google Chrome 158.0.8127.108 | Same browser suite passed |
| macOS | No device test |
| Node.js 20 | Intended baseline. Only Node.js 24 was exercised |

## Reproduce from the extracted source root

~~~sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXCiteOrchid.html" msedge
node tests/browser.cjs "/absolute/path/to/LXCiteOrchid.html" chrome
~~~

The build and the first two test suites use only Node.js built-ins. Browser tests require Playwright resolvable by Node and the chosen browser installed. To exercise a separate unpacked adapter, set ORCHID_ADAPTER to the absolute path of its main.cjs before the adapter test. The test launches real child processes. To repeat accessibility checks, point AXE_PATH at a local axe-core script. This enables script injection in the isolated test context for auditing. Omit it to run with the page's normal content security policy.

- Eight core tests cover multiple runs, independent works, actual settings, absent metadata, Unicode, unsafe keys, collision handling, single-run scope, bracket balance, TeX input, RIS line breaks, bad dates, invalid sources and limits.
- Four process tests cover CLI formats, two languages, interactive requests before EOF, protocol negotiation, discovery, batch generation, error handling, an oversized line followed by a valid call, and structured and text results.
- Browser checks exercise the fictional data, a clean project, imported synthetic records, missing inputs, invalid date, duplicate key repair, protected replacement and removal, invalid JSON recovery, copy or manual fallback, real BibTeX, RIS, text and JSON downloads, plus JSON re-import. The tests observed no HTTP(S) requests or page errors. Language checks include invalid or unavailable storage and reloads.
- Both languages were checked for horizontal overflow at desktop widths 960, 1280 and 1440, including effective viewport widths for 125% and 200%. CSS zoom at 125% and 200% was also exercised at 1440. Browser toolbar zoom and OS magnification were not automated.
- axe-core 4.10.3 reported no violations for the English example, Chinese methods and edited BibTeX view in either browser. A text contrast check required review. The parameter text and placeholder colors have calculated contrast ratios of 15.52 and 5.43 against the field. These checks do not certify accessibility. No screen reader study or third-party reference manager import was performed.

This is a local test record. No hosted client, third-party repository or online account is needed. Automatic checks cannot determine whether metadata is true, an author endorses a citation, or a publisher accepts a particular format.
