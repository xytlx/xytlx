# LXBoundBittern

Map the boundaries between teams, inspect what a contract translates and catch terms with conflicting meanings before a domain review. LXBoundBittern 0.1.0 works offline in a single desktop HTML file.

[简体中文](README.zh-CN.md) · [MCP setup and example](adapter/README.md) · [Test evidence](docs/testing.md)

![Retail example with the Orders boundary selected](docs/preview.png)

## Start in the browser

1. Double-click **LXBoundBittern.html** in a current desktop browser. No install, account or server is required. Start with the retail example. Choose **ACL** between Orders and Billing to see how a Buyer becomes a Customer.
2. Open **Review**. Compare definitions and assign a team to Shipping. Changed your mind? The undo arrow restores up to 15 recent model states.
3. For your own work, choose **Edit model → New map**. Enter a title, a context name and an owner team. Choose **Add term** and give it a local definition. Add synonyms one per line. Create the map and use **Add context** for the next boundary.
4. Choose **Add contract**. Name the agreement, choose a relationship and select the two contexts. Use **Add mapping** to pair canonical terms and describe how they translate. Choose **Save changes**.
5. Choose **Export → Editable model · JSON** before closing. To resume, choose **Edit model → Open JSON**, select the file and apply. You can also paste JSON, including the [sample](web/example.json). An invalid draft leaves the applied model untouched.

**Alt+/** finds visible actions. Type a word, press Enter to focus an action and Enter again to run it. Esc closes the search. Tab and Enter or Space select map items. The plus and minus controls zoom relative to the fitted map. Scroll at larger scales. Switch between English and 简体中文 at the top. English is the initial and fallback language. Interface translation preserves names, definitions and other model data.

## Reading the map

Arrows point from upstream to downstream. Click a line label to see the contract, its teams and the terms on each side. Codes use a single primary pattern per contract.

| Code | Meaning |
| --- | --- |
| CS | Customer / supplier |
| ACL | Anti-corruption layer |
| OHS | Open host service |
| CF | Conformist |
| PL | Published language |
| SK | Shared kernel, peers |
| P | Partnership, peers |

Shared kernel and partnership have no direction. Term pairs still read from the first context to the second. Owner means the responsible team. Empty ownership is flagged. Matching ignores case, repeated spaces and Unicode compatibility variants. Review flags a shared name or alias when definitions differ, or when a name has multiple senses within one context. A warning is a prompt to compare definitions. The tool cannot infer conceptual equivalence or verify business rules.

## What you can take away

- **SVG** includes the map and a contract index. Long labels can be shortened. The glossary and contracts views show full values. Dense routes can intersect. Context order in the JSON controls placement in rows of three.
- **Glossary CSV** has one row per term. The aliases column contains a JSON array. **Contracts CSV** has one row per mapping, or one row per unmapped contract. The first character of formula-like cells is protected with an apostrophe. Import columns as text to avoid spreadsheet type conversions.
- **JSON** preserves the complete editable model. Keep a separate original for comparison. The workspace does not autosave or merge files.
- **LXBoundBittern-Adapter.zip** is optional. Extract it for [local stdio MCP](adapter/README.md) with Node.js 22+. The tool `bittern_map` returns the SVG, both CSV strings and review groups from the supplied model. Use **LXBoundBittern-Source.zip** for the full source and tests. **SHA256SUMS.txt** covers the three distribution files.

## Limits and privacy

Up to 24 contexts, 24 terms each, eight aliases per term, 48 contracts and 24 mappings per contract. Keep the compact model under or equal to 256 KiB and the input file within 1 MiB. Fields are single-line. Cross-references use exact canonical names. See the [field guide](adapter/README.md) for the complete limits. There is no parser for other diagram languages, repository scanning or real-time collaboration.

The page uses only files you choose and browser downloads. The model stays in memory. Only an explicit language choice is saved in local storage when available. The page and adapter do not contact external services or request elevated access. An MCP client may send content to its own provider. Only use data you are authorized to process. Closing or reloading the page discards unexported changes.

## Build and verify

From the extracted source directory, use Node.js 22 or newer. No build dependencies are needed.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
```

Browser checks use separately installed Playwright, Chrome and Edge. See [testing](docs/testing.md). The code and original assets are [MIT licensed](LICENSE). See [rights and compatibility](RIGHTS.md).
