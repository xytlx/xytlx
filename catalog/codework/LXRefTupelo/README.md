# LXRefTupelo

[简体中文](README.zh-CN.md) · 0.1.0 · Windows x64

Compare two local Git histories. Follow parent lines, find commits with matching patches under different IDs, and save a checklist for review.

## Open a repository

1. Run **LXRefTupelo.exe** on Windows 10 or 11 x64 with .NET Framework 4.8 or later and a trusted, current Git for Windows (at least 2.45). The executable is unsigned. Check its SHA-256 against the supplied SHA256SUMS.txt. The Source ZIP is for building and testing.
2. Select **Open repository** or drop the repository folder into the window. If Git is missing, install Git separately or select a trusted local git.exe. An absolute local folder can also be passed as the only argument.
3. Choose a local branch or tag in each selector. The current branch and another local ref are selected when available. Press **F5** to take a fresh snapshot.
4. Select a commit to inspect its ID, parents and changed files. Use **Matched commits** to cycle through candidates and **View counterpart** to follow an identified match.
5. **Export checklist** writes both sides and the best common ancestors to a new UTF-8 text file outside the repository. The report includes ref names, subjects, dates and commit IDs. Check it before sharing. Search does not filter the export.

## Read the graph

Each column follows its own topological order. Horizontal alignment carries no matching information. A side contains commits reachable only from that tip, including commits with a matching patch on the opposite side. Lines run down to parents within the displayed range. Squares mark merges. The common-base button cycles through all best common ancestors. Older shared history is omitted.

Git cherry marks are computed for non-merge commits. A match can ignore whitespace. **A matching patch does not guarantee equivalent behavior.** When several candidates exist, the app uses stable patch IDs to identify counterparts. If there are more than 200 marked commits, patch data exceeds the read limit or pairing is inconclusive, the marks remain visible without guessing IDs. For multiple counterparts, the button opens the first and the checklist lists all identified IDs.

File changes are relative to the first parent for merges. A rename appears as deletion and addition. Roots show initial files. A shallow boundary has no trustworthy parent diff. Missing bases in a shallow repository are inconclusive. Identical tips have no unique commits.

## Keyboard and privacy

Ctrl+O opens a folder. Ctrl+F finds an ID, author, date or subject. Enter and Shift+Enter move through results. Use arrow keys, Home and End in the graph, Esc to close details and F1 for help.

English is the default. Choose **English** or **简体中文** at any time. Only an explicit language choice is saved in the local application data folder under LXRefTupelo. Invalid settings fall back to English. If storage is unavailable, switching works for this session. To reset, close the app and remove its language file. To uninstall, remove the executable.

The app reads local objects using temporary Git metadata independent of repository config. It disables transports, lazy fetch, hooks, pagers, text conversion and external diff. It does not fetch, check out, stage or commit. Temporary metadata is removed after each command under normal operation. Use trusted local repositories and a maintained Git installation. This tool is not a security sandbox.

## Scope and build

Use standalone local clones or bare repositories on fixed disks with file-based refs. Linked worktrees, submodule gitfiles, alternates, reftable, network paths and linked repository directories are unsupported. Only branches, tags and a detached HEAD are listed. Choose a commit-bearing tag. Ref snapshots exclude replacement refs and grafts. Refresh after external changes. Very dense parallel histories can crowd the graph. Each Git call has a 45-second timeout and a 32 Mi-character output limit. Unusual non-UTF-8 filenames may display replacement characters.

Build with PowerShell from the extracted source folder. No package restore is required.

```powershell
./build.ps1
./out/LXRefTupelo.exe
```

See [test instructions](docs/testing.md), [rights](RIGHTS.md) and [MIT license](LICENSE).