# Desktop validation · 0.1.0

Windows 11 (build 22631), Node.js 24.22.3, Playwright 1.62.1. Tests used fresh, isolated headless desktop browser sessions with original sample data and network requests blocked. The browser channel selects the installed desktop binary.

| System | Browser | Local file | Unpacked Manifest V3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Tested | Tested |
| Windows 11 | Edge 159.0.4402.78 | Tested | Tested |
| macOS | Chrome / Edge | Untested | Untested |

## Reproduce from the source archive

Run from the extracted project directory. The first two commands use Node built-ins. The remaining commands require Playwright available to Node and a recent installed browser with CDP extension testing support. Supply the actual HTML path and the directory containing the extracted extension manifest.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path/to/LXHintCorolla.html" chrome
node tests/browser.cjs "/path/to/LXHintCorolla.html" msedge
node tests/extension.cjs "/path/to/unpacked-extension" chrome
node tests/extension.cjs "/path/to/unpacked-extension" msedge
```

Set `AXE_PATH` to a trusted local copy of axe-core to include accessibility checks. Set `COROLLA_QA` to an existing empty output directory to write screenshots and isolated test profiles. The extension harness uses a fresh profile in that directory or the system temporary folder and leaves it for inspection. Never pass a regular browser profile. Browser tests use a Chinese browser locale and verify the independent English default.

## Checks and limits

- Six built-in tests cover navigation and limits, separate start and mark, reordering and removal, keyboard exclusions, input parsing, language fallback and manifest scope.
- The standalone file is opened by file URL. The suite exercises sample reading, pause and resume, a literal markup string, text import, invalid UTF-8, a preserved draft, language switching and reopening, invalid preferences and denied local storage. The layout matrix checks 960, 1280 and 1440 desktop pixels at 100%, 125% and 200% CSS zoom in both languages. This is a layout stress test, separate from native browser zoom.
- The extension suite loads the unpacked folder using CDP and activates the real toolbar action on an intercepted synthetic discussion. It checks focus movement, return marks, live additions and removals, list selection, ignored fields, composition guards, modifiers, no click or submission, an untouched second tab, closing and restoring focus, a restricted browser page and subsequent recovery. It checks the last post against the panel at 100%, 125% and 200% browser tab zoom.
- axe-core 4.10.3 was used on both reader languages, the file input error and installation dialogs and the extension panel. Automated results and keyboard checks do not establish full accessibility conformance. Native IME input and screen readers were not manually evaluated.
- There was no testing in personal profiles, on signed-in social accounts, or across every possible layout. Site handlers, virtualized content and browser policy can limit behavior. The test page is fictional. No platform integration is implied.
