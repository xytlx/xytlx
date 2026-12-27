# Testing LXChannelOriel 0.1.0

Local desktop verification on Windows 11 (build 22631), Node.js 24.22.3, Playwright 1.62.1. The offline file and unpacked extension ran in headless desktop Chrome 158.0.8127.108 and Edge 159.0.4402.78. Only fictional posts and fresh test contexts were used. No macOS hardware, logged-in websites, public distribution, assistive technology certification or store installation was tested.

## Reproduce

From the extracted source root, with Node.js 20+:

```sh
node build.cjs
node --test tests/core.cjs
```

The build reads local UTF-8 sources and embeds styles, scripts, icon and license. It does not regenerate the extension icons. Compare the root HTML bytes with the standalone file. The core tests need only built-in Node modules.

For the browser checks, make Playwright available to Node, install the corresponding desktop browsers in your test environment and substitute absolute paths. Use recent desktop versions supporting the CDP Extensions domain, including triggerAction. The extension path must be the extracted folder with manifest.json directly inside.

```sh
node tests/browser.cjs "/absolute/path/LXChannelOriel.html" chrome
node tests/browser.cjs "/absolute/path/LXChannelOriel.html" msedge
node tests/extension.cjs "/absolute/path/extension" chrome
node tests/extension.cjs "/absolute/path/extension" msedge
```

Optional environment variables for tests only:

- `AXE_PATH` points to an external copy of axe.min.js. The offline suite runs its default rules against the English first screen. The local check used axe-core 4.10.3.
- `ORIEL_SHOTS` names an existing output directory for en.png, zh.png and action.png. Use a dedicated empty directory. Runs can replace these files.
- `ORIEL_QA` names an existing parent for unique extension test profiles. The default is the OS temporary directory. The test does not delete the profiles or load an everyday browser profile.

## Verified behavior

| Check | Observed result |
| --- | --- |
| Core | Five groups passed, covering tag syntax and case, regional and script variants, empty overrides, mixed groups, reset, quoted tables and JSON round trips. |
| Offline sample | With a Chinese browser locale, the initial UI was English. Choosing English in the language list left 7 of 12 posts visible. Hiding both review groups left 3. Opening one extra post exported 4 JSON rows. |
| Import and recovery | Invalid input preserved the existing feed. Article nesting, inline text, line breaks, simple paragraphs, CSV file selection, replacement cancellation, oversize rejection, empty results and reset were exercised. Embedded script text was excluded and no remote image request was observed. |
| Interface | Both language directions, explicit preference reload, invalid values, unavailable local storage, keyboard activation, accessible switch names and the illustrated installation dialog were exercised. The optional first-screen axe run returned no violations. |
| Layout | Both interface languages at desktop widths 960, 1280 and 1440 CSS pixels with 100%, 125% and 200% CSS zoom. The extension separately used real tab zoom at 125% and 200%, then returned to 100%. |
| MV3 | Installed the unpacked package with CDP. The browser action on one intercepted HTTPS page left the second tab intact. The English filter showed 5 of 8 posts. Individual expansion, exact tags, dynamic additions, nested changes, keyboard focus, moving and minimizing the panel, language persistence, empty feeds and late posts were exercised. |
| Restoration | Stop restored the original main element contents. A protected browser page produced an exclamation badge and recovery title. Invocation on an ordinary test page then worked again. |

The extension tests serve the fixture through request interception and then switch the context offline. They trigger the installed browser action rather than evaluating a copy of the filtering code. Results on other page structures depend on their actual language declarations and markup.
