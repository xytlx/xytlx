# LXEntityThimble

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Trace a foreign key to the exact field it references. This offline diagram editor draws each component of a composite relationship separately, highlights paths between tables and helps repair broken mappings before you share a diagram.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [License](LICENSE)

**Double-click LXEntityThimble.html** in a current desktop browser with JavaScript enabled. The HTML is the whole application. Version 0.1.1 needs no account, local server, database or installation.

![The synthetic store schema in the English editor](docs/preview.png)

## Try it

1. In the built-in store, select the last relationship. Both columns linking `returns` to `order_items` light up. A filled endpoint marks the foreign key, an open endpoint the referenced field. Click a wire or use the list. The pencil edits the mapping.
2. Choose **Trace path** and select `customers` and `returns`. Three links lead through `orders` and `order_items`. The search returns one shortest undirected route, omits unresolved links and keeps field pairs visible in FK-to-PK order. It does not establish that a join is valid.
3. Click **New** for an empty diagram or **Add table** to extend the sample. Click a field or header to edit names, types, key membership and positions. Check PK on every primary-key member. **Connect** assigns foreign keys. Choose the source and target, then add one pair for each target key member. A field can be both PK and FK.
4. Open **Checks** to find duplicate fields, missing references, type differences, repeated pair members and incomplete target keys. Select a problem to edit it. Names are case-sensitive. Types are compared literally apart from case, including arguments. Aliases and implicit database conversions are outside this model.
5. **Export → JSON project** saves an editable project. Reopen with **Import**. **Text definitions** also preserve structure, ordering and positions. **SVG diagram** saves a static image of the entire model with the current line highlights and skips unresolved endpoints. Save JSON or text before closing. A reload starts with the sample.

Drag headers or focus them and press arrows to move 16 units. The editor also accepts X and Y values. Drag the grid to pan or focus it and use arrows. Use the zoom controls, Fit diagram and Auto layout to regain context. Long labels are available in the editor. The side panel collapses on narrower windows. Undo and redo work from the toolbar or Ctrl/Command + Z and Ctrl/Command + Shift + Z. The latest 60 changes are held in memory. New, Sample, imports and deletions are reversible. Deleting a table removes its links. Deleting a field can leave references to repair.

## Input contract

Import UTF-8 text from a file you choose or paste into the editor. Invalid syntax leaves the current diagram unchanged. Repairable reference or type errors open Checks. This is a custom format. SQL, Mermaid and DBML syntax are unsupported.

```text
table item 60 80
key invoice int
key line int
field price decimal(10,2)
table claim 480 80
key id uuid
field order_id int
field part int
link claim(order_id,part) -> item(invoice,line)
```

Use one command per line, no spaces inside lists, and lowercase keywords. A `key` or `field` belongs to the current `table`. List all its fields before the next table or link. Pairs correspond by index. Omit coordinates on any table to arrange the entire diagram. Whole lines starting with `#` and blank lines are ignored. The single word `empty` represents an empty diagram.

The JSON equivalent has exactly three top-level properties. Coordinates and the Boolean `pk` are required. An example with one link follows.

```json
{
  "version": 1,
  "tables": [
    {"name":"teams","x":60,"y":40,"fields":[{"name":"id","type":"int","pk":true}]},
    {"name":"members","x":460,"y":40,"fields":[{"name":"team_id","type":"int","pk":false}]}
  ],
  "links": [{"from":"members","to":"teams","pairs":[["team_id","id"]]}]
}
```

Names use 1–32 Unicode letters, numbers or underscores with no leading number. Table names must be unique. Types use the same pattern up to 24 characters, optionally followed by one or two comma-separated numeric parameters of 1–4 digits in parentheses. No spaces. Use integer coordinates from 0 to 60000. Import is limited to 1 MiB and definitions to 4096 lines. Up to 36 tables, 1–32 fields per table, 96 relationships and 1–8 pairs per relationship. The editor targets small models. Dense layouts can have crossings, overlapping ports or obscured lines. Move tables apart or isolate a relationship. Ambiguous duplicate names must be repaired before relying on the diagram.

## Privacy and verification

There are no external scripts, fonts, analytics, system scans, database connections or query execution. The page reads only selected files and explicit input. Export requests a browser download. Only a manual language choice (English or Simplified Chinese) uses local storage. English is the default, including on Chinese systems and for invalid or blocked preferences. File URL storage behavior varies by browser. Keep exported files private if their schema is sensitive.

To rebuild from the source directory use Node.js 20+ and `node build.cjs`. The build and core tests use Node built-ins only. Run `node --test tests/core.cjs`. For browser checks with a separately available Playwright and installed browsers, run `node tests/browser.cjs "absolute-path-to-LXEntityThimble.html" msedge` or use `chrome`. See [test details](docs/testing.md) for coverage and limits.
