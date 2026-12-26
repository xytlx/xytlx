# Building and testing 0.1.0

## Rebuild

Use a desktop development machine with Node.js 24 or a compatible version. From the extracted project root run the following commands.

```text
node build.cjs
node --test tests/core.cjs
```

The builder reads the local sources, embeds the license, icon, CSS, translations and scripts, and computes the inline script hash. It overwrites LXBookmarkWeft.html in this directory. It uses only Node built-ins. To verify reproducibility, compare the rebuilt file byte for byte with the untouched standalone release copy.

## Exercise the real file

The browser suite additionally needs Playwright on the Node module search path and the installed branded desktop browsers. These are test prerequisites only. In PowerShell, run from the extracted source root. To exercise a separate distribution file, set `$page` to its absolute path instead.

```powershell
$page = (Resolve-Path ./LXBookmarkWeft.html).Path
node tests/browser.cjs "$page" msedge
node tests/browser.cjs "$page" chrome
```

The test opens an isolated offline context with a Chinese browser locale. It uses generated file inputs and a temporary download directory. It does not read your browser profile. Set the optional environment variable `WEFT_SHOTS` to an empty output directory to capture the three sample screens. Without this variable no screenshots are saved.

## Verification scope

| Operating system | Desktop browser | Viewports in CSS pixels |
| --- | --- | --- |
| Windows 11 x64 | Edge 159.0.4402.78 | 720×500, 960×680, 1280×900, 1440×900 |
| Windows 11 x64 | Chrome 158.0.8127.108 | 720×500, 960×680, 1280×900, 1440×900 |
| macOS | No browser tested | Unverified |

Development checks used Node.js 24.22.3 and Playwright 1.62.1. The 720×500 layout models the CSS viewport of a 1440×1000 desktop at 200% zoom. It tests reflow and scroll access, without operating the browser's native zoom controls. The automated tests are not a screen reader evaluation or a full accessibility certification.

- Check English first launch, both language buttons, page reopen, invalid preference fallback, unavailable storage and editing across a switch.
- Check overflow, keyboard focus, search shortcuts, the help dialog, folder and tag access, selecting the last result, moving to the editor below the list, undoing an edit and returning to the result at the smaller viewport.
- Import two generated exports of 500 records each. They share 500 exact titles at different addresses. One omits tags. Verify the warning, distinct records and 250 matches for the combined folder, tag and word filters.
- Edit, download while filtered, open the script-free index and compare all 1,000 rows to the expected fields. Reload the index in a fresh tab and test a mixed valid and invalid batch. A failed batch must preserve the previous rows.
- Check malformed text, unsupported input, long values, executable-looking strings and embedded resources. Fail on unexpected requests, page errors or console errors. Edge's internal downloads hub, file icon and resource URLs are excluded. The app and test-created local report URLs are explicitly allowed alongside inert data and local blob URLs.
- Try the sample and verify that it exports independently, that a new tag leaves unrelated tag colors stable, and that starting over requires confirmation.

The tests model common Netscape-style export syntax with synthetic data. They do not guarantee fidelity for every browser version or any missing source fields. Review counts after importing a new format.
