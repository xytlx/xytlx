# LXRewindQuilt

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Keep the uncommitted files you care about before an agent task. Afterward, compare their exact bytes and recover selected originals in a separate folder, even if a file was deleted.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![Offline sample workspace](docs/preview.png)

## Start offline

Double-click **LXRewindQuilt.html** in a current desktop Chrome or Edge browser. No installation, local server or sign-in is needed. The first ledger is a working synthetic sample. The language buttons switch immediately between English and Simplified Chinese. Only an explicit language choice is saved in local storage, when available. English is the default and fallback.

1. **Before editing**, choose **New checkpoint**, select the project folder and check the files you want to protect. Choose **Save checkpoint**. Confirm the .lxq download has finished outside the project before starting the task.
2. **After editing**, use **Choose workspace** to select the same folder again. If you closed the page, choose **Open checkpoint** first. If every file is gone, confirm **Folder now empty?** only after checking the directory yourself.
3. Filter the ledger and click a path to inspect its byte preview. Select originals in the ledger, then choose **Download ZIP**. Extract to a **new empty directory**. Inspect `originals/` and `manifest.json` before copying anything manually. You can also download the report alone.

An existing path with different bytes is changed, even at the same size. A missing saved file is deleted. A new path is added. Unchecked ordinary paths are excluded and have no saved bytes. Filtered items are omitted entirely. Unchanged originals can also be exported. Renames appear as separate paths. A report cannot attribute edits to an agent or separate concurrent edits.

## Choose a file

| File | Purpose |
| --- | --- |
| LXRewindQuilt.html | Standalone offline interface |
| LXRewindQuilt-Adapter.zip | [Command line](adapter/README.md) for Node.js 20+ with built-ins only |
| LXRewindQuilt-Source.zip | Source, documentation and tests |
| SHA256SUMS.txt | Compare the SHA-256 of each download with its listed value |

Both interfaces open the same .lxq format. The CLI checks paths and writes only fresh output. For example, run these in the extracted adapter directory with an existing `demo` folder.

```sh
node main.cjs capture --workspace demo --file src/main.ts --out before.lxq
node main.cjs compare --workspace demo --pack before.lxq
node main.cjs recover --workspace demo --pack before.lxq --file src/main.ts --out review
```

## Boundaries and privacy

- Grant access only to a trusted, stable project folder and your own checkpoint. The page sees file names under the selected directory. Only checked files and their matching counterparts are read for bytes. All processing is local. There is no background monitor, command execution from project files, Git integration, chat reader or upload.
- **Checkpoints and exports are unencrypted.** The checkpoint contains the folder name, capture time, eligible relative paths, filter count and selected bytes. Its SHA-256 covers metadata and contents for corruption detection. It cannot authenticate the creator. Keep it private and outside the project.
- Name filters skip common credentials, Git and agent metadata, dependencies, archives and builds such as .env, .ssh, .git, .codex, node_modules and dist. They can miss private content or exclude legitimate files. Inspect the selection yourself. The CLI counts skipped subtrees once. The browser counts filtered files supplied by the picker.
- The root comparison uses the folder name only. Check the location yourself. Browsers cannot verify links, hidden files omitted by the picker or the download destination. Use a link-free project. The CLI rejects detected links, special files, nested output, reserved names and conflicting paths. Avoid shared or changing directories. Filesystem checks do not lock the tree.
- Up to 2,000 eligible files, 100,000 enumerated items, 4 MiB per protected file and 16 MiB per side, including comparison reads. Allow 2 MiB for metadata. Paths use at most 32 components and 512 UTF-16 units with at most 255 UTF-8 bytes per component. System path limits may be lower. The tool preserves names and bytes only.
- This is the first release. Keep the matching viewer with your LXQ1 files. To stop using it, close the page or CLI and keep any outputs you need. There is no automatic rollback or installed service.

## Rebuild and test

Use Node.js 20+ in the source directory. Run `node build.cjs` to rebuild LXRewindQuilt.html and `node --test tests/core.cjs tests/adapter.cjs` to check the format and CLI. See [testing](docs/testing.md) for desktop browsers, optional test tools and measured coverage. See [rights](RIGHTS.md) for distribution terms.
