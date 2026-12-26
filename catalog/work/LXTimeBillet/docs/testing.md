# Building and testing 0.1.0

The HTML file works by itself. Only developers running the checks need Node.js, Playwright and browser installations. Use a test environment with the `playwright` module available to Node (for example through `NODE_PATH`). Installations of Microsoft Edge and Google Chrome must provide the `msedge` and `chrome` channels.

## Rebuild

From the repository root, run the following commands.

```sh
node build.cjs
node --test tests/core.cjs
```

The build uses Node's standard library. It combines the HTML shell, styles, time calculations, interface logic, two dictionaries and the SVG icon. Rebuilding in a clean checkout should leave the tracked HTML unchanged.

## Browser checks

Pass an absolute path to the actual HTML file. For example, from the source folder in PowerShell, use the following commands to check the tracked build.

```powershell
$html = (Resolve-Path ./LXTimeBillet.html).Path
node tests/browser.cjs "$html" msedge
node tests/browser.cjs "$html" chrome
```

For release checks, make `axe-core` available to Node or set `AXE_PATH` to an existing local copy of `axe.min.js`. A skipped scan prints a warning and does not count as an accessibility pass. Set `SCREENSHOTS` to an existing output directory to capture the English example, a running log and the Simplified Chinese interface. Existing files with those names will be replaced.

The tests use fresh offline Playwright contexts with a controlled clock, UTC and a Simplified Chinese browser locale. They exercise the local file URL. They do not attach to a personal browser session. The crash test deliberately terminates a single isolated test renderer via the browser debugging protocol.

| Scenario | Evidence checked |
| --- | --- |
| Time accounting | Whole-second totals across midnight, a simulated sleep gap, switching projects, zero duration, clock rollback and corrections |
| Concurrent use | Two explicit starts or pauses queued in two windows, stale edits rejected, project switch closes the prior interval |
| Restart | An unpaused timer survives renderer termination. Reopen and pause once, then verify the total again after reload |
| File operations | Read actual task and interval CSV downloads, inspect numeric differences, dangerous prefixes and quotes, verify JSON round trip and rejection of malformed input |
| Local storage | Failure to access storage, simulated write quota error, corrupt saved JSON, temporary backup and original record preservation |
| Language and input | English first, preference after reopening, invalid preference, switching both ways with a draft and an active timer, keyboard submission and pause controls |
| Layout | Both languages at 1440, 1280, 960 and 720 CSS pixels wide, including the 720 × 500 equivalent of 200% at 1440 × 1000. Check long names and controls for overflow |
| Accessibility | Inspect the accessible task table and run axe-core on English and Simplified Chinese views, including the timer and editing flows |

## Coverage limits

The desktop test environment uses Windows 11 build 22631, Node.js 24.22.3, Playwright 1.62.1, axe-core 4.10.3, Edge 159.0.4402.78 and Chrome 158.0.8127.108. The browser runs are headless. The narrow viewport represents equivalent available space, not an operating-system zoom test. Suspending a physical computer and power loss are not simulated by terminating a renderer. Clock jumps exercise elapsed-time behavior. These checks do not establish screen reader compatibility or full accessibility conformance. No macOS hardware test has been run.
