# Release checks for 0.1.0

Local testing used synthetic data on Windows 11 build 22631, Node.js 24.22.3 and Git for Windows 2.56.0. No macOS run or other platform qualification was performed.

## Core and package

Run `node build.cjs`, `node vsix.cjs` and `node --test tests/core.cjs` from the extracted project root. Use Node.js 20+ and Git on PATH. The eight tests include a five-hunk fixture covering all 31 nonempty subsets with Git apply checks. Selected subsets were applied to disposable working trees with file-content assertions. The example's second hunk was checked and applied independently after omitting the first.

The suite covers skipped insertion/deletion deltas, zero counts, space-containing names, transport CRLF, native Git CRLF payloads, no-final-newline markers and file creation/deletion. It rejects unsafe names, binary and rename input, path conflicts, invalid counts and overlapping ranges. Checking a patch against an arbitrary user base or proving the semantics of selected code is outside the product.

## Offline desktop browser

Use a separately available Playwright module (tested with 1.62.1) and the installed desktop browsers. Replace the example paths with the actual files.

```sh
node tests/browser.cjs "/path/to/LXHunkTrellis.html" msedge
node tests/browser.cjs "/path/to/LXHunkTrellis.html" chrome
```

Windows Edge 159.0.4402.78 and Chrome 158.0.8127.108 passed in fresh offline contexts with a Chinese locale. Covered initial English, language persistence and fallback, blocked storage, sample, paste, file import, malformed data recovery, file and hunk decisions, undo, keyboard, preview and exact downloaded bytes. Desktop widths included 960, 1280 and 1440 CSS pixels, reduced viewports equivalent to 125% and 200% zoom, and CSS zoom checks. These are layout checks, not an OS display scaling test.

Set AXE_PATH to a local axe.min.js to include the accessibility checks. With axe-core 4.10.3 the automated checks on initial, help, Chinese selection and preview states reported no violations. Keyboard and accessible-name checks supplement those results. No complete accessibility certification or screen reader test is claimed.

## Desktop editor

Extract the built VSIX as ZIP into an empty temporary directory. Use a trusted unpacked copy and the same Playwright module. Pass the inner extension folder and the desktop editor executable.

```sh
node tests/editor.cjs "/path/to/extracted/extension" "/path/to/editor-executable"
```

VS Code 1.143.1 on Windows passed in a temporary profile, temporary extensions directory and synthetic workspace. The test loads the extracted extension in an Extension Development Host and uses the real API and a loopback debugging connection to drive the webview and editor file dialogs. It checks activation, active document import, selection, preview, cancellation, rejection of a workspace destination, saved output bytes, file picker, language transfer to a second panel and unchanged input. It exits and removes its temporary test directory. The VSIX was separately installed in an isolated CLI profile. No everyday profile is needed. The minimum declared editor version was not separately tested.
