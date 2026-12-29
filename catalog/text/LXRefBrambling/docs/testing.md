# Testing LXRefBrambling 0.1.0

## Local test environment

Windows 11 (10.0.22631), Node.js 24.22.3 and Playwright 1.62.1. The browser runs used isolated, offline contexts with a simplified Chinese browser locale. Desktop Chrome 159.0.8154.113 and Microsoft Edge 159.0.4402.78 were exercised through their installed browser channels. The screenshot is the English example at 1440 × 900. No physical macOS system, Safari, third-party assistant, screen reader or third-party Markdown renderer was tested. The supported Node baseline is 22. The local run used 24.

## Repeat from the source folder

Use Node.js with the two installed desktop browsers and Playwright resolvable by Node. Project builds and the first two suites need only built-in modules. Run the tests in an isolated environment. No test should use personal documents.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXRefBrambling.html" chrome
node tests/browser.cjs "LXRefBrambling.html" msedge
```

You may pass an absolute path to a standalone HTML copy as the first argument. Run `node tests/adapter.cjs "<extracted adapter directory>"` to test the unzipped server through pipes. It does not use the source directory for runtime imports.

## Observations and checks

- **Core**. Eleven cases exercise forward references, changed definition order, all three counters, repeated use, Unicode, exact source offsets, missing and ambiguous targets, malformed markers, protected code and URLs, existing IDs, manual reference links and input limits. A generated manuscript has 1,200 sections and 1,200 table captions. The suite checks that the opening references point to the final pair.
- **Server**. Two process-level tests send JSON-RPC over stdin and read stdout. They cover initialization, notifications, tool discovery, English and Chinese requests, protocol errors, oversize frames, invalid arguments, a subsequent valid call and diagnostic results. The tests check that ordinary calls produce no stderr output.
- **Editor**. The browser suite uses the actual file URL. It checks English startup, switching languages, reloading a saved preference, invalid and unavailable storage, keyboard action search, focus return, insertion, filtering, jumping from both directions, reordering, wrap mode and theme switching. It reads real downloads of marked source, linked Markdown and JSON, including a mixed-newline source with a byte order mark. Malformed UTF-8 must leave the current draft unchanged. Embedded HTML stays text. HTTP requests and page errors must both remain at zero.
- **Layout and stress**. The suite includes 1440 × 900, 1024 × 680 and 800 × 600 desktop windows and a 200% CSS zoom check. CSS zoom is a layout probe, not an OS magnifier test. A 3,300-line fixture is both filled and opened from a file. Automated multiline insertion took about 32 seconds in an isolated Edge run, while importing the same text took under a second in that run. Timing varies. Prefer opening a file for long drafts.

## Contrast regression

The browser suite checks the line numbers and the index search placeholder in both interface languages and themes. It uses the computed sRGB colors and compares the unrounded ratio against 4.5:1. The original light pair measured 4.31:1. The current light pair measures 5.63:1 and the dark pair 8.09:1.

Separate local axe 4.10.3 checks of the example page confirmed the line numbers passed in both themes. The layered editor and certain pseudo-elements require manual inspection. These checks cover the reported contrast issue and do not certify the entire interface.

## Manual acceptance

1. Double-click the HTML while disconnected. Open **Output**. The example's first figure should link to `#fig-map`. Reorder the two image lines and check the same destination now has label **Figure 2**.
2. Duplicate a marked image line. **Issues** should point to both definitions and their ambiguous references. Select an issue and check the matching source range. Remove the duplicate and confirm recovery.
3. Export all three files. Inspect the reading copy as text. Check the index positions against the source. Reopen the marked copy to continue editing. A renderer must retain HTML anchors to make the links navigable.
4. Try the same text with the [stdio server](../adapter/README.md). Use the same label language and compare the resulting Markdown. Do not pass passwords or private material to an assistant client.
