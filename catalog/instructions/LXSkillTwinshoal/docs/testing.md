# Verification for 0.1.0

Local desktop checks on 2026-12-26 used Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1. Inputs were purpose-built synthetic directories. Browser contexts were fresh, offline and configured with a Chinese locale. The HTML opened through a local file URL.

| Operating system | Desktop browser | Result |
| --- | --- | --- |
| Windows 11 | Microsoft Edge 159.0.4402.78 | Passed |
| Windows 11 | Google Chrome 158.0.8127.108 | Passed |
| macOS | Chrome, Edge and Safari | Not tested |

## Repeat from an extracted source folder

Node.js 22.2 or later is required for the test suite. No dependency installation is needed to rebuild the app or run the core suite. Browser checks require a resolvable Playwright module and the named desktop browser. Set AXE_PATH to an existing local axe.min.js to include optional accessibility scans. SCREEN_DIR optionally saves three screenshots and the synthetic transfer ZIP.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXSkillTwinshoal.html" msedge
node tests/browser.cjs "/absolute/path/to/LXSkillTwinshoal.html" chrome
```

## Observations

- All 11 core tests passed. Cases include nested ownership and root selection, equal-length supporting edits, version and encoding changes, comparison to a shared base, duplicate identities and folder collisions, private or unsafe paths, size limits, skip, replacement impact and both directions. ZIP records and CRCs were read independently and the bytes compared after relocation. The separate filesystem preflight rejected a real temporary directory junction and a hard link.
- Both browsers passed first launch in English, switching, preference reload, invalid storage value, blocked storage, keyboard focus and activation, dialog escape, filters, no matches, undo, sample decisions and route notes, empty destination, cancellation, missing manifest and sensitive filename recovery. Choosing the first real test tree removed sample data. A failed import left the plan intact.
- The test selected separate folders using the directory input, compared a changed attachment against a common original, exported the right copy, extracted it into a new tree and imported it again. It matched the selected side. The original left file was unchanged. A synthetic script stayed inert. Neither page errors nor HTTP requests were observed. The two downloaded archives also passed independent ZIP CRC and file-list checks.
- English and Simplified Chinese layouts allowed decisions and review at desktop widths of 960, 1280 and 1440 pixels with 100%, 125% and 200% CSS zoom and a long skill name. No page-level horizontal overflow was detected. These are automated layout checks, not operating system display-scale tests.
- axe-core 4.10.3 reported zero violations on each browser in 11 states covering the sample, file preview, decision, filter, routes, download hover, both language switches, Chinese view, folder chooser instructions and an import error. These results do not establish WCAG conformance. No human usability study, assistive technology evaluation or macOS hardware test was performed.

## Button contrast regression

The prior build changed button text immediately but faded the background for 120 ms. Taking a screenshot with animations disabled could hide the failing frame. The updated UI changes text and background together and retains border feedback. Run the browser tests with AXE_PATH set and SCREEN_DIR unset first, then optionally set SCREEN_DIR for screenshots. No axe rules are excluded. Optional screenshots follow the corresponding audits and keep animations enabled.

The browser suite checks the computed transitions of visible buttons in each state, including the deselected language. This catches an unsafe fade even when the audit runs between transitions. Both browsers passed with and without screenshot capture. In a separate check, sampling the immediate state and 12 subsequent frames on each language switch gave a minimum contrast of 12.46 to 1 across the two language buttons. The sampled decision, filter and export controls stayed above 6 to 1.

Browser file pickers can omit files and cannot attest all filesystem attributes. The metadata preflight is a separate check. No test involved real skill libraries or external services.
