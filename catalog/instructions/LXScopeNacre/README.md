# LXScopeNacre

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Trace which AGENTS.md files reach a working folder, see why a file disappears and compare the resulting text for two starting directories. Everything runs offline in one HTML file.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![Instruction chain and attributed preview in a synthetic project](docs/preview.png)

## Start in a minute

1. Double-click **LXScopeNacre.html** in a current desktop browser. No server, account, Git installation or agent is needed. The first view is a synthetic project. English is the default. Select **简体中文** to switch languages.
2. In **Rule chain**, select `apps/web`. Its override masks only its local base file. Select `services/web` to see an empty override, or `apps/docs` for a fallback. Click a filename in the tree to read the original.
3. Choose **Compare**, then select A and B independently. The tree assigns a folder to the highlighted letter. Shared sources use the same full relative path. The result also checks equality of the merged strings. **Differences only** filters unique sources. **Export** saves both complete previews in this view and A in the other views. The UTF-8 text report includes paths, source byte ranges and offsets within the merged text.

## Use your own files

**Open folder** asks you to choose a project. Add optional comma-separated fallback filenames before selecting it. Only the two standard instruction names and your explicit fallback names are read. The browser supplies a list of paths and file handles under the selection, including files outside the current chain. Git metadata is used only as a root marker. Changing fallback names can read newly matched files in that selection. Use a small project directory, never a home folder. Reopen it after disk changes.

**Edit paths** creates an independent in-memory preview. Use **Start blank** and **Add or edit a file**, or paste a JSON array such as

```json
[
  {"path":".git","text":""},
  {"path":"AGENTS.md","text":"Root guidance"},
  {"path":"app/AGENTS.override.md","text":"检查键盘导航。"},
  {"path":"app/tests/","text":""}
]
```

Paths are relative to the selection. A trailing slash declares an empty directory. Use `\n` inside a JSON string for a line break. Folder selection may omit hidden markers or empty folders. If the root looks wrong, set it explicitly in **Discovery settings**. An explicit root confines both selectors to its subtree. Applying a replacement project resets the global layer and byte limit. **Load sample** restores the demonstration.

## What is simulated

- One trusted Codex project at startup. Automatic mode starts with the nearest visible `.git` file or directory above or at each working folder. Without a marker it checks only that working folder. Use a fixed root to model a custom boundary.
- The optional simulated global layer accepts pasted override and base text. It uses the first nonblank one. For each directory from root through the working folder, the first existing file wins in this order — `AGENTS.override.md`, `AGENTS.md`, then configured fallbacks. A blank project winner still masks lower choices. A deeper source follows its parents in the combined text.
- Each side has a separate `project_doc_max_bytes` budget, initially 32,768. Zero disables the project portion. The limit cuts raw UTF-8 bytes before decoding. A partial character displays as �. Whitespace-only reads use no budget. Original project line endings and any UTF-8 BOM count. Global text and the two LF separators between entries are outside the budget. Ranges are zero-based, end exclusive. Re-encoding � can increase the merged byte count.
- This models discovery and visible text. It cannot determine semantic conflicts, inspect real sessions, emulate editor settings, resolve symlinks, load client configuration or predict which instructions an agent will follow. Other versions, trust policies, custom markers or multiple environments can differ.

See the [Codex guide](https://developers.openai.com/codex/guides/agents-md/), [root configuration](https://developers.openai.com/codex/config-advanced/) and [implementation snapshot](https://github.com/openai/codex/blob/ec29bc224d01685e84c0886f2aa2b204bfa5db63/codex-rs/core/src/agents_md.rs) for the selection and byte handling modeled here.

## Privacy and limits

The page never runs instructions or Markdown, contacts a server, reads your home directory automatically or writes to project files. Input stays in tab memory. Only an explicit language preference uses local storage, when available. File URL storage can depend on the browser and file location. Reload to discard inputs. Reports can contain sensitive text. Inspect them before sharing.

Use current desktop Chrome or Edge with JavaScript, directory selection and UTF-8 support. The path editor also works without a folder picker. File names are case sensitive. Use ordinary portable relative paths with at most 100 components and 4,096 characters. Limit the selection to 10,000 directories and 8 MiB of matched project files. Invalid UTF-8 files are rejected. Very large trees can be slow. Windows was tested. macOS remains unverified.

## Rebuild and test

From the extracted source root, use Node.js 20 or newer. `node build.cjs` rebuilds the self-contained root HTML using built-in modules. Run `node --test tests/core.cjs` without dependencies. Browser tests need Playwright and an installed browser. See [testing](docs/testing.md). The source and release HTML have the same bytes. Version 0.1.1 is the initial local build. Keep the HTML to reopen it, or remove it when no longer needed.
