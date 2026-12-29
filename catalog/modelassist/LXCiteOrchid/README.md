# LXCiteOrchid

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

Build separate references for an AI model and the software that ran it. Keep the settings with each run, spot missing metadata, and take away references and a methods draft.

![Example project with paired references](docs/preview.png)

## Start offline

1. Double-click **LXCiteOrchid.html** in a current desktop browser. The single file works offline. Explore the three fictional runs or choose **Start blank** for your own work. Edits to a sample project keep its sample label.
2. Under **AI model** and **Software**, enter a name, version or revision, one literal author credit or organization, identifier, source URL, release date, access date and citation key. Add run parameters. Use **Add run** to record another pairing.
3. Check the numbered warnings on both tabs. Click the proposed key to accept a repair. Select **References**, **BibTeX**, **RIS** or **Methods** and copy or download the current run. Select **All runs** to export together.
4. **Save JSON** always saves the complete project, including missing or invalid values. Check your browser’s downloads before closing. **Open JSON** restores it. Cancel replacement or removal to keep working. Keep a backup before trying another version.

The page starts in English. Switching to 简体中文 updates instructions and generated prose while retaining entered text. Only explicit language choices go to local storage. If storage is blocked the choice lasts for the session. A browser may restrict clipboard access on local pages. Use the manual copy dialog or download instead. No account, permissions grant, internet connection or runtime installation is needed for the page.

## What to verify

These are user-made drafts. Prefer the authors’ citation instructions, including any preferred paper. Check each source and your venue’s requirements. The app never looks up a DOI, detects installed software, loads a model or checks attribution. Blank facts stay blank. Works without names are skipped. Dates use YYYY-MM-DD. Invalid dates, access dates before release and malformed or credential-bearing links are left out of formatted output. An identifier resembling a bare DOI is passed through without verification.

Each run is independent, even if it uses the same software. Missing, invalid or repeated keys get deterministic alternatives across the whole project, ignoring case. Keys start with an ASCII letter or digit and accept letters, digits, dots, colons, underscores and hyphens. Keys in square brackets in methods drafts are placeholders for your manuscript’s citation system.

BibTeX uses UTF-8 `@misc` entries, protected literal authors and escaped text. RIS uses GEN for a model and COMP for software. Dates, versions, identifier mapping and Unicode support vary by reader. Review the imported records. The app does not implement journal styles, publication searches or deduplication. Parameter text appears in methods and project JSON, separate from the bibliography.

## Optional CLI and MCP server

Use **Node.js 20+** only for automation. Extract **LXCiteOrchid-Adapter.zip** and open a terminal in the extracted folder. If using the source ZIP, enter the `adapter` folder. No package installation is needed. Run `node main.cjs --help`. Try this fictional example in PowerShell.

~~~powershell
'{"runs":[{"model":{"name":"Petal","version":"r3","key":"petal"},"software":{"name":"Loom","version":"1.2","key":"loom"},"params":"seed = 27"}]}' | node main.cjs --format methods
~~~

The methods output should read as follows.

> We ran the model Petal (version r3) [petal] using Loom (version 1.2) [loom]. The run settings were seed = 27.

Use `--format report` for all results with warnings. Other values are `bibtex`, `ris`, `methods` and `json` (original project). For saved projects, use `node main.cjs --format report < project.json` in Command Prompt or a POSIX shell. Add `--lang zh-CN` for Chinese. The CLI defaults to English and remembers nothing. Plain-output warnings go to stderr.

To connect an assistant, add a **local stdio** server. Choose `node` or its full path as the executable and the absolute path to the extracted `main.cjs` as a single argument. From the source root the equivalent command is `node adapter/main.cjs`. Omit `--format`. For clients using this JSON layout, replace the placeholder path and restart the client.

~~~json
{
  "mcpServers": {
    "LXCiteOrchid": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--lang", "en"]
    }
  }
}
~~~

Look for **format_citations** and pass it the project object above. The assistant client handles the handshake. For a direct protocol check, run `node main.cjs`, send these lines in sequence, and wait for initialization to finish before sending the notification.

~~~json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"check","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"format_citations","arguments":{"runs":[{"model":{"name":"Petal","version":"r3","key":"petal"},"software":{"name":"Loom","version":"1.2","key":"loom"},"params":"seed = 27"}]}}}
~~~

The last response returns `result.isError` false, two entries, two BibTeX records, two RIS records and the methods string above in `result.structuredContent`. Review `entries[].issues` for each field and `missingParams` for run numbers. Missing authors and sources in this example should be reported. Close stdin to stop. Remove the client entry to disconnect.

## Limits and privacy

Use 1–20 runs. Each requires a model and software object. Both accept the optional strings below. Limits count UTF-16 code units.

| Fields | Maximum length |
| --- | ---: |
| name / version | 200 / 120 |
| author / id | 300 / 300 |
| date / accessed | 20 / 20 |
| url / key | 1000 / 80 |
| params (per run) | 2000 |

The optional project-level boolean `sample` marks fictional data. Import and CLI input are limited to 1 MiB of UTF-8. The same limit applies to a complete MCP request line. Unsupported fields and invalid shapes are rejected. Use single-line metadata and HTTP(S) links. Formatting flattens line breaks while JSON retains the original strings.

The browser reads only selected files and writes user-requested downloads. The adapter uses stdin and stdout, with no network, shell commands or automatic configuration. A connected host may log or transmit both the request and response. Do not include credentials, private URLs or sensitive research. This first release has no prior data migration. To revert, keep the original HTML, adapter and JSON together.

## Source and checks

Extract **LXCiteOrchid-Source.zip**. In the extracted project root run `node build.cjs` to rebuild the page using built-ins. Run `node --test tests/core.cjs tests/adapter.cjs`. With Playwright and the desktop browser available, run `node tests/browser.cjs "/absolute/path/to/LXCiteOrchid.html" msedge` or replace msedge with chrome. See [test coverage](docs/testing.md), [adapter directions](adapter/README.md) and [rights](RIGHTS.md).
