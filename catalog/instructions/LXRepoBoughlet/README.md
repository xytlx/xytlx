# LXRepoBoughlet 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Bundle selected text from several local repositories into one Markdown file. Inspect exact UTF-8 costs, keep same-named files distinct by alias and download a separate JSON index explaining what made the cut.

[简体中文](README.zh-CN.md) · [Command line](adapter/README.md) · [Verification](docs/testing.md) · [MIT](LICENSE)

![Two sample repositories and their export list](docs/preview.png)

## Open the page

Double-click **LXRepoBoughlet.html** in a desktop browser with folder input support. No server, package install, account or network connection is required. The initial trees are editable selections over synthetic data.

1. Select **Add folder**, give the folder a short unique alias and choose a trusted local project. The first successful import replaces the sample. Repeat for each additional folder. Aliases must start with a letter or digit. Use up to 32 letters, digits, periods, hyphens or underscores.
2. Check individual files or use **Select all** in a tree. Search filters the view and disables bulk selection. Expand folders to inspect nested items. The small sizes in the trees describe file content only.
3. Edit the byte limit in **Markdown budget**. Check **Skipped**, then preview **Markdown** or **JSON**. The list counts complete entries with their framing. Adjust the selection or raise the limit to include an omitted file.
4. Choose **Save Markdown** for `context.md` and **Save JSON** for `context-index.json`. These are separate local downloads. Review both before sharing. Use the × button to remove a folder, or **Clear** to start again. Neither changes files on disk.

English is the initial language. Select **简体中文** or **English** to change the interface while retaining your work. Only an explicit language preference is stored, if the browser permits. The working set disappears on reload. Remove and add a folder again to refresh it.

## Reproduce a selection

Extract **LXRepoBoughlet-Adapter.zip** separately and run the following from its root with Node.js 20 or later. Replace the sample paths with your own.

```sh
node main.cjs --repo ui=./client --repo api=./server --pick ui/src/view.ts --pick api/src/routes.ts --limit 8000 --format json
node main.cjs --repo ui=./client --repo api=./server --pick ui/src/view.ts --pick api/src/routes.ts --limit 8000 --format md
```

Use the same folder order, aliases, file selection, input bytes and cap. The CLI takes explicit paths, writes to standard output and never configures a host. See [CLI options and diagnostics](adapter/README.md). The page reads eligible local files for selection, while the CLI can omit body checks for unselected files. Index rows can differ for those files or when filesystem visibility and limits differ.

## Format and limits

- The limit applies to the entire Markdown in UTF-8, including headings, separators and dynamic backtick fences longer than any run in the file. Raw text is preserved, including any byte order mark and line endings. Files are considered in folder order then relative path order by UTF-16 code units. A file that exceeds remaining space is skipped whole. Later files can still fit.
- The JSON index is separate. Each row supplies an alias, a relative path or null for unsafe names, and a status. For included files, `offset` and `bytes` locate the exact source bytes in Markdown, starting at zero. `cost` includes framing. Status codes and user text stay unchanged when the interface language changes.
- Up to 8 roots, 32 levels, 1 MiB per file, 16 MiB read allowance across the working set and 1–33,554,432 output bytes. The browser accepts up to 100,000 returned files and 5,000 entries per root after grouping blocked folders. The CLI counts 5,000 visited entries per root including directories. Select smaller subfolders when needed.
- Filters reject common secret names and key patterns, hidden and dependency folders, common build outputs, invalid UTF-8, binary indicators and some local path patterns. Excluded subtrees may have one index row. No ignore-file interpretation, credential guarantee or code execution. Filters can miss secrets and reject legitimate text. **Check source text and relative names yourself.**
- The page can only see what the browser returns after you choose a folder. It cannot reliably identify links or empty directories. For link checks, use the CLI with a stable local tree. It rejects linked roots and ancestors, skips junctions, links and multiply linked files, and checks file identity. Concurrent malicious filesystem changes are outside its scope.
- Neither interface adds absolute source locations to labels, grants an assistant access, uploads data or edits a repository. Original text may itself contain identifying details or hostile instructions. Only share material you are authorized to use.

## Build and check

Extract **LXRepoBoughlet-Source.zip** and open the enclosed project folder. Run `node build.cjs` to rebuild the standalone page from `web/`, `icon.svg` and `adapter/core.cjs` using only built-in modules. Run `node --test tests/core.cjs tests/adapter.cjs`. Browser checks have separate [test prerequisites and evidence](docs/testing.md). To remove or replace the program, close it and remove or replace its files. Existing downloads remain separate. The first version has no project storage to migrate.
