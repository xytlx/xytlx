# Local verification · 0.1.0

## Scope and results

Desktop checks on 2026-12-29 used Windows 11 23H2 (build 22631), Node.js 24.22.3 and Playwright 1.62.1. These are test tools. They are unnecessary to run the product.

| Operating system | Browser | Standalone reader | Unpacked extension |
| --- | --- | --- | --- |
| Windows 11 | Chrome 159.0.8154.113 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome / Edge | Not tested | Not tested |

The five Node tests cover numeric validation, message preservation, input limits, block parsing and permission scope. The reader ran from a local file with the browser context offline. The tests check the working sample, a separate bilingual transcript, inert markup, overflowing code, parsed tables, file error recovery, JSON import, draft recovery, both drag handles, limits and measured width, settings round trip, and invalid settings. The action finder was checked for keyboard focus and return. Browser requests to HTTP(S) were intercepted and treated as failures.

The checks used a Chinese browser locale with fresh state. They cover English first launch, explicit switching, preservation of user text, reopening, invalid preferences and blocked storage. Desktop layout checks include a narrow window at 125% CSS zoom and control bounds at 200% CSS zoom. Local axe-core scans of the light English sample and dark Chinese sample reported no violations for the selected WCAG 2 A/AA and 2.1 AA tags. These checks do not constitute an accessibility certification. Native screen readers and physical macOS devices were not tested.

The browser loaded the real Manifest V3 package in a temporary profile and triggered the action via Chromium's extension debugging interface. The fixture is an original static conversation intercepted at two reserved test origins. The checks cover selecting a reply and its parent, changing width and spacing, handle placement and drag, code and table line height, overflow, restoring original markup, preserving an unrelated site style change, language, saved data fields, origin isolation, manual reapplication and deletion. An additional fault test exercised the same panel outside extension storage with keyboard selection. No customer accounts or production conversation pages were used. Sites can impose additional layout constraints.

## Repeat the checks

Use a current Node.js installation and run from the source root. The browser tests require Playwright resolvable by Node and the installed desktop Chrome and Edge channels with support for the Extensions debugging domain. The tests use temporary browser profiles. Choose a disposable temporary directory in your test environment. For optional local axe checks set the AXE_PATH environment variable to a trusted axe.min.js file.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXMeasureFern.html chrome
node tests/browser.cjs LXMeasureFern.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

For package testing, supply the absolute path of the delivered HTML and the directory containing the unpacked manifest in place of the local filenames. Quote paths with spaces. Compare the rebuilt HTML byte for byte with the delivered copy.

## Manual checks

- Double-click the HTML. Adjust one edge, lower the pixel cap and check which limit is reported. Try an empty input, then paste two labeled messages and export settings. Open the downloaded JSON and verify that it contains only three numbers.
- Load the extracted extension on a permitted page. Click a reply, move to the parent if needed, and save a layout. Reload, pick the column again and choose **Apply saved**. Confirm that **Restore & close** returns the original layout.
- Switch to Simplified Chinese during a task and back to English. Check the current text and layout. Reopen after choosing a language. With storage denied, check that in-session controls remain usable.
