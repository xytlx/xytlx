# LXCellOsprey

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Release notes](CHANGELOG.md)

Find a figure, error or heading in a long Jupyter notebook. Follow Python variables back to the cells that defined them and export a suggested rerun order. No Python installation, kernel or account is required.

## Choose a file

| File | How to start |
| --- | --- |
| **LXCellOsprey.vsix** | In desktop VS Code 1.91 or later, choose Extensions → … → Install from VSIX. Open a local v4 .ipynb in the notebook editor and run **LXCellOsprey: Open Cell Map** from the Command Palette. The built-in notebook serializer must be enabled. |
| **LXCellOsprey.html** | Open the file in a desktop browser, then choose or drop a v4 .ipynb. The entire reader works locally. |
| LXCellOsprey-Source.zip | Developer sources, tests and build script. |
| SHA256SUMS.txt | SHA-256 digests for the other files. |

Use the language selector to switch between English and 简体中文. English is the initial and fallback language. Only explicit language choices are stored. Browser policies can prevent preferences from persisting. The VS Code command name and the host's own dialogs are controlled by the host.

## Trace a result

1. Choose **Figures** and click a thumbnail. In VS Code the matching cell is selected and revealed. Use **#8** to find the eighth cell by position. Brackets such as **[12]** show a recorded execution count.
2. Choose **Upstream**. A link such as **#3 → #4 · raw** means cell 4 reads a name defined by cell 3. Click a node to follow it. Later definitions and order conflicts use dashed arrows. Static relationships and possible sources inferred from run numbers are shown separately.
3. Edit an upstream cell in VS Code. The map compares the current notebook with the snapshot from when the panel opened. Open **Session changes** for affected cells. Close and reopen the panel to set a new baseline. The standalone reader uses a single snapshot and cannot watch edits.
4. Open **Rerun plan** to review the selected cell and its dependents or just the inputs to that cell. Export Markdown saves cell positions, identifiers, run numbers and status labels. Review variable names before sharing. Cycles and their dependents require manual review.

## Interpretation and privacy

The parser estimates Python dependencies from syntax. The nearest preceding definition wins. A later definition is marked as a candidate. Execution counts can repeat, be missing or reflect earlier edits. They do not prove that an output is stale. No run recorded means a null count without retained output. It cannot establish whether the cell ever ran. Scope, mutation, dynamic execution, aliases, control flow and side effects can hide or add edges. The graph cannot inspect external files, hidden kernel state or other notebooks. Rerun recommendations are a starting point for review. Navigation is per cell.

Only the selected notebook is read. This tool never executes cells or sends notebook content over the network. The preview accepts bounded PNG/JPEG images and plain text. It does not render active HTML, SVG or JavaScript. The surrounding editor and other extensions have their own security settings. The reader caps files at 80 MiB and notebooks at 30,000 cells. Long text, large images and very long code cells are limited. Keep originals for full outputs. To remove the extension, uninstall LXCellOsprey in VS Code. To revert, reinstall a previous trusted VSIX if available. No notebook migration is needed.

## Build offline

Run these commands at the source root with Node.js 22+ and Python 3.10+.

```sh
node --test tests/core.test.js
python build.py
```

Both artifacts are written to out/. No dependency download or package install is needed. See [RIGHTS.md](RIGHTS.md) and [THIRD-PARTY.txt](THIRD-PARTY.txt).
