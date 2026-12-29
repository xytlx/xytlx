# LXStashPoppy 0.1.0

[简体中文](README.zh-CN.md)

Shelve specific modified files in a local Git repository. Keep the staged version and the working version separately, then bring them back from a named stash. A restore keeps the stash.

## Start

Use Windows x64 with .NET Framework 4.8 or later and an up-to-date [Git for Windows](https://gitforwindows.org/) installation. Install Git in its standard location or on a trusted PATH. Compare the download with `SHA256SUMS.txt`, then double-click **LXStashPoppy.exe**. The executable is unsigned. The source ZIP is for building and testing.

1. Choose **Open folder** and select a trusted repository root containing a regular `.git` directory. Try a disposable repository first.
2. Check the **Index** and **Working tree** columns. Select files, enter a name and choose **Preview stash**. The preview lists every affected path, index object changes and working file sizes in bytes. Expand a path to compare the snapshot’s index and working versions. Text previews show up to 4 KiB. Binary previews show up to 64 bytes in hexadecimal. **Confirm stash** saves both versions and resets those paths to HEAD.
3. Select an entry by name and ID. **Preview restore** checks each path. Use **Restore and keep** only after reviewing the list. On conflict, go back, save your local work separately and refresh. There is no forced merge or deletion.

Space toggles a focused checkbox. Ctrl+O opens a folder, F5 refreshes and Esc leaves a preview. English is the default. Switch to 简体中文 in the toolbar. Only this preference is saved in local application data under `LXStashPoppy/language`.

## Scope and safety

- Use an ordinary, trusted, local SHA-1 repository with an existing commit. Stop other writers during preview and confirmation. The app uses a guarded Git subprocess, disables hooks, excludes global and system Git configuration and allows no Git transport. It does not contact remotes. It is not a sandbox for hostile repositories.
- Select existing modified regular files only. Leave new, renamed, deleted and untracked paths out. No submodules, links, merge states, worktrees with a linked Git directory, sparse or shallow repositories, custom filters or configuration includes. Some other nonstandard settings are rejected. Avoid hard links, alternate data streams and files requiring metadata preservation.
- The latest 100 stash log entries are listed. A restore requires a compatible two-parent stash based on the exact current HEAD. Each affected path must still match HEAD in both the index and raw working bytes. The app performs no line-ending conversion. The checkout after shelving contains the raw HEAD bytes, even on a system that normally converts LF to CRLF. Repositories relying on conversion rules may show different status in another client.
- Limits are 100 affected paths, 16 MiB per file or Git output, 64 MiB of combined working content before and after, and 30 seconds per Git command. Keep the repository small. The app reads changed files locally to detect edits, including untracked files. Large excluded files are checked by size and write time. Ignored paths are outside the check.
- Saved bytes are **unencrypted Git objects** and remain in local history. Avoid shelving secrets. Snapshots are subject to Git cleanup and reflog expiration. Keep a separate backup for important work.

## Recovery

On a stale preview or busy index, finish the other operation, refresh and preview again. The app builds an isolated index and writes the stash before changing working files. A failed write may leave an extra usable stash. Check the list before retrying.

The index is published last. On a caught failure the app attempts to reverse completed file replacements. A crash, device error or concurrent edit can interrupt this process. Stop writing and copy the entire repository including `.git` before recovery. Preserve any `.git/lx-…` folder. In that folder, `paths.txt` maps lines starting at zero to the corresponding `old0`, `old1` and other original files, when present. `original.index` is the prior index. Inspect these in a separate copy with an experienced Git user. Never overwrite a newer file or remove a lock belonging to another process.

## Build and uninstall

See [local build and verification](docs/testing.md) and [rights](RIGHTS.md). This is the first release. To uninstall, close the app and remove its executable and optional language preference. Existing Git stashes remain in the repository.
