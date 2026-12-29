# LXProfileReef 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Move selected model and interaction preferences between Codex setups without carrying over project trust, credentials, permissions, local paths, endpoints or MCP settings. Compare up to two TOML files offline and download a clean snippet.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT](LICENSE)

## Start

Double-click **LXProfileReef.html** in a current desktop browser with JavaScript and local downloads enabled. No server, installation, extensions, account or network connection is required. The HTML works on its own. The source ZIP is for inspection or rebuilding.

1. Try **Compare samples**, or choose **Open TOML** and select a UTF-8 copy of your configuration. The first file clears both examples.
2. Inspect **Excluded** for source letters, line ranges and reasons. Adjacent exclusions with the same reason form a single group. Blank lines and comments disappear.
3. In **Portable**, uncheck unwanted fields. Use **Add comparison** for another file. Matching and single-source values start selected. For each conflicting pair, choose **A**, **B** or **Skip**. Undo reverses recent choices. Changing sources resets all selections.
4. Review the checks and preview. **Export TOML** requests a new `preferences.toml` download. Save it separately. Back up the destination and manually reconcile matching keys and tables. Replacing the destination file would discard its local settings.

![Example preference review](docs/preview.png)

## Scope

Each file can be up to 1 MiB. The parser handles a subset of [TOML 1.0](https://toml.io/en/v1.0.0), including quoted or dotted keys, multiline strings, arrays, inline tables, tables and arrays of tables. Only these eleven paths with exact approved values are eligible.

| Scope | Fields |
| --- | --- |
| Root model settings | `model`, `review_model`, `model_reasoning_effort`, `plan_mode_reasoning_effort`, `model_reasoning_summary` |
| Root interaction | `model_verbosity`, `personality` (legacy), `hide_agent_reasoning` |
| `[tui]` or equivalent dotted keys | `animations`, `notifications` (booleans only), `alternate_screen` |

See the fixed model IDs, enums and types in [src/core.js](src/core.js). A valid value outside this set is omitted. Model availability, effort levels and the effect of legacy fields depend on the receiving client. Free text, named profiles, inline table contents and other settings stay out of the result. Exclusion categories describe the containing setting, without inspecting or labeling individual secrets.

Unreadable data, duplicate definitions, syntax errors and unsupported constructs in **either** file block export. This includes unquoted date/time values, excessive numeric values, key segments over 1,024 UTF-16 units, over 32 key segments or collection levels, or over 50,000 combined key segments and values. Replace the affected file, remove B or clear and try again. Empty selections and unresolved differences also block export.

## Privacy and permissions

The page reads only files you explicitly choose, in memory. It displays fixed preference names and approved values. It never applies changes, runs commands, accesses a host profile automatically or persists source text. Clear or reload to discard the current review. Browser or OS file dialogs and downloads follow their own history and retention settings.

English is the default. Choose 简体中文 or English in the toolbar without resetting your work. Only an explicit language choice is stored locally when available. Invalid or inaccessible storage falls back to English on opening.

## Rebuild and test

From the extracted source root with Node.js 20 or newer, run `node build.cjs` to rebuild the root HTML and `node --test tests/core.cjs` to test the engine. Both use only Node built-ins. The separate [browser test instructions](docs/testing.md) use Playwright. Keep the previous HTML for rollback. No migration of host files is required.

[Rights and independent compatibility](RIGHTS.md)
