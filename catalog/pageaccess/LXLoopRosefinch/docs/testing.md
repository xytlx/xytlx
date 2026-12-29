# Testing LXLoopRosefinch 0.1.0

## Observations on 2026-12-29

Windows 11 23H2, build 22631. Node.js 24.22.3 and Playwright 1.62.1. Desktop browser channels ran headless with isolated data. Both use the actual extension manifest, a temporary browser profile and the browser's toolbar action.

| Desktop environment | Offline file | MV3 popup |
| --- | --- | --- |
| Windows, Chrome 159.0.8154.113 | Passed | Passed |
| Windows, Edge 159.0.4402.78 | Passed | Passed |
| macOS | Not run | Not run |

- Five Node tests check PNG headers, icon dimensions, compressed pixel data, millisecond conversion, interval validation, field selection and atomic import rejection for invalid data, capacity and size limits.
- The standalone test opens a file URL in an offline Chinese-locale context, checks English first use, finds Start loop with Alt + / and checks Enter and Escape. It also checks the ruler labels against the clip duration, keyboard adjustment, a control name in the accessibility tree, a broken file followed by a valid local WebM, reversed marks, two returns, pausing on stop, deletion and undo, actual downloaded JSON bytes and reimport. It checks Chinese preferences on reload, invalid or blocked storage, literal markup as text, long filenames, and horizontal fit at desktop sizes including CSS enlargement. No HTTP(S) requests or uncaught page errors were observed in this run.
- The extension test uses a locally fulfilled page with two actual video elements. It checks player selection, capturing two times, two saved entries, Chinese preference on popup reopening, repeated seeks after closing the popup and stopping from a new popup. The first player stays at zero. It also exercises invalid and valid JSON File inputs, removing the selected player, refreshing, an empty page and reading an exported JSON file back from disk.
- The test footage is an original silent WebM. These results do not establish frame accuracy, broad codec or site support, accessibility conformance, or real-user testing. No personal profile, commercial streaming service or protected media was used.

## Reproduce

From the source root run the following with Node.js 22+ and a recent Playwright package resolvable by Node. Integration tests need installed desktop Chrome and Edge with unpacked-extension debugging support. Only the isolated test browser enables extension debugging. The app itself needs none of these testing tools.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "absolute path to LXLoopRosefinch.html" chrome
node tests/browser.cjs "absolute path to LXLoopRosefinch.html" msedge
node tests/extension.cjs "absolute path to unpacked extension folder" chrome
node tests/extension.cjs "absolute path to unpacked extension folder" msedge
```

Supply the directory containing manifest.json, either the source extension directory or the extracted extension ZIP. Keep sample.webm beside build.cjs for reproducible integration tests.

## Manual checks

1. Double-click the HTML file. Select the first sample segment. Start looping, wait for the repeat counter to change, then stop. Move both flags, enter an invalid time, then correct it. Verify that Start loop becomes available again.
2. Open a different local video. Save two ranges, including a name in Chinese. Export, reload, reopen the same file and import. Check times, names and a jump back to the start. Try an unrelated JSON file and verify that the existing list stays intact.
3. Load the unpacked extension as described in the README. With two seekable players in a page, choose the second, mark a short passage, start looping, close the popup, then reopen it and stop. Check the first player's position. Try the same controls in both languages.
4. Check keyboard focus and time editing, light and dark themes, and long names. Test restricted sites only by observing the unavailable message. Never bypass a restriction.
