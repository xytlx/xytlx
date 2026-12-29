# Testing 0.1.0

## Reproduce

From a source folder, use Node.js 22 or later.

~~~sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXInvokeDaphne.html>" chrome
node tests/browser.cjs "<absolute path to LXInvokeDaphne.html>" msedge
~~~

The browser tests require Playwright resolvable by Node and the named desktop browser already installed. They launch isolated headless profiles in offline mode. No browser or test package is needed to run the stdio adapter. To repeat adapter tests with a separate extraction, set LX_DAPHNE_MAIN to the absolute path of its main.cjs.

## Observed locally

Windows 11 (10.0.22631), Node.js 24.22.3. Twelve core tests and three subprocess tests passed. They exercise three-valued host settings, malformed and duplicate metadata, nested lookalikes, line numbering, names, byte limits, JSON validation, initialization, discovery, calls in both languages, error recovery and changes to real inputs.

| Windows desktop browser | Version | Observed |
| --- | --- | --- |
| Google Chrome | 159.0.8154.113 | Passed offline import, edit, host changes, filtering, exports, language and keyboard checks |
| Microsoft Edge | 159.0.4402.78 | Passed the same checks |

The tests start with a Chinese browser locale and verify English first use, explicit persistence, unavailable storage, invalid preferences and language switching while editing. They check warning names for singular and plural counts, Enter activation, action search, escape focus, invalid UTF-8 recovery, same-name documents, editable host JSON and host file import. They also check horizontal page overflow at 1440, 1024 and 720 CSS pixels on desktop. The narrow viewport approximates reduced space under zoom.

Separate axe-core 4.10.3 checks with WCAG 2 A, AA and 2.1 AA tags found no reported violations on the English and Chinese first views, dark view, host editor, finder and paste dialog in both browsers. Some dialog contrast checks required visual inspection. Browser accessibility trees included the localized warning names. This is limited automated coverage. No actual screen reader, macOS hardware, Safari, production client integration or live skill invocation was tested.

## Manual check

Open the local page offline. Select the first row across all three example hosts and compare manual-only, conflict and unknown. In Host settings, change the second host to honor the model restriction. Apply and confirm the first skill no longer conflicts there. Paste a header with a quoted boolean and check that the issue points to its line. Edit the copy, correct the value, switch languages and export both files. Check the results include all host rows and omit document bodies. Reopen to check language preference and the fresh sample set.
