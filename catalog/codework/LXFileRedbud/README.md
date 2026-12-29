# LXFileRedbud

[简体中文](README.zh-CN.md) · [Project directory](https://github.com/xytlx/xytlx/tree/main/catalog/codework/LXFileRedbud)

Keep individual text files from different folders in a VS Code sidebar. A workset stores references, editor groups and selections. It never moves files or adds workspace folders.

## Get started

1. In desktop VS Code 1.90 or newer, run **Extensions: Install from VSIX…** and select **LXFileRedbud.vsix**. Use a trusted local workspace. Reload if prompted.
2. Select the overlapping documents on the Activity Bar or run **LXFileRedbud** in the Command Palette. Choose **Add files…**. Repeat for files outside the project. You can also add the active file or all visible editors from **Manage workset…**.
3. Click a file to open it. Use the **…** beside it or focus its row and press **Alt+Enter** for grouping, reordering, redirecting or removing a reference. Use the workset name to create or switch sets.
4. Before closing, choose **Manage workset… → Save visible positions**. Reopen the same workspace and choose **Reopen all**. Files stay closed until you request them.

Selections made in the editor are tracked automatically. Save explicitly after scrolling, rearranging panes or making selections through other extensions. A snapshot records visible panes for each file. VS Code controls the exact layout and may place a missing group beside an existing one. Lines outside a shortened file are clamped. Unsaved text, fold state and tab order are outside the snapshot.

**Switch to 简体中文** changes the extension language. The default is English. Host dialogs, extension metadata and system commands follow the host. With storage unavailable, keep the window open and export your workset.

## Repair or transfer

- **Check paths** identifies unavailable files. Select **Locate replacement…** after a rename. **Replace a folder path…** previews the affected targets and preserves relative suffixes. Check every path before approving. **Undo last workset change** restores one previous in-memory list.
- **Export relative manifest…** writes a new JSON file only. Use a fresh name even if a system dialog offers to replace a file. A workspace file uses its closest root. External files use their parent folders. The manifest contains names, relative paths, groups and positions. Check it before sharing. It contains no file contents.
- **Import workset…** asks you to map each folder hint. Inspect the resolved targets, choose **Continue to confirmation** and approve only known files. Escape cancels. Import creates a separate set, without opening its files. Choose **Check paths** to verify the mapping.

## Limits

Use trusted local disks and ordinary text files. No remote, web or untrusted workspace support. Do not use mapped network drives, virtual drives or directories others can swap while files are opening. Links, nonportable path components and parent traversal are rejected. Local state is scoped to the workspace and VS Code profile. It includes absolute paths and is not encrypted by the extension. Limit each of 40 worksets to 500 files, each pane to 500 selections and each manifest to 1 MiB. Review large sets before reopening.

The extension makes no network requests. To uninstall, export any worksets you need, remove the extension and reload. [Build and tests](docs/testing.md) · [Rights](RIGHTS.md) · [MIT](LICENSE)
