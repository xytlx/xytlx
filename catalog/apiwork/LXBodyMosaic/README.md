# LXBodyMosaic

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Keep several named JSON bodies for one request, compare nested fields and reuse the selected body without contacting a server. Version 0.1.1 is a single offline HTML file. [简体中文](README.zh-CN.md)

## Open and try

1. Double-click **LXBodyMosaic.html** in a recent desktop Edge or Chrome browser. No installation, account or server is needed. English opens first. Select **简体中文** to switch.
2. Pick a variant in the left column. **A** is the active body. Pick **B** as the reference. **Changes** lists differences from A to B. Try **Copy JSON** to copy A.
3. Choose **Duplicate**, give the copy a name, edit its JSON and save. Try a different delivery method and check **Field rules**. The five opening variants are synthetic.

**Export each group before reloading or closing.** Work lives in this tab. Only an explicit language choice is kept in browser storage when available.

![The offline comparison workspace](docs/preview.png)

## Work with your own examples

Use **+** beside **Request group** for an empty group. Add a **New variant** or use **Import**. Paste text or choose a local UTF-8 file. Choose the format explicitly.

| Format | Behavior |
| --- | --- |
| JSON | One body, including a top-level array, scalar or null. |
| JSONL | One body per nonblank line. The base name is followed by a sequence number. |
| Fixture | A versioned LXBodyMosaic/1 JSON document with a group name, named bodies and rules. Select **Create a new group with the saved name** to restore the group. Otherwise import into the current group. Two nonempty rule lists cannot be merged. |
| OpenAPI | JSON with an inline `examples` map, either at the root or inside `content` → `application/json`. Each entry needs `value`. Only the names and values are exchanged. |

For example, import this fragment as OpenAPI.

```json
{"examples":{"Single":{"value":{"qty":1}},"Batch":{"value":{"qty":8}}}}
```

Full specifications, YAML, references and external examples are unsupported. Copy only the supported fragment. OpenAPI export writes the direct `examples` form. A fixture is the best option for reopening data with group rules.

- Use **Alt + ↑ / ↓** outside text fields and selectors to cycle through the group. **Ctrl/⌘ + Enter** saves a dialog. **Esc** cancels it. Undo restores the most recent deleted variant in each group, subject to name and size checks.
- Group and variant names are unique within their scope after Unicode NFKC normalization and lowercasing. No batch is partly imported. Correct any error and retry. Repeated JSON keys and the reserved names `__proto__`, `constructor`, `prototype` are rejected.
- Fields are compared by key, arrays by index. Added or removed subtrees count as one change. Objects may display in a different key order. Number digits and exponents are preserved, and equivalent decimal values compare equal. Whitespace and escape spelling can change.
- Rules accept a JSON Pointer such as `/items/0/quantity`, a required flag, a type and an optional JSON array of allowed values. Use an empty pointer for the whole body. Escape `~` as `~0` and `/` as `~1`. A missing optional path passes. Null, booleans, strings and numbers are distinct. Checks are advisory and do not prevent copying or export.
- Export the whole group as a fixture or OpenAPI examples. Optional masking replaces values of matching object fields at any depth with `"***"` and skips rules. Enter one name per line. Matching ignores case and surrounding whitespace and uses NFKC. Each requested name must match somewhere. Review the preview, including group names, variant names and unselected fields. Masking never changes the source or **Copy JSON**.

## Permissions and limits

Files are read only on selection. Downloads and clipboard writes are user actions. When clipboard access fails, a selectable copy dialog appears. The page makes no network requests. Browser storage, downloads and the system clipboard remain under browser and OS control. No automated secrets detection or full JSON Schema validation is provided.

Inputs are limited to 4 MiB per file, 100 bodies and 40 rules per group, 256 KiB of compact group data, 2,500 values per body and 20,000 body and enum values combined. Body depth is limited to 36, numeric tokens to 256 characters, names to 80 UTF-16 units, rule paths to 512 and enum lists to 100 entries. Split larger inputs. Keep the HTML and exported copies together for future use. To roll back an update, reopen the previous file with a compatible copy of your fixture.

## Rebuild and test

From the extracted source directory with Node.js 20 or later, run `node build.cjs` and `node --test tests/core.cjs`. Both use built-in modules only. The build recreates the standalone HTML. See [test procedures](docs/testing.md) for optional browser checks and platform coverage.

[MIT License](LICENSE) · [Rights and compatibility](RIGHTS.md)
