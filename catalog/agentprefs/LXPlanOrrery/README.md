# LXPlanOrrery 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Name Markdown plans consistently across projects, preview collisions and keep the next number in a portable index. [简体中文](README.zh-CN.md)

![Sample project showing the skip from 042 to 044](docs/preview.png)

## Start with the offline file

Double-click **LXPlanOrrery.html** in a current desktop Edge or Chrome browser. There is no installation, account or network requirement. The first project is an editable sample. To try it, choose **Reserve 3 names** and **Download ZIP**. The archive contains three Markdown files and a JSON index.

1. Choose **New project** for your own work or **Import index** to resume. In **Existing files**, enter one old filename per line. You can switch projects without losing work during the session.
2. Edit the template and plan titles. Use the pencil to supply Markdown, or choose **Import Markdown** for one or more UTF-8 files. Without a body, a new plan starts with a Markdown heading. Imported text is kept intact unless edited.
3. Check the sequence, reserve names and download the ZIP. You can also select individual files or **Export index**. Keep the latest JSON file with its project. **Start next batch** clears those drafts after confirmation.
4. **Undo reservation** releases the latest batch and restores its drafts in this session. After an import, use **Reservations** to release the most recent batch. Export the revised index. Existing downloads remain on disk. Add any files you keep to **Existing files** before reusing a number.

Only an explicit English or Simplified Chinese preference is stored locally when browser storage is available. English is the fallback. The page handles only files you select, asks for no directory access and sends no requests. Closing or reloading loses drafts. The index contains names, numbers and a template, never draft bodies. Browser download settings may rename files.

## Naming and limits

The default template is `PLAN-{n}-{slug}.md`. Use one number token. `{n}` pads to three digits and `{n:1}` through `{n:6}` set a minimum width. Optional tokens occur at most once. `{slug}` uses lower-case letters and numbers, retaining Chinese. `{date}` needs a valid YYYY-MM-DD date. `{branch}` uses a branch such as `fix/api` and renders it as `fix-api`. Dates and branches are batch inputs. Separate tokens with punctuation. Put the number before free text to avoid ambiguous matches in old names.

Automatic numbering continues after the highest matching number or reservation. Legacy names starting with PLAN followed by a hyphen or underscore and a number also count. Other unmatched filenames still block exact name reuse. Paste filenames without directories. When changing formats, verify the preview and set a starting number if necessary. A manual start fills gaps and skips occupied numbers. Exact copies already in the index merge when supplied again. Duplicate or case-equivalent names, traversal, reserved device names and unsafe characters are rejected.

A batch takes 1–50 plans, up to 65,536 UTF-16 units per body and 256 KiB of UTF-8 content total. Titles allow 120 units, project names 60, templates 100 and branches 80. Each project supports 2,000 filenames of up to 200 UTF-8 bytes and numbers 1–999999. Index files and individual protocol lines are limited to 2 MiB. Use UTF-8 and the .md extension. Markdown is treated as text. Review content before opening it in another program.

The index records explicit input only. There is no background scan, physical lock, automatic merge of concurrent work or change to an assistant's built-in naming behavior. Keep a backup before switching versions. A v1 index can be reopened in this release.

## Connect a local assistant

Use Node.js 20 or later. No package install or server port is needed. From source, run `node adapter/main.cjs`. In the extracted **LXPlanOrrery-Adapter.zip**, use `node main.cjs`. A blank terminal means the server is waiting for input. `node main.cjs --help` prints help and exits.

In your MCP client, manually add a local **stdio** server. Set the command to `node` and pass the absolute path of the extracted `main.cjs` as one argument. Keep `core.cjs` beside it. Append the two arguments `--lang` and `zh-CN` for Simplified Chinese descriptions and errors. English is the default. Client settings determine which arguments are retained. The server never installs itself or changes any settings.

Use one UTF-8 JSON-RPC message per line. This session can be replayed in order.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"name_plans","arguments":{"project":"Atlas","existing":["PLAN-041-base.md","plan-043-api.MD"],"start":42,"action":"reserve","plans":[{"title":"API notes"},{"title":"索引","body":"# 索引\n"}]}}}
```

Response 3 returns the same object in `result.structuredContent` and as JSON text in `result.content[0].text`. The files are `PLAN-042-api-notes.md` with content `"# API notes\n"` and `PLAN-044-索引.md` with content `"# 索引\n"`. Number 43 is listed in `skipped`. The new `index.last` is 2.

- Omit `action` for a preview. Supply `project` or a complete v1 `index` plus `plans`. Optional fields are `template`, `existing`, `start`, `date` and `branch`. Each plan has a `title` and an optional `body`.
- To continue, pass the returned `index` object with fresh plans and `"action":"reserve"`. The next automatic number in this example is 45. A previous index gives a previous view of availability. Keep one authoritative copy per project.
- To undo once, send just `action` set to `undo` and the latest `index` inside the tool arguments. Save the returned index. Tool errors have `isError: true`. Correct the arguments and send another request.
- The server is stateless between calls apart from protocol negotiation. It never opens supplied paths or writes plans. Only use clients you trust with your content. A client can log or transmit requests independently.

## Source and verification

Extract **LXPlanOrrery-Source.zip**. From its root, `node build.cjs` rebuilds the standalone HTML from the web, icon and shared core sources. Run `node --test tests/core.cjs tests/adapter.cjs` with Node 20+. Browser checks require test-only Playwright and installed desktop browsers. See [testing](docs/testing.md), [rights](RIGHTS.md) and the [MIT license](LICENSE). Compare the downloaded artifacts with SHA256SUMS.txt before use.
