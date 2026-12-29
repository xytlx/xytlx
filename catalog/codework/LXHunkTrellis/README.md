# LXHunkTrellis

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Review a unified diff one hunk at a time and export a smaller patch without applying any changes. Use the standalone HTML file or a local VS Code desktop extension.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [Rights](RIGHTS.md)

![A synthetic route calculation under review](docs/preview.png)

## Start in a desktop browser

Double-click **LXHunkTrellis.html** in a current Edge or Chrome browser. No server, installation, Git or account is required. Try **Defer** on the first change and **Keep** on the second. **Preview patch** now shows only the second change at line 31, with its target line adjusted from 33. **Export patch** downloads reviewed.patch through the browser. Choose a new destination outside your source tree.

Use **Open patch** for a local file or **Paste diff** for text. The small circular arrow beside the input name reloads the example. Loading a valid replacement asks before discarding decisions. Rejected input leaves the previous review intact.

## Start in VS Code

1. In desktop VS Code 1.85 or later, open Extensions, choose the **…** menu and **Install from VSIX…**. Select **LXHunkTrellis.vsix**. Only install a package whose source you trust.
2. Run **LXHunkTrellis: Review Active Diff** from the Command Palette on a local text or untitled diff buffer, including unsaved edits. Or run **LXHunkTrellis: Open Patch File** to choose a UTF-8 file. The review is a snapshot. Run the command again to include later edits.
3. Keep the changes you want, review the preview and export to a **new .patch file outside all open workspace folders**. Existing destinations are refused. A cancelled or failed save leaves decisions available for retry.

The extension uses stable desktop APIs and a local scripted webview. It reads only the invoked editor text or selected file. It handles no agent requests and never runs Git or input code. It does not apply, stage, approve or send changes. The host regenerates the patch from selected hunk numbers. The page cannot supply an output path. The editor and browser may independently retain file history or downloads.

## Review controls

- Choose a file, inspect the old and new line numbers, and collapse or expand each hunk. The sidebar button shows files at narrow desktop widths. The counters separate the whole input from the kept subset.
- **Keep** includes a hunk. Pending and **Defer** both exclude it. Click the active choice again to clear it. **Keep file** selects every hunk in that file as one undoable action.
- **Undo** or Ctrl/⌘+Z restores the previous choice. Use Tab and Enter for keyboard review and Esc to close a dialog.
- English is the initial language. Switch to 简体中文 at any time without losing the current selection. Only explicit language choices are stored locally by the product, separately in each host. Blocked storage permits session-only changes. A closed or reloaded review loses its decisions.
- To remove the tool, delete the standalone copy or uninstall the extension from Extensions. Exported patches remain yours.

## Input and output limits

- Supply UTF-8 unified text diffs starting with a Git diff header or a pair of old/new headers. Use matching relative paths, optional a/ and b/ prefixes, or /dev/null for a one-hunk file addition or deletion. Spaces and common Git file modes 100644 and 100755 are supported. Plain file operations default to 100644.
- Binary content, renames, copies, mode-only changes, symlinks, combined or email diffs, quoted or unsafe paths, overlapping ranges and duplicate paths are outside the supported format. Empty files without hunks are unsupported. For non-ASCII names, use unquoted UTF-8 paths.
- Limits per review are 2 MiB, 300 files, 1,000 hunks and 30,000 lines of up to 16,384 UTF-16 units each. Use the file picker for mixed line endings. Pasting or using a text editor may normalize them. CRLF headers indicate transport line endings. LF headers preserve CR bytes in payload lines. Standard missing-final-newline markers are retained.
- Export emits canonical Git headers, omits stale blob hashes and recalculates target ranges using kept changes in each file. The review displays original coordinates. No base files are inspected. A syntactically valid subset can still have missing dependencies. Check against a clean copy of the exact base with `git apply --check reviewed.patch` and test the resulting code separately. Prefer normal context diffs. Git may refuse zero-context input under its default rules.

## Rebuild

From extracted source with Node.js 20 or later, run `node build.cjs` to recreate the standalone file, then `node vsix.cjs` to create the VSIX. Both use only built-in modules. Run `node --test tests/core.cjs` with Git on PATH. Browser and editor tests have separate prerequisites in [testing.md](docs/testing.md).

Version 0.1.1 is the initial release. MIT © 2026 xytlx.
