# LXSchemaVireo

Look up the fields in a GraphQL operation without sending a request. Select a field to see its schema definition, response path, arguments, defaults and deprecation notes. Export the annotated paths for review.

[简体中文](README.zh-CN.md) · [MCP adapter](adapter/README.md) · [Tests](docs/testing.md)

![Select a query field to inspect its type and arguments](docs/preview.png)

## Start with the offline page

1. Double-click **LXSchemaVireo.html** in a current desktop browser. No server, account, extension or Node installation is needed. Select `planets` in the example. Compare the supplied arguments with their defaults. **Needs review** shows a retired field and one missing from the example schema.
2. Select **Edit inputs**. Paste your SDL or introspection JSON on the left and a GraphQL operation on the right. **Open file** reads a UTF-8 file into one pane. Confirm replacement if asked. Click **Trace fields**. On syntax errors, fix the indicated line and try again. **Cancel** discards the draft and keeps the previous pair.
3. Select a name in the query or a row in **Field paths**. Use the type trail to go up and the line number to return to the source. **Export docs** downloads Markdown or JSON for **all** occurrences, including filtered rows. The copy buttons copy the displayed source or selected response path.

Press **Alt+/** to find an action. Type to filter, use the arrow keys, then Enter to focus it or Esc to return. Choose English or 简体中文 in the header. The first run uses English. Only an explicit language choice is stored, if the browser permits it. Save your own inputs before closing or refreshing.

## Try your own pair

```graphql
type Query { station(id: ID!): Station }
type Station {
  "Display name" name: String!
  code: ID @deprecated(reason: "Use id")
  id: ID!
}
```

```graphql
query Reading { site: station(id: "N7") { name code altitude } }
```

The path `site.name` resolves to `Station.name`. The field `code` has a replacement, and `altitude` is absent. Descendants of missing fields are marked unresolved.

## Local MCP service

Extract **LXSchemaVireo-Adapter.zip**. With Node.js 22+ installed, point a stdio MCP host at `node` with the absolute path to the extracted `main.cjs` as its single argument. No package install is needed. See the [configuration and example call](adapter/README.md). The HTML works independently.

## Scope and privacy

- No endpoint discovery, query execution, file scanning or network access. Use only material you have permission to process. Clipboard writes require a copy action. The page reads chosen files and creates downloads on request. An MCP host controls where its inputs and results go. Review descriptions and literal values before sharing.
- Accepts SDL, an introspection response with `data.__schema`, `__schema`, or the inner schema object with `types`. Include field descriptions, arguments, deprecated fields and complete `ofType` links. Missing metadata cannot be recovered. For example, a server may omit deprecated fields entirely.
- Static subset. Handles query, mutation and subscription roots, wrappers, aliases, named and inline fragments, and common SDL declarations. Reports each occurrence in document order. A reused fragment shares its source position. Use the list for each expanded path. Variables stay symbolic, directives are not evaluated and type-condition applicability, argument coercion and schema validity are not checked. No federation composition or full introspection-query emulation.
- Bounds in UTF-16 units are 2,097,152 for schema and 131,072 for query. Other ceilings include 240,000 tokens per document, 512 characters per name, 64 nested levels, 8,000 selection visits, 2,000 field occurrences and 3,000,000 serialized row characters. Split large inputs if a bound is reached.

## Source

Run `node build.cjs` to generate the standalone page. Run `node --test tests/core.cjs tests/adapter.cjs` with Node 22+. Browser test instructions and platform coverage are in [testing](docs/testing.md).

Version 0.1.0 · [MIT](LICENSE) · [Rights and compatibility](RIGHTS.md)
