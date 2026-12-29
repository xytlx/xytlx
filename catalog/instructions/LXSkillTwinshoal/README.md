# LXSkillTwinshoal 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare two local skill collections, catch edits inside supporting files and prepare a ZIP of the copies you actually choose. Review each transfer before moving anything.

[简体中文](README.zh-CN.md) · [Test results](docs/testing.md) · [Rights](RIGHTS.md)

![A synthetic skill comparison in the offline app](docs/preview.png)

## Start

Double-click **LXSkillTwinshoal.html** in a current desktop Chrome or Edge browser. Keep the HTML on its own if you like. No install, account, server or internet connection is needed. Allow JavaScript, directory selection and downloads. The interface starts in English. Select 简体中文 in the header to switch without losing work.

1. Try **Keep both → Review & export → Download ZIP** with the sample. For your own work choose a verified folder on each side. The first successful selection replaces the entire sample. An empty destination is also available.
2. Select a skill and click a file to see both copies. **Use left** sends a whole skill to the right. **Use right** goes the other way. **Keep both** preserves two separate versions. **Skip**, unselected and identical entries are excluded. Undo reverses the last decision. A successful folder change resets the plan. You can add a shared original folder as a comparison base before making choices.
3. Extract the archive into an empty staging folder. Read **ROUTES.txt** in the ZIP or download it separately. Under **to-left** and **to-right**, each numbered folder holds one skill directory. Copy only that inner directory to the reviewed destination. Back up existing folders first. Set aside replaced versions, including any nested skills, to avoid mixing stale files with new ones. Keep conflicting copies separate until names and manifest identities have been reviewed. Restore permissions manually when needed.

## What the comparison means

- Each exact SKILL.md starts a skill. The nearest enclosing manifest owns each file, so nested skills are reviewed separately. Unrelated files are excluded. Simple header fields supply the name and version, including ordinary indented metadata versions. Folder names stand in for missing names. Complex YAML may need manual interpretation.
- Names are grouped with Unicode normalization and case folding. Duplicate identities are separated for individual export. A shared destination name or case mismatch needs review. Ambiguous paths on the same side are rejected.
- All owned relative file paths and bytes are compared, including scripts as inert data. A version difference says nothing about edit order. A unique matching base lets the app flag two different copies that both diverged from it. Without that evidence, parallel edits are only a possibility.
- Text previews align by line number and are capped at 300 lines or 16,000 characters. Binary previews show 256 bytes. Manifests support UTF-8 and BOM-marked UTF-16. The ZIP stores original bytes uncompressed, without timestamps from the originals, file permissions or empty directories. There is no background sync, automatic merge or installation.

## Privacy and limits

Choose only ordinary, trusted, authorized folders verified to contain no links or private data. The browser can say “upload” when handing files to a local page. This app never transmits files, signs in, executes scripts from skills or modifies the source. Reload to clear the session. Only an explicit language choice is saved if local storage works. Downloaded files and route notes contain the selected data and relative names. Protect them accordingly.

The app rejects unsafe paths, detectable links, shortcuts, hidden items, selected archive and executable formats, credential-like names and common secret patterns. Checks can miss sensitive material and can flag harmless files. Browsers can omit entries or hide link metadata. If in doubt, inspect a separate clean copy before selection. The optional source-package command `node check-tree.cjs "folder"` uses Node.js 22.2+ to check names, sizes, symbolic links, directory junctions and multiply linked files without opening their contents. Keep the tree unchanged between inspection and selection. The check cannot establish that the contents are safe.

Per tree, allow up to 400 skills and 2,000 files, 8 MiB per file, 32 MiB total. Use short portable names within 40 path components, 240 UTF-8 bytes per component and 480 path characters including output prefixes. Export to a short staging path.

## Build and test

Run `node build.cjs` in the extracted source root to recreate the standalone HTML using only built-in modules. Run `node --test tests/core.cjs` for the core tests. See [testing](docs/testing.md) for the browser suite and platform coverage. To update, replace the HTML while keeping the previous copy for rollback. Finish or export the current plan before closing.

[MIT](LICENSE) © 2026 xytlx.
