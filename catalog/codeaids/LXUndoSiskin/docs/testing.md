# Build and verification

## Local build

The source includes the PNG rendered from the original SVG. No build downloads or package install are required. From the extracted source directory with Node.js 20+ and Python 3.10+ run

```sh
node --test
python -B test/build_test.py
python -B tools/build.py LXUndoSiskin.vsix
```

The Python test builds twice, compares bytes, checks ZIP integrity, parses both XML files and compares payloads to source. The builder uses an explicit file list and fixed member timestamps. Use the same Python and zlib versions for byte comparisons.

## Desktop checks

Use a new profile and empty extensions directory. Substitute two separate disposable directories for PROFILE and EXTENSIONS. Use the same pair for both commands. Test only on temporary text.

```sh
code --user-data-dir PROFILE --extensions-dir EXTENSIONS --install-extension LXUndoSiskin.vsix
code --user-data-dir PROFILE --extensions-dir EXTENSIONS --new-window
```

1. Start with a saved CRLF document containing `A`. Run **LXUndoSiskin**. Expect English and one version. Replace A with B, undo in the editor and replace A with C. Both B and C must descend from A. Choosing B only changes the preview. Cancel a restore and check C remains.
2. Restore B, confirm, then undo once. Expect C. Redo returns B. Check the file bytes have not changed with Auto Save off. Continue editing B and check C remains reachable.
3. Select a fixed comparison base and a different target. Check line numbers, added and removed markers and inline highlights. Restore must be disabled. Select Current and use the arrow keys, Home and End. Toggle Simplified Chinese and English with a long diff scrolled down. Selection, baseline and scroll must survive. Reopen after a language choice. History starts empty, the language stays.
4. Open another document over the first and edit it. The tree must stay unchanged and restoration must be unavailable until the first editor is visible. With a clean tracked file and a confirmation open, change the file externally and wait for the host to reload. The old confirmation must expire.
5. Compose Chinese, paste emoji and multiple lines and verify undo against the original. Try a million-character replacement. Expect a limited preview, then restore and save this test copy to compare with the expected text including CRLF. A document over 2,000,000 UTF-16 units must be refused or stop the session.
6. Paste 300 distinct fragments separately after the initial state. Compare the final contents with their concatenation. Check 256 retained nodes and 45 evictions, undo, redo, then close the tracked tab. Its panel should disappear. Reopen the command to verify no old nodes return.

## Evidence and scope

Development checks used Windows 11 build 22631, desktop VS Code 1.151.1, Node.js 24.22.3 and Python 3.12.14. The host checks used synthetic text in isolated editor profiles. Paste and composition were driven through the editor's Chromium events. They do not establish compatibility with every physical keyboard, input method or clipboard manager. Invalid locale, failed storage, stale versions and the hard size limit have automated unit coverage. macOS, Linux and earlier host versions were not tested. No hosted workflow is required.
