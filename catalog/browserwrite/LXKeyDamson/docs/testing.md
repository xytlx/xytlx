# Verification notes for 0.1.0

Windows 11 (build 22631), Node.js 24.22.3, Playwright 1.62.1, axe-core 4.10.3. Desktop tests ran headlessly with installed branded browsers and private temporary profiles. The test chat is a local synthetic page served by request interception at a reserved .test address. Nothing is submitted to a service.

| System | Browser | Practice file | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome, Edge | Untested | Untested |

## What was checked

- Ten Node policy tests cover keyboard phases, held repeats, blur, shortcuts, conversion, the 120 ms boundary, standalone keyup, isComposing, keyCode 229 and numpad Enter. The tests assert that protected keyboard events do not cancel browser defaults.
- The local file opened offline with a Chinese browser locale and English UI. Tests switched languages both ways, kept the mode and draft, reopened a page, supplied an invalid preference, simulated storage failure, loaded a fictional example, confirmed and canceled draft changes, exercised keyboard focus, dialog dismissal, the pause switch, real browser line breaks and synthetic conversion. No HTTP requests from the file were observed.
- At 960, 1280 and 1440 desktop pixels, each language was exercised at layout equivalents of 100%, 125% and 200% using adjusted viewport and device scale. In the extension test, the optional zoom check also used the browser's actual tab zoom at 125% and 200% on the local file, then restored 100% in the disposable profile.
- An accessibility tree assertion checked the practice textbox name. Full axe runs reported zero violations on the English practice screen, English installation dialog and Chinese result. This is limited automated coverage. Screen readers and high contrast settings were not tested.
- CDP loaded the unpacked extension and triggered its toolbar action on a tab target. Tests waited for the service worker and panel. They checked the active outline and mode, skipped unsupported targets and a scripted click, kept a second field and tab independent, observed the manual button separately, verified language sync, simulated failure of local extension storage, removed and disabled protection, reloaded the page, and recovered after an access error on a restricted browser page. For the latter, the test only checks extension state, never page content.
- A Playwright keyboard Enter inserted a newline in the selected textarea. The test page's later keyboard listeners saw no protected Enter. Its pre-existing window capture listener did see it. This is a demonstrated limit. Shift+Enter and Ctrl+Enter passed through. Scripted composition events are separate from Playwright keyboard input. Neither verifies physical keyboards, a native Chinese IME candidate window, conversion accuracy or a third-party chat application.

## Repeat from a source folder

Use Node.js 24 and make Playwright available to Node for browser checks. The test browsers must support the CDP Extensions domain with unpacked loading and toolbar actions over a debugging pipe. Use absolute paths for the local HTML and extracted folder.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXKeyDamson.html>" chrome
node tests/browser.cjs "<absolute path to LXKeyDamson.html>" msedge
node tests/extension.cjs "<absolute folder containing manifest.json>" chrome
node tests/extension.cjs "<absolute folder containing manifest.json>" msedge
```

Optional environment variables for tests only:

- `AXE_PATH` points to a trusted local axe.min.js for the practice checks. Otherwise axe is skipped.
- `ZOOM_FILE` points to this build of LXKeyDamson.html to enable the real tab zoom check.
- `QA_DIR` selects an existing parent for new extension test profiles. The default is the OS temporary directory. The test does not delete these profiles.
- `SHOTS` writes practice and action PNGs into an existing evidence folder. Use an empty location to avoid replacing previous captures.

For a manual IME check, use a local scratch editor with no send handler and a disposable phrase. Choose one candidate with Enter, then try normal typing, Shift+Enter, and Escape after conversion. Check whether candidates and newlines behave as expected for that input method.
