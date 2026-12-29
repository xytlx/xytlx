# LXTypeHeron

[简体中文](README.zh-CN.md)

Find TypeScript errors in unopened files after changing a shared signature. Compare a check with a saved baseline, then jump to the affected call in VS Code.

## Start

1. In desktop VS Code 1.92 or later, use **Extensions → … → Install from VSIX…** and choose **LXTypeHeron.vsix**. The source ZIP is for development. Install only a package whose origin and checksum you have verified.
2. Open a trusted local folder containing your project. Run **LXTypeHeron** in the Command Palette. A root tsconfig.json checks immediately. Otherwise choose a config. You can also right-click a tsconfig in Explorer.
3. Select **Set baseline** before editing. Change an existing file, saved or unsaved, then **Check project**. Search by file, TS code or message. Select a row for context, then **Open in editor**. Ctrl+Enter on a focused row opens it directly. Escape cancels a running check.
4. Switch between English (default) and 简体中文 in the header. **Update baseline** replaces the previous comparison. **Clear** removes the selected baseline. Both require confirmation.

## Reading the results

New and existing issues reflect the last check. Resolved means the old match disappeared. Verify the change before treating it as a fix. Changing the config, renaming a file, editing the flagged line or changing a message can break a match. Matching uses project, file, code, message and trimmed source context, independent of line numbers. Identical matches are counted separately. Old locations are historical. Compiler text stays in its original language.

Checks are manual snapshots. Recheck after changes on disk. This extension uses bundled TypeScript 6.0.3 and reads project references from source where possible. A different compiler, built declarations or external dependencies may give different results. The root must contain sources, dependencies and referenced configs. No remote or virtual folders, untitled buffers or workspace compiler plugins. For very large projects choose a narrower config. Each check has a two-minute deadline. Incomplete checks cannot replace the baseline.

## Privacy and maintenance

No project builds, output files, package scripts, telemetry or network requests by this extension. Checking runs in a worker, not a security sandbox. Only open projects you trust. Source excerpts are shown in memory. VS Code stores the selected language locally and per-config baseline metadata in workspace storage (relative paths, coordinates, codes, timestamp and comparison hashes). If storage fails, the extension reports it. Clear a baseline before removing the extension if you want to discard it. To roll back, uninstall through Extensions and reinstall a previously verified package if available.

First release 0.1.0. See [testing and packaging](docs/testing.md), [license](LICENSE) and [third-party terms](RIGHTS.md).
