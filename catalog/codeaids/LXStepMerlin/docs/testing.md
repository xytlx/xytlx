# Testing LXStepMerlin 0.1.0

## Local checks

Run `node --test test/*.test.js` with Node.js 22+ in the source directory. The tests cover literal and separator guards, dynamic field moves, duplicate values, incomplete rows, partial ranges, UTF-16 boundaries, composition-like edits and preference fallback when storage is unavailable. A separate set of 10,000 expected strings checks portable rule execution.

Build the VSIX with `python tools/package.py`. Packaging uses Python 3.10+ and an explicit list of files. There are no package installation steps.

## Desktop integration

Install the VSIX in a disposable desktop profile with an empty extension directory. Use synthetic documents and turn off automatic formatting. In a terminal with the VS Code CLI on PATH, use a new empty working directory for these commands.

```sh
code --user-data-dir ./profile --extensions-dir ./extensions --install-extension ./LXStepMerlin-0.1.0.vsix
code --user-data-dir ./profile --extensions-dir ./extensions --new-window
```

1. Verify the English default. Run **LXStepMerlin**, switch to Simplified Chinese, restart the same profile and switch back. During a preview, change languages and check the page, filter and step.
2. Follow the README example. Also try selecting only part of the sample and changing another line while recording. Both must prevent a batch. Try a blank line, a different prefix, an empty field, a repeated field and a different separator.
3. Generate two fixture sets from the source folder with `node test/fixtures.js ./fixtures`. For each line ending open the input, perform the README edits, then select lines 2 through 10,001. Leave the sentinel alone. Compare the edited sample and unmodified selection with the before file.
4. Expect 7,886 changed and 2,114 skipped. Check intermediate steps, filter exceptions and cancel. Compare the whole file with the before file. Repeat the preview and edit the sentinel. The preview must expire. Undo the sentinel edit, preview again and apply. Compare every line with the after file. One Undo must restore the before file, one Redo the after file. Check line endings as well.
5. Record Chinese composition at the end of a line containing an emoji. Verify that only the committed text is appended to each selected line. Test a narrow editor group with keyboard navigation and both light and dark themes.

## Coverage and limits

The installed VSIX was exercised on Windows with VS Code 1.151.1, using an isolated test driver, generated documents and real webview controls. LF and CRLF were checked in separate documents. The host normalizes mixed line endings. Chinese input used Chromium composition events in the running editor. This does not test a particular OS candidate window. Corrupt preference and storage failure checks use test doubles. No macOS, Linux, assistive technology or minimum-version host was tested.
