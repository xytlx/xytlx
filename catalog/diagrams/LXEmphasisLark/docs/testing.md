# Testing LXEmphasisLark 0.1.0

Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1 were used for local testing on 2026-12-29.

| Environment | Observed result |
| --- | --- |
| Node core | Five tests passed. Covered repeats, overlap order, word wrapping, newlines, combining marks, emoji, XML escaping, invalid inputs and 64 dense rules on 8,000 code points. |
| Node stdio | Two tests passed against spawned server processes. Covered initialization, discovery, bilingual calls, SVG equivalence, invalid frames, oversize input and recovery. |
| Windows desktop Chrome 159.0.8154.113 | Passed offline browser flow. |
| Windows desktop Edge 159.0.4402.78 | Passed offline browser flow. |
| macOS | No device test performed. |

The browser test starts in a fresh offline context using the browser's Chinese locale. It checks first-run English, both language directions, reload, invalid and inaccessible storage, keyboard search and focus return, phrase and ordinal matching, ranges from a selection, edit, undo and redo, invalid project recovery, transparent output, working downloads and project round-trip. It compares the SVG download to the local renderer, including visible spaces beside highlight edges. It checks desktop window resizing and dark mode. The screenshot shows the built-in first example. Browser automation and visual checks do not establish assistive technology or third-party SVG viewer compatibility.

## Preview accessibility regression

The scrollable preview now owns the single region named “Live preview” or “实时预览”. Its name comes from the visible label below the preview. The browser test checks the region, its localized name, keyboard focus in both directions and Page Down scrolling.

Separate local checks used axe-core 4.10.3 with tags `wcag2a`, `wcag2aa` and `wcag21aa`. Chrome reproduced `aria-prohibited-attr` on the earlier preview. Chrome and Edge reported zero violations on the corrected English and Chinese start screens, empty state, highlight dialog and dark result. Some color contrast checks remained inconclusive. The browser accessibility trees were inspected. Screen readers were not tested.

## Reproduce

Run these commands in the source directory. The first two require only Node.js 22 or newer with full Intl support. Browser testing requires Playwright resolvable by Node and both browser channels already installed. Pass the absolute path of the HTML you want to test. Use an isolated temporary directory for test browser profiles.

```powershell
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
$entry = (Resolve-Path ./LXEmphasisLark.html).Path
node tests/browser.cjs $entry msedge
node tests/browser.cjs $entry chrome
```

For an extracted server, set the process environment variable `LX_TEST_ADAPTER` to its directory before running the adapter test. Building the single file should reproduce the original bytes.

## Manual checks

1. Open the HTML offline. Verify that the spaces surrounding the first highlight are visible. Use Alt + / and type “export”, press Enter, then reopen the search and press Esc to return.
2. Start a new paragraph and enter `Cloud 云层 Cloud`. Add the phrase `Cloud` with occurrence 2. Only the last word should light up. Select the Chinese characters and highlight the selection.
3. Add a range covering positions 7–14. Verify that the later color takes priority. Remove this mark and undo to restore it. Reduce the width and export the SVG, then open it in a separate browser tab.
4. Save the JSON. Try an invalid JSON file and check that your content stays intact. Reopen the saved file, confirm replacement and export again. Change the interface language and verify the paragraph is unchanged.
5. With a paragraph taller than the preview, tab from Background into the preview. Check for a visible outline. Press Page Down to scroll, Tab to reach Zoom out, and Shift + Tab to return. In the browser accessibility tree, check that only the scrollable area carries the preview region name in each language.
