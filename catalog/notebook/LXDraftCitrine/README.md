# LXDraftCitrine

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Keep notebook experiments in a separate pad. Edit and reorder drafts, preview the exact cells you want, and insert them together without carrying over old results. Nothing runs.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [License](LICENSE)

![Offline workspace with a notebook and editable drafts](docs/preview.png)

## Double-click the offline edition

1. Open **LXDraftCitrine.html** in a current desktop browser. Try **Preview insert** with the sample, or choose **Open notebook** for a local file. **New** starts with an empty source and pad.
2. Check source cells on the left and use **Copy to draft**. Add code or Markdown, edit in place and use the arrows to reorder. **Open draft** replaces just the pad with text from another notebook.
3. Check only the drafts to insert. Choose **Set position** on a source cell or use the insertion menu, including the start. Review **Preview insert**, then confirm. **Undo insert** reverses that change in memory.
4. **Download copy** saves the working notebook, including the original cells and their existing outputs. **Export draft** saves all drafts separately, including unchecked ones. Browser download settings control the destination.

## VS Code desktop

Use **Extensions → … → Install from VSIX…** and choose **LXDraftCitrine.vsix**. Requires VS Code 1.90 or newer and an enabled editor for the notebook format. Tested with the built-in .ipynb editor. No kernel, server or Python installation is needed to draft.

- Focus a notebook. In the Command Palette choose **LXDraftCitrine: Open Draft Pad** for an empty pad beside it, or **LXDraftCitrine: Copy Selected Cells to Draft Pad**. Reopening a pad reuses the same notebook session.
- Select cells in that notebook and use **Copy selection**. Pick an insertion position. Confirm the preview once. If the notebook changes during review, check the position and preview again.
- Focus the notebook to use native Undo or Save. The extension applies a single edit and never requests a save. VS Code Auto Save can still save changes. Keep the original notebook visible for copying and insertion. If you close it, export the pad before starting over.
- **Export draft** writes only a new local .ipynb file you choose. Existing files cannot be overwritten. Use Extensions to uninstall. The package is unsigned and is intended for manual installation.

## Scope and privacy

Both editions start in English. The English and 简体中文 buttons remember an explicit choice locally when storage permits. Notebook content stays in memory in the pad. **Export before closing or reloading.** No autosaved draft, account, telemetry, network requests, execution controller or output renderer is included. VS Code manages its own notebook rendering, trust, history and save policies. Use notebooks you trust.

The HTML edition accepts UTF-8 .ipynb v4 up to 20 MiB and 2,000 cells. It checks basic structure and cell IDs, including required IDs for 4.5 and later. It rejects unsafe integers. It is not a complete schema validator. JSON formatting and number spellings can change on export. Existing outputs in a downloaded source copy can still contain sensitive data. Review before sharing.

Drafts copy text and cell type only. Attachments, tags, execution metadata and outputs do not follow. Attachment links may need repair. The pad can undo up to 30 steps. Code language in the VS Code pad follows the copied cell or the first source code cell when available. Standalone drafts do not include a kernel specification. Desktop local files are the supported use case. Remote editors and virtual filesystems have not been tested.

## Build and test

Run `node build.cjs` from the source folder with Node.js 20+ to rebuild the HTML. Then use `python package_vsix.py` with Python 3.10+ to create the VSIX. Both builds use standard libraries. No package installation is required to run the product.

Run `node --test tests/core.cjs` for the dependency-free tests. The [integration tests](docs/testing.md) additionally require Playwright and the corresponding desktop applications. See [RIGHTS.md](RIGHTS.md) for compatibility and attribution.
