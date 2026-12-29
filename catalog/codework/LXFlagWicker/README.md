# LXFlagWicker 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Combine shared EditorConfig rules with project exceptions and see exactly which source line wins for each file path. Export one configuration or use the same engine in a script.

[简体中文](README.zh-CN.md) · [CLI](adapter/README.md) · [Test evidence](docs/testing.md) · [Rights](RIGHTS.md)

![Offline sample with a traced indentation override](docs/preview.png)

## Open the workspace

Double-click **LXFlagWicker.html** in a current desktop Chrome or Edge. The file works offline without installation, a server or Node. English opens first. English and 简体中文 switch immediately without changing your work. Only an explicit language choice is saved in browser storage when available. Export before closing or refreshing.

1. Try the sample. Enter `src/legacy/parser.ts` and press Enter. Select `indent_size` to trace 4 → 2 → 8. Select any source line to edit it. The comparison table also shows indentation, tab width, line endings, final newline and matched section counts.
2. Choose **Import files** for local UTF-8 files named `.editorconfig` or ending in `.editorconfig`. **New fragment** lets you paste text. Either replaces untouched sample fragments. Further additions append. If you edited the sample, clear the workspace first to start clean. Select a fragment and use the arrows to change its priority. A later matching assignment wins.
3. Review **Merged**. Choose **Export .editorconfig**. Use **Save as…** when offered or download `rules.editorconfig` and rename it to **.editorconfig** in the intended directory. Check for a hidden .txt suffix. Back up any file you intend to replace. Reopen the export as a single fragment to check it.

The page reads only files you select. It uses the clipboard only on Copy, creates downloads on request and writes a chosen file only after an explicit Save as action. No tracking, editor access, parent folder scanning, package loading or network calls. The sample paths are strings. They never open files.

## Interpretation and limits

- Fragments share one output directory. Rules stay in order, including later `unset` assignments that remove earlier effects. The last explicit preamble `root` wins. A missing root allows parent search in an editor. `root = unset` is emitted as false. Parent rules are outside this preview. Conflicts count keys assigned different values for the inspected path. Source references use the current fragment index and original line in its editable text.
- Use relative paths with / and no empty, . or .. segments. Matching is case-sensitive. A slash in a pattern anchors it at the output directory. Patterns without slashes match a file name at any depth. Supported syntax includes *, **, **/, ?, literal character sets [ab] and [!ab], nested comma alternatives, ascending integer ranges and backslash escapes. A hyphen in a set is literal. Integer ranges expand to canonical decimal strings.
- Use LF or CRLF and full-line # or ; comments. Inline punctuation remains part of a value. Unknown section properties are retained verbatim and flagged as custom. Editors may ignore them. Unsupported directives, non-root preamble keys, invalid supported values and malformed patterns block export with diagnostics. No includes, remote packages or editor-specific settings. Output uses UTF-8 without BOM, LF and normalized fragment boundaries. Comments and assignments are retained, except that root declarations collapse into one preamble. Source identities stay out of the exported file.
- Widths are positive safe integers. A numeric indent size supplies the default tab width. A tab-sized indent uses tab width if known. A dash in the table indicates no resolved value. The preview does not guess editor preferences or validate spelling language codes against a registry. This is an independent subset of the [EditorConfig specification](https://spec.editorconfig.org/).
- Up to 64 fragments, 512 KiB and 12,000 lines in total, 12 comparison paths, 1,024 UTF-16 units per key, path or pattern, 4,096 per value and 256 alternatives per pattern. Complexity budgets can reject expensive patterns or queries.

## Command line and source

Extract **LXFlagWicker-Adapter.zip** and run `node main.cjs --help` with Node 20+. In the source tree use `node adapter/main.cjs --help`. No dependency installation is needed.

Rebuild the standalone HTML with `node build.cjs`. Run `node --test tests/core.cjs tests/adapter.cjs`. For optional desktop browser tests see [testing](docs/testing.md). The first release has no migration step. Keep the original fragments and restore your backup to roll back a project change.

MIT © 2026 xytlx.
