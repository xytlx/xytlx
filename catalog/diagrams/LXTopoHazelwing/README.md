# LXTopoHazelwing

Draw a device diagram from your own port list and spot reused ports or missing endpoints before sharing it. Edit the drawing offline, export a vector image, and keep a JSON copy for later changes.

[简体中文](README.zh-CN.md) · Version 0.1.0 · [MIT](LICENSE)

![Orion Lab sample in the offline editor](docs/preview.png)

## Open the editor

1. Double-click **LXTopoHazelwing.html** in a modern desktop browser such as Chrome or Edge. No installation, server or account is required. The first view shows a fictional sample in English. Choose **简体中文** at the top for Chinese.
2. Select **New** and confirm to start empty. Choose **Add device**, enter ID `S1`, zone `Rack` and ports `P1, P2`, then save. Add `V1` in zone `Lab` with port `eth0`.
3. Choose **Links → Add link**. Enter `S1` and `P1` on the left of the connection, `V1` and `eth0` on the other end. Add a label and save. The line appears between zones. Select a device or wire to edit it.
4. Open **Wiring checks** using the status at the bottom right. Select a reported link to fix its endpoints. Unknown devices or ports remain in the list and JSON. The SVG omits those links. Reused ports trigger warnings even on an incomplete link. Lines with two declared endpoints are still drawn.
5. Use **Export → Editable JSON** before closing or reloading. **Open JSON** restores that file after confirmation. **Export → SVG drawing** saves a static image. Check the browser's downloads for both files.

Click the drawing title to rename it. The first occurrence of each zone determines column order. Edit a device to move it up or down in its zone. Renaming a device ID updates references. Removing a device or port keeps the original links available for repair. Undo and redo use the toolbar or Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z. Up to 40 changes stay in memory. **Alt+/** finds an action, Enter focuses it and Esc returns. Use Tab and Enter to activate diagram elements.

## Exchange format

Save the following as a UTF-8 JSON file to try importing a diagram.

```json
{
  "title": "Bench A",
  "devices": [
    {"id":"S1","zone":"Rack","kind":"switch","ports":["P1","P2"]},
    {"id":"V1","zone":"Lab","kind":"vm","ports":["eth0"]}
  ],
  "links": [
    {"from":{"device":"S1","port":"P1"},"to":{"device":"V1","port":"eth0"},"label":"Bench data","style":"data"}
  ]
}
```

- Required arrays are `devices` (up to 48) and `links` (up to 96). The title is optional, up to 64 characters. Use unique device IDs, zone names and port names of up to 32 characters each. IDs and ports are case-sensitive. Ports must be unique per device, up to 16. In the form use commas or new lines, or a JSON string array to preserve separators or surrounding spaces.
- Device `name` and link `label` are optional, up to 48 characters. Optional `kind` values are `device`, `router`, `switch`, `server`, `vm`, `storage`, `desktop` and `wireless`. Optional `style` values are `data`, `backup` and `control`. These are visual choices. Connections are undirected. Always specify both device and port for both ends.
- Use single-line strings. Unrecognized fields and invalid structures are rejected. The file limit is 512 KiB. Long text may be shortened on the diagram. Hover for details, zoom in or inspect the inventory. Dense diagrams may have crossings. The editor uses automatic positions within columns.

## Local operation and testing

Only the explicitly selected language is stored when available. Invalid preferences fall back to English. The editor reads files you choose, issues browser downloads and makes no network requests. It never probes devices, infers links or checks actual connectivity. Exported data can contain private details, including labels in SVG metadata. Review before sharing.

The optional **LXTopoHazelwing-Adapter.zip** needs Node.js 22+ and a stdio MCP client. Extract it and follow [adapter instructions](adapter/README.md). The `hazelwing_draw` tool returns SVG, JSON and warnings directly. Review your host's data policy before sending it device details.

For development, extract **LXTopoHazelwing-Source.zip**, enter its top folder and run `node build.cjs`, then `node --test tests/core.cjs tests/adapter.cjs`. See [desktop checks](docs/testing.md) and [rights](RIGHTS.md).
