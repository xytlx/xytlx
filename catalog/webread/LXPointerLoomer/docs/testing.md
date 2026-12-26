# Testing 0.1.0

On 2026-12-26, the application was exercised in isolated, offline desktop sessions on Windows 11 (build 22631). All reading material and form values were synthetic. Node.js 24.22.3 and Playwright 1.62.1 were used. No extension was installed in a daily profile.

| System | Browser | Studio | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Not tested | Not tested |

- Core tests covered threshold boundaries, slow turns, diagonal ambiguity, path length, invalid or duplicate assignments, prefix matching, bounds and 32-step history.
- The standalone HTML ran from a file URL with networking disabled. Real pointer drags, Escape, keyboard activation, sample restoration, literal pasted text, file export and re-import, malformed JSON, invalid locale and blocked storage were exercised. English opened first in a Chinese browser locale. Switching and reloading retained the explicit choice.
- Each desktop browser checked both languages at widths 960, 1280 and 1440 with 100%, 125% and 200% CSS zoom. These are page layout checks. They do not measure OS display scaling. The two studio states were scanned with axe-core with no reported violations. This scan does not establish full accessibility conformance.
- The extension test loaded the unpacked directory into a fresh browser context via CDP and triggered its toolbar action. A local route fulfilled every synthetic test page. The test opened the popup, enabled the document, drew a two-segment path, returned using a native Enter key event, changed a binding and threshold, switched languages and checked a second tab and a restricted target. It checked unmodified selection, context-menu event delivery, editable content, input, cancellation, both ways of disabling and reload. The page body was compared before and after the session.
- Browser tests used mouse input. Physical pens, assistive technology, managed browsers, store installation and third-party sites have not been tested. The default operating-system context menu itself was not visually inspected.

## Repeat

From the extracted source folder use Node.js 20 or later. The build needs only Node built-ins. For browser tests make Playwright available to Node, with local desktop Chrome and Edge supporting CDP Extensions.loadUnpacked and Extensions.triggerAction. Use only the reviewed local extension. Supply absolute paths to the delivered HTML and the unzipped folder containing manifest.json.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute-html-path>" chrome
node tests/browser.cjs "<absolute-html-path>" msedge
node tests/extension.cjs "<absolute-extension-folder>" chrome
node tests/extension.cjs "<absolute-extension-folder>" msedge
```

Set AXE_PATH to a trusted local axe.min.js for the optional studio scan. Set LOOM_SHOTS to an existing, writable test directory to save screenshots. Leave it unset for normal tests. Screenshots show only the built-in study and the synthetic test document. Tests use a fresh profile and do not require an account.

For a manual check, enable a long, ordinary test document. Draw right then down while holding Alt and release the mouse. Draw left to return. Start another stroke and press Escape. Check normal drag selection, right-click, Tab navigation and the page badge’s close button. After closing, another modified drag should draw no line.
