# Desktop test record

Test date 2026-12-26. The fixtures use invented notebooks only. No cells were executed. No account, kernel or Jupyter service was used.

| System | Application | Observations |
| --- | --- | --- |
| Windows 11 build 22631 | Node.js 24.22.3 | Seven core tests passed, including empty and legacy notebooks, rejected inputs, selection order, ID collisions and output removal. |
| Windows 11 build 22631 | Chrome 158.0.8127.108 | Offline browser suite passed. |
| Windows 11 build 22631 | Edge 159.0.4402.78 | Offline browser suite passed. |
| Windows 11 build 22631 | VS Code 1.143.1 desktop | Notebook API and webview test passed with the built-in .ipynb editor. |
| macOS | Desktop browsers and editor | Not tested. |

## Reproduce

Use the source folder as the working directory. Runtime packages are unnecessary. Build with Node.js 20+ and optionally Python 3.10+. Tests here used Python 3.12.14 and Playwright 1.62.1. Make Playwright available to Node for the desktop tests. Use installed Chrome and Edge. For axe checks, set AXE_PATH to a trusted local copy of axe.min.js. Otherwise the browser tests skip that part.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXDraftCitrine.html chrome
node tests/browser.cjs LXDraftCitrine.html msedge
python package_vsix.py
node tests/editor.cjs "<extracted VSIX>/extension" "<desktop Code executable>"
```

Extract the VSIX as a ZIP into a new folder first. Only test a reviewed local build. The editor test opens a separate window with temporary user data, extensions and a synthetic workspace. It uses the VS Code extension test host, local DevTools automation of the pad, and the editor's file dialog. It waits for the editor, checks the result through Notebook API and closes the temporary instance.

## Coverage and limits

- Browser actions include the sample, a malformed file followed by a valid notebook, literal markup, draft import and editing, reordering, cancellation, checked-only insertion, download inspection, undo, clear and restore. No external page request was observed in the offline contexts.
- Both languages were exercised at desktop widths of 960, 1280 and 1440 with 100%, 125% and 200% equivalent scaling, using the adjusted CSS viewport and device scale factor. Keyboard activation and Escape were checked. English startup under a Chinese locale, language persistence, invalid values and blocked storage were covered. Local axe checks found no violations in the tested opening screen, preview and Chinese editing state. This is not a screen reader certification.
- The editor test opens an empty pad and copies a selection. It exports three cells, rejects a stale preview, inserts two checked cells, checks that the original output remains and the new code cell has no output or execution count, then verifies a single native Undo, unrelated edits and unchanged source bytes. It also exercises clearing, restoring and opening a second notebook with a separate pad and remembered language.
- Other browser engines, remote workspaces, editor versions at the minimum engine level, full notebook schema conformance and interactions with third-party notebook extensions have not been verified.
