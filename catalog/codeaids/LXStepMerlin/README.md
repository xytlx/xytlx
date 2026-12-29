# LXStepMerlin

[简体中文](README.zh-CN.md)

Record a change on one line in VS Code. Inspect the effect on selected lines, skip incompatible rows and apply the rest in one undoable edit.

## Install

Use **Extensions → … → Install from VSIX…** in desktop VS Code 1.95 or newer and select **LXStepMerlin-0.1.0.vsix**. Check the origin and SHA-256 before installing. The source ZIP is for developers.

## Try it

Use a new plain text document. Copy these lines and select the first line in full.

```text
LOG:oak|ash|elm
LOG:maple|fir|pine
LOG:birch|cedar
```

1. Run **LXStepMerlin: Record selected line** from the Command Palette. Delete `LOG:` and replace each pipe separately with a literal tab. If Tab inserts spaces, use a pasted tab. Cut `ash` together with its following tab and paste it at the beginning. Stop recording in the status bar.
2. Select the other two complete lines. Click **Preview selected lines** in the status bar. Select a numbered step to inspect its cumulative result. The second line should read `fir`, `maple`, `pine` separated by tabs. The short line stays unchanged.
3. Return to the final result and choose **Apply changes**. Filters only change what is shown. All changed lines in the preview are applied. A single editor Undo restores the pre-apply document. Redo reapplies the batch. Cancel leaves the batch untouched. Your manual edits to the sample are separate.

Run **LXStepMerlin** to open the panel and choose English or 简体中文. English is the default. The extension only saves the language preference locally. **Clear steps** releases the current rules.

## Boundaries

One contiguous range of complete lines in the recorded file or untitled document. Leading spaces and tabs are indentation. The separators are pipe, comma, semicolon and tab. Fields must be non-empty. Quoted delimiters are not parsed. Moves use adjacent cut and paste edits with a separator. Literal edits require matching text at a field boundary or a unique match within the field. A missing match skips the whole line. Inspect every rule before applying.

The extension processes editor changes in memory. It does not read the clipboard, record keys, replay commands, save documents or contact a server. Other editor features can affect the document during recording. Avoid automatic formatting, undo, multiple cursors and multi-line operations while recording. Preview again after any change. The editor's own undo history, backups and auto-save settings still apply.

Limits are 64 steps, 50,000 rows, 16,384 UTF-16 units per line and 8,388,608 units in the selection or combined result text. Use smaller batches for large files.

## Development

Use Node.js 22+ for `node --test test/*.test.js` and Python 3.10+ for `python tools/package.py`. See [testing](docs/testing.md) and [rights](RIGHTS.md). Remove the extension from Extensions to uninstall. Use editor Undo for document changes before closing.
