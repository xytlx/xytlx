# LXVersionBorage 0.1.0

Preview which MCP definitions a server release would expose. Resolve competing registrations, inspect each rejected row, and compare the tools clients would see before and after a change.

[简体中文](README.zh-CN.md) · [Adapter setup](adapter/README.md) · [Test results](docs/testing.md)

## Start offline

1. Open **LXVersionBorage.html** in a current desktop Chrome or Edge browser. You can double-click the file. The sample compares server releases 1.6.0 and 2.4.0. The five winning tools appear on the right. Open **Upgrade diff** to see which selections changed.
2. Choose **New registry** to start empty and **Add version** for each row. Alternatively open **Edit JSON**, replace the whole sample with the array below or use **Open JSON**, then **Apply registry**. The draft remains editable if validation fails. Adding a row to the sample keeps the other sample rows.
3. Set **Target release** to `2.4.0` and **Baseline** to `1.6.0`, then **Resolve versions**. Clear the baseline if you only need a target. Use **Alt+/** to find a control. Enter focuses it and Esc goes back.
4. **Save tools/list** downloads the target result object with a `tools` array, without JSON-RPC framing or registration rules. **Save decision report** includes row numbers, versions, reasons and comparisons. The browser chooses the download location. To reopen the editable registry, choose **Edit JSON → Save this draft** and keep the array. It does not include the two release fields.

```json
[
  {"name":"read_note","version":"1.5.0","range":"^1.0.0","description":"Read plain text."},
  {"name":"read_note","version":"2.0.0","range":"^2.0.0","priority":5,"description":"Read text and tags.","inputSchema":{"type":"object","properties":{"id":{"type":"string"}},"required":["id"]}},
  {"name":"read_note","version":"2.2.0","range":"*","deprecated":true}
]
```

The example selects row 1 for the baseline and row 2 for the target. Row 3 is deprecated. To try a conflict, duplicate row 2 in the array. Matching top ranks suppress the affected manifest. Use the pencil on a tied row to adjust priority or narrow its range, then apply. The result refreshes automatically. A conflict at either release blocks the UI manifest download and suppresses the diff. The report still explains both sides.

![Desktop workspace](docs/preview.png)

## Rules

- Each row needs a case-sensitive `name` of 1–128 ASCII letters, digits, dots, underscores or hyphens, a tool `version`, and a `range` of server releases. The server release is independent of both tool and MCP protocol versions. Unknown row fields are rejected.
- Optional `deprecated` defaults to false and `priority` to 0 (integer −9999 through 9999). Exclude deprecated rows and nonmatching ranges. Within each name, choose the largest priority, then greatest semantic version. All ties at the top are conflicts, including identical duplicates. No match means omission. Tools are sorted by name. Comparisons track row identity, so replacing a row with another at the same version counts as a change.
- Supply optional `title` and `description` (up to 4096 UTF-16 units each), `inputSchema` and `outputSchema`. Schemas require root `type: "object"`. Where provided, `properties` must be an object and `required` a unique list of strings. The default input schema has no declared properties. Only these structural checks are made. Review downstream schema support and content before use.
- Versions use full [SemVer 2.0.0](https://semver.org/) precedence, up to 128 characters, with numeric prerelease identifiers compared numerically. Build metadata never resolves a tie. A prerelease participates directly in comparisons. For example, `2.0.0-rc.1` satisfies `<2.0.0`. This is a deliberately limited range language.

| Range | Meaning |
| --- | --- |
| `*` | All releases, including prereleases |
| `1.2.3`, `=1.2.3` | Equal precedence |
| `>=1.2.3 <2.0.0` | Intersect up to eight whitespace-separated conditions. Attach `<`, `<=`, `>`, `>=` or `=` directly to a version |
| `~1.2.3` | At least 1.2.3 and below 1.3.0 |
| `^1.2.3`, `^0.2.3`, `^0.0.3` | Inclusive lower bound and exclusive upper bound at 2.0.0, 0.3.0, 0.0.4 respectively. For all-zero input the upper bound is 0.0.1 |

Use `^` and `~` only as standalone ranges. No partial versions, v prefixes, x wildcards, hyphen ranges or OR expressions. Limits are 512 characters per range, 500 rows, 256 KiB of UTF-8 registry JSON, 24 levels of nesting and safe JavaScript integers. Use strings for exact high-precision data. Duplicate JSON keys are rejected. The chart samples up to six distinct releases at equal spacing, including the requested releases. Its labels may shorten long versions. Refer to the exact range and decision in each row.

## Local use and verification

The page needs no server, install, account, elevated permissions or network. English is the default. Manually switch to 简体中文 and back. Only the explicit language preference is stored locally when available. Registries live in memory and are lost on reload. Only explicitly opened local files and requested downloads are involved. Keep original files for recovery. Never import credentials. Schema references are never fetched. The page and adapter do not discover, load, invoke or deploy registered tools, change server settings or route HTTP requests.

- **LXVersionBorage-Adapter.zip** contains the optional standalone Node.js 22+ stdio service. Extract it into its own folder, point the MCP client at `node` with the absolute path of `main.cjs` as its first argument, then use `lxvb_resolve` or `lxvb_compare`. See the [wire example](adapter/README.md). The client controls what leaves its environment.
- **LXVersionBorage-Source.zip** includes the source, built HTML and tests. Run `node build.cjs` and `node --test tests/core.cjs tests/adapter.cjs` from the extracted source directory. Browser checks require an existing Playwright setup. See [testing](docs/testing.md).
- **SHA256SUMS.txt** covers the three artifacts. Compare a file using PowerShell `Get-FileHash -Algorithm SHA256 .\LXVersionBorage.html` or macOS `shasum -a 256 LXVersionBorage.html`. To roll back, reopen a saved copy and import the original array.

MIT © 2026 xytlx. See [RIGHTS.md](RIGHTS.md).
