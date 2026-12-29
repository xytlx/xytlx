# LXUndoSiskin

[简体中文](README.zh-CN.md)

Keep alternate edits in one local text document while you try different approaches in VS Code. History starts only when you ask for it.

1. In desktop VS Code 1.90 or later, run **Extensions: Install from VSIX…** and choose **LXUndoSiskin.vsix**. This is an independent, unsigned local package.
2. Open a local text file or an untitled editor. Right-click in the text and choose **LXUndoSiskin**, or run that name from the Command Palette.
3. Change a line, undo it, then type a different line. Select the earlier edit in the tree. The preview shows the current text changing into the selected version. The From menu also lets you compare any two retained versions.
4. Return From to **Current** to restore. Check the file and changes, choose **Restore**, then **Replace text**. One Undo in the document takes you back. The extension never saves files. Auto Save can write the result to disk.

Use Up and Down to step through versions, Left for the parent, Right for its first child, Home and End for the extremes. The first change selects the previous version. Picking a row holds your selection. Switch between English and 简体中文 in the panel. Only this choice is stored in the local VS Code profile. English is the default.

## Limits

- One document per window. Closing its last tab, the panel or the host clears the in-memory history. **Stop & clear** discards it immediately after confirmation. This is not a backup. The host may maintain its own undo history, local history or backups.
- The limit is 256 versions and 16,777,216 UTF-16 units across their texts. Oldest versions expire first. Above 2,000,000 units in a document, recording stops and clears. Adjacent single-character insertions less than 500 ms apart share a node. Other text-change events can produce individual nodes, including intermediate typing, composition and external updates reported by VS Code. Undo groups can span nodes. The tree cannot read the host's private undo stack.
- Large comparisons use a partial preview. Line changes may be grouped as a replacement. A restore always replaces the entire text. Keep the tracked editor visible. Review new changes if the preview expires. Match the target line ending in VS Code if needed. The extension acts on editor text, not the underlying disk file or encoding.

To remove it, stop recording and uninstall LXUndoSiskin from Extensions. [Build and test](docs/testing.md) · [Rights](RIGHTS.md)
