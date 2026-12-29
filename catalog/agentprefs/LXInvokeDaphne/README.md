# LXInvokeDaphne 0.1.0

Find skills that look manual-only but could still be invoked by a model under another host policy. Compare your files across a table of declared capabilities, inspect line numbers, then export a matrix and a migration checklist.

[简体中文](README.zh-CN.md) · [MCP adapter](adapter/README.md) · [Test notes](docs/testing.md)

## Start here

Double-click **LXInvokeDaphne.html** in a recent desktop browser with JavaScript enabled. No installation, account, server or network is required. The optional adapter runs separately and requires Node.js 22 or later.

1. Try the first row. Select **Atlas** and then **Orbit**. One example honors a block while the other still allows both entry points. **Nimbus** leaves support unknown. These are fictional policies.
2. Select **Host settings**. Enter a distinct label and six capabilities for each target. Use **Unknown** wherever you lack evidence. You can also load an array with **Open JSON**. Choose **Apply settings**. Save reusable settings with **Save host JSON**.
3. Choose **Open SKILL.md** or **Paste text**. The first input replaces the example files. Further inputs append. Document numbers distinguish repeated filenames. Edits apply only to the in-memory copy. A failed import keeps the previous documents.
4. Select a cell. The side panel shows the original header, model catalog visibility, manual access and autonomous model access. **Decision details** shows the underlying settings. Inspect both **Conflicts** and **To review**. A skill can appear in both.
5. Use **Matrix JSON** and **Migration checklist** before closing. Both downloads cover every row, including filtered-out results. The UTF-8 text checklist is for manual follow-up. The JSON includes inputs to the policy calculation, stable field codes, source lines and per-host results.

Press **Alt+/**, search and press Enter to focus an action. Esc returns. Use Tab and Enter to inspect a cell. English is the initial language. Select 简体中文 at any time. Only an explicit language selection is saved locally when supported. Invalid or unavailable storage falls back to English on reload.

![Matrix with a selected ignored restriction](docs/preview.png)

## A small test

Paste this header.

~~~yaml
---
name: publish-notes
description: Publish a summary.
user-invocable: true
disable-model-invocation: true
---
~~~

Open **Host settings → Edit JSON** and try these two hypothetical policies.

~~~json
[
  {"name":"A","visible":true,"manual":true,"model":true,"honorManual":true,"honorModel":true,"hideWhenDisabled":true},
  {"name":"B","visible":true,"manual":true,"model":true,"honorManual":true,"honorModel":false,"hideWhenDisabled":false}
]
~~~

A hides the description and permits only manual calls. B leaves both routes open and flags line 5. The claims are conditional on the table. Verify policies in the target environment before relying on them.

## Policy semantics

| Host property | What true means |
| --- | --- |
| `visible` | The model catalog normally contains the description. |
| `manual` | A user can normally invoke the skill explicitly. |
| `model` | A model can normally invoke the skill on its own. |
| `honorManual` | Apply the block requested by `user-invocable: false`. |
| `honorModel` | Apply the block requested by `disable-model-invocation: true`. |
| `hideWhenDisabled` | Also hide the description when the model restriction takes effect. |

A missing property or `null` means unknown. Each restriction can only reduce access. An independently blocked route stays blocked. Unknown evidence propagates when it could change the decision. Visibility alone never proves invocation rights. A requested block with a definitely open route is a conflict. Uncertain routes require verification. The tool makes no changes to the target.

## Input limits and privacy

- Choose 1–40 UTF-8 files, up to 128 KiB each and 512 KiB combined. Use 1–8 distinct host labels up to 48 UTF-16 units each. Host JSON is limited to 32 KiB. Invalid or duplicate JSON keys are rejected.
- Only the opening `---` block is interpreted. The closing delimiter must occur by line 257. Use simple top-level keys, a nonempty `name` (up to 96 units), a `description` (also accepts indented `|` or `>` blocks), and lowercase unquoted booleans. Missing optional switches use host defaults and produce review notes. Duplicates or invalid switches leave affected decisions uncertain where the flag matters. Invalid identity or unsupported header structure makes the row uncertain. Up to 32 issues are listed per file plus a truncation notice.
- This bounded reader does not implement full YAML, schema validation, sidecar files, discovery rules or runtime overrides. Check complex nesting, escaped strings, aliases, field extensions and other formats separately. It never runs instructions, loads plugins, discovers installed clients or grants permissions.
- Documents live in page memory until removed or reloaded. The browser may keep download records. Outputs include labels, names and diagnostic field identifiers. Descriptions and document bodies are omitted. Inspect reports before sharing. For the adapter, review your client’s own history and network settings.
- To start over, clear the documents or reload the page. Save required exports first. To remove the tool, delete your copy and any optional client entry you added.

## Build and test

Run `node build.cjs` from the source folder to regenerate the single HTML file. Run `node --test tests/core.cjs tests/adapter.cjs` for the dependency-free tests. Browser tests need Playwright and locally installed desktop browsers. See [testing](docs/testing.md). Distributed under [MIT](LICENSE).
