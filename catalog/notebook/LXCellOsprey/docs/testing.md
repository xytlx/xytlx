# Verification guide

## Automated checks

From the source root run `node --test tests/core.test.js` with Node.js 22 or later. The tests cover nearest definitions, reassignment, destructuring, import aliases, function scope, missing and duplicate counts, run-order disagreement, failed producers, forward edges, cycles, local edits, deletion and reordering, branch isolation, external inputs, invalid outputs and a 1,000-cell chain.

Build with `python build.py` using Python 3.10+. Work in an empty VS Code profile and separate extensions directory. Install the built VSIX through the Extensions menu. Open a synthetic notebook in the standard notebook editor. Do not run cells.

## Desktop acceptance procedure

1. Give 1,000 code cells unique IDs and matching first lines such as target_0000 = 0. Open the map. Select 25 targets including both ends, insert a cell at zero-based index 7, select 25, delete index 18, select 25, rotate positions 200–259 by 35 and select 25 more. Include inserted and moved cells. Each click must select the expected source and index in the editor, and that index must be in a visible notebook range. Identical repeated source lines alone are insufficient evidence.
2. With an original, synthetic PNG output, follow a figure to its input and back. Change a source expression. Verify the affected cells, selection and Markdown order. Test a second path with a circular reference. Confirm that affected cyclic nodes are withheld. Compare a saved report with the preview. The source, output and local paths should be absent.
3. Open the HTML in a fresh offline desktop browser. Check empty, invalid and valid input, the error and heading filters, thumbnail zoom, recovery, long lists, language changes and reloading. Test invalid and denied preference storage. Verify that HTML, JavaScript, SVG, broken images and a 5,000 × 4,000 pixel PNG do not cause execution, display of unsafe markup or external requests.
4. Check both language layouts with the same selected cell, code and query. Use the narrow desktop editor group and a full browser window. Check dark appearance, keyboard navigation and visible focus.

## Scope

Windows desktop testing used VS Code 1.151.1, Chrome 159 and Edge 159. The integration check used an installed VSIX, actual webview clicks and a separate test extension to inspect editor state. The host test harness and synthetic notebooks are separate from the distributed source tests. No macOS hardware or live kernel was tested. This is a cell-level navigation check. It does not measure pixel-accurate scroll position, validate numerical results or guarantee static inference for arbitrary Python.
