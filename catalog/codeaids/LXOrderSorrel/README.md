# LXOrderSorrel

Compare two JSON documents offline and see which changes matter. Ignore object key order and choose exactly which arrays may be reordered. A repeated entry, a missing field and a one-digit change in a long number stay visible.

[简体中文](README.zh-CN.md) · [MCP setup](adapter/README.md) · [Test record](docs/testing.md)

![Sample comparison with three changes](docs/preview.png)

## Start with the HTML file

1. Double-click **LXOrderSorrel.html** in a desktop browser. Nothing to install. The example includes three real changes and two ignored order changes.
2. Select **New comparison**. Paste JSON into A and B or use **Open file** on each side to read UTF-8 files. Select **Compare** or press Ctrl+Enter (Command+Enter also works).
3. If order is irrelevant for a particular array, select **Edit rules**, check its exact path and select **Apply & compare**. Only arrays found on both sides are eligible. Editing a sample input clears the sample rule.
4. Select a change to inspect its two source locations. Use **Ignored** to review ordering and equivalent number spellings. **Normalized JSON** offers individual downloads. **Export report** saves both normalized texts, rules, differences and ignored changes as JSON. The report can contain private data.

Use Alt+/ to search for actions. Enter focuses the selected control and Esc closes the search. English is the initial language. Select 简体中文 or English to switch without losing the current work. The page saves only the language preference, when browser storage permits. Work is in memory and is lost on reload. The page reads only files you choose and does not modify them, require an account, contact a server or use a CDN.

## Reading a comparison

- JSON Pointer uses an empty string for the root. For a key containing `~` or `/`, use `~0` or `~1`. Array indices are zero-based. For example, selecting `/access/roles` leaves `/access/steps` ordered. No wildcard, recursive matching or automatic policy inference. The tool compares JSON structure and cannot determine the effective permissions of a policy.
- Ordinary arrays compare by index. Selected arrays match identical normalized values in occurrence order. Changing `[2,1,1]` to `[1,2]` leaves an unmatched `1` at original index 2. An unmatched replacement appears as a removal and an addition. No guessed pairing. Parent and child rules cannot overlap because reordered indices would make the child selection ambiguous.
- `leftPointer` and `rightPointer` refer to the original input on that side. `pointer` prefers the left path when present. Offsets count UTF-16 units from zero in the comparison text. The browser editor uses LF line breaks. A missing side is JSON null, while a present null has token text `"null"`. Key-order entries list shared keys. Array-order entries show both arrays when the relative order of matched items differs.
- Object keys and selected array items sort lexically by UTF-16 units (array items by their normalized JSON). Decimal digits and exponents are processed exactly. Numerically equal spellings such as `1.0` and `1e0` appear as ignored. Whitespace and equivalent string escapes are not listed. No Unicode folding. Normalization is for review, not signing. Keep numbers as original text when passing them through other tools.
- Standard JSON only. Duplicate object keys and invalid pointers are rejected. Limits per side are 262,144 UTF-16 units, 12,000 values, depth 64, 128 exponent characters and 1,048,576 total path units. The file picker caps files at 1 MiB. Up to 128 distinct rules of 4,096 units each and 2,097,152 combined evidence units. Large inputs use a plain editor. Results page at 40 rows.

## Choose a distribution

- **LXOrderSorrel.html** is the standalone desktop workspace.
- **LXOrderSorrel-Adapter.zip** contains a separate Node.js 22+ stdio server. Extract it and use `node` with the absolute path to `main.cjs` as an argument. Call `ordersorrel_compare` with two JSON strings. See the [full setup and request sequence](adapter/README.md). Your MCP client controls what it sends and stores.
- **LXOrderSorrel-Source.zip** contains the source, tests, license and built page. **SHA256SUMS.txt** lists the three SHA-256 checksums. Keep a previous copy to revert. No migration or global installation is needed.

## Rebuild and test

From the source directory with Node.js 22+ run `node build.cjs` and `node --test tests/core.cjs tests/adapter.cjs`. Browser tests additionally need Playwright on the Node module path and installed desktop browsers. See [testing](docs/testing.md) for commands, evidence and untested platforms. MIT © 2026 xytlx.
