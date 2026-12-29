# LXFolderPuffin

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Turn a public GitHub inventory into a nested, linked directory for a profile README or a searchable standalone page. Rearrange entries locally and reuse your folders the next time you import.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![Offline editor showing a synthetic coastal research directory](docs/preview.png)

## Start with the HTML file

1. Double-click **LXFolderPuffin.html** in a modern desktop browser. No server, account, setup, or Node.js is needed. The initial project is synthetic. Use **Import** to replace it. Paste the following CSV and choose **Apply**.
2. Choose **New folder**, enter Ocean, then add Maps under Ocean. In **Rules** choose Topic is, enter coast, select Ocean / Maps, then **Add rule** and **Apply**. The public Go entry appears in Maps. The other public entry stays unclassified. Select a repository to override its rule or return to **Follow rules**.
3. Use the pencil to rename or reparent a folder. Use the arrows or focus a name and press Alt + Up/Down to reorder siblings. Undo restores up to 15 recent edits in this session. Use the preview pencil to edit the title.
4. Choose **Save project** to download an editable JSON file. Keep this file local. To resume, import it first. To update, import another inventory with **Merge** checked. Review the preview before exporting.
5. Choose **Export** and download **README.md** or **Searchable HTML**. Check browser downloads. Copy the desired Markdown into your profile README, preserving existing sections. Open index.html locally to try its search or place the file on a static host you control. No changes are pushed to GitHub.

```csv
full_name,visibility,language,topics,description
bay/iris,public,Go,coast,Map tidal channels.
bay/reed,public,JS,notes,Survey notebook.
bay/hide,private,Go,coast,Excluded.
```

## Data and limits

- Paste or choose UTF-8 text. Accepts a JSON array of repository records, a single record, a repositories array inside an object, CSV with headers, or one plain owner/repo or https://github.com/owner/repo link per line. Use `full_name`, `nameWithOwner` or `html_url`. Optional fields include language, description and topics (array or comma, pipe or semicolon separated text). Quote CSV cells containing commas. Omit unrelated API fields to stay within limits.
- Supply `visibility: "public"` or `private: false` (also accepts isPrivate). Private, internal, uncertain and conflicting records are excluded. Plain links require the explicit confirmation checkbox. No online lookup can verify your claims. Check ownership, permissions and current visibility before sharing.
- Merge uses case-insensitive owner/repo. New metadata replaces previous metadata, manual placements and order survive, missing names remain, and a new non-public or unknown declaration removes the old row. Within one batch any exclusion wins, otherwise the last duplicate supplies metadata. Renamed repositories need manual cleanup. Empty folders and rules stay in the project. Unclassified public entries remain in both exports.
- Up to 1,000 rows, 200 folders, six levels, 100 rules and 30 topics per repository. Sibling names must be unique. Names and individual topics up to 60 characters, titles 80, descriptions 500. The normalized project must fit 1.9 million UTF-16 units. Files up to 8 MB and inventory text up to two million units. Markdown represents the last depth with a parent / child heading.
- English first. Switch to 简体中文 in the header. Only an explicit language choice is saved in browser storage when available. Browser storage may vary with the local file path. If blocked, switching still works in memory. Work is not autosaved. The editor fetches nothing, and following repository links intentionally opens an external site. Keep the original JSON when trying a newer version. To remove the tool close it and delete its files. No installation changes to undo.

## Command line and assistant

Use Node.js 20+ with no packages. Extract **LXFolderPuffin-Adapter.zip** to a folder you control and open a terminal there. In a source checkout, enter `adapter` first. Keep the files together. With no flags the process waits for MCP messages. For a quick PowerShell check run

```powershell
node main.cjs --help
Get-Content -Raw -Encoding utf8 sample.json | node main.cjs --cli
Get-Content -Raw -Encoding utf8 sample.json | node main.cjs --cli --json --lang zh-CN
```

For a POSIX shell use `node main.cjs --cli < sample.json`. Replace sample.json with your own UTF-8 input. The CLI reads stdin to EOF and prints Markdown. Use `--json` for the complete result. Input can be a raw JSON inventory, CSV, newline-separated links or the argument object in sample.json. Use the object to supply rules, a title or an explicit `confirmLinks: true` for verified bare links. Never affirm unknown visibility. Rules are ordered objects with field `name` (substring), `language` or `topic` (exact), a `value`, and a slash-separated `folder` path. Matches ignore case. Use the editor for manual placements, project files and searchable HTML.

For an assistant, add a **local stdio** server manually in a compatible client. Use `node` as the command and the absolute path to the extracted main.cjs as the first argument. Use `node adapter/main.cjs` from the source root. Add `--lang` and `zh-CN` as two further arguments for Chinese. Save that setting in the client to keep it. Default and invalid language values use English. No preferences or client settings are written by the adapter.

The first block is an example for clients supporting an mcpServers object. Replace the example path with the full path on your computer, using forward slashes on Windows. Restart the connection and check that **build_directory** appears. The second block is an example call the client sends after initialize and notifications/initialized. For a graphical client, pass just the arguments object to the tool.

```json
{
  "mcpServers": {
    "LXFolderPuffin": {
      "command": "node",
      "args": [
        "/absolute/path/to/main.cjs",
        "--lang",
        "en"
      ]
    }
  }
}
```

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"build_directory","arguments":{"inventory":"full_name,visibility,language\nbay/iris,public,Go\nbay/reed,public,JS\nbay/hide,private,Go","rules":[{"field":"language","value":"Go","folder":"Sea/Logs"}]}}}
```

The JSON text in `result.content[0].text` contains a tree with Sea → Logs → bay/iris, `unclassified: ["bay/reed"]`, `skipped: 1` and Markdown containing `[bay/iris](https://github.com/bay/iris)`. The private row is absent. Output text generated by the tool follows the selected language. Folder names, descriptions and identifiers stay in their original language. A client may forward supplied data to its own provider. Check its privacy settings first.

The protocol is MCP 2025-11-25 over UTF-8 stdio, one JSON-RPC object per line. Only protocol messages go to stdout in server mode. No filesystem path inputs, account access, network calls, logging of input or shell execution. The host supplies each inventory as a string. Up to 4,000,000 UTF-16 units per request and 2,000,000 for the inventory. Correct bad fields and retry after an error.

## Source and checks

Extract **LXFolderPuffin-Source.zip** and enter its versioned folder. Run `node build.cjs` to regenerate the single HTML file and `node --test tests/core.cjs tests/adapter.cjs` to test the local engine and protocol. See [testing](docs/testing.md) for browser requirements and coverage. Compare download hashes with **SHA256SUMS.txt**. See [rights](RIGHTS.md) for independent compatibility and sharing responsibilities.
