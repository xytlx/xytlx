# LXSpecSpindle 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Turn an OpenAPI document into a Postman v2.1 request collection and review updates without losing local request examples. Compare two files offline, retain old requests until you decide, then replay the same merge from a terminal.

[简体中文](README.zh-CN.md) · [CLI](adapter/README.md) · [Test evidence](docs/testing.md) · [MIT](LICENSE)

**Double-click LXSpecSpindle.html** in a current desktop Chrome or Edge browser. The single file includes a working synthetic example. No server, installation, extension, access key or account is required.

![Two request trees showing the locally edited scan request](docs/preview.png)

## Try an update

1. Inspect the highlighted scan request. The old body uses infrared and six passes. The new spec proposes blue and three. Smart merge keeps the edited body while updating the unedited priority to high.
2. Choose **Prefer spec** for that request to see the body change. Select **Removed** and choose the archive request. It stays in the collection unless you explicitly remove it. Change the selection to undo.
3. Open **Preview & export**. Download the collection and optionally save the merge plan. With the sample, replay the plan with `node adapter/main.cjs --demo --plan plan.json`.
4. For a fresh conversion, choose **Import JSON**. Paste or choose a synthetic OpenAPI file and leave the old collection blank. Click **Compare**. Repeating comparison resets the choices.
5. Download your collection. On a copy, edit `request.url.variable`, `request.url.query` or `request.body.raw`. Preserve `request.description`. Next time supply the new spec and this edited copy together. Keep your originals.

## What gets matched

Each generated description stores the operation ID, template path and original example values. This enables a three-way comparison of the baseline, the local copy and the incoming spec. A unique operation ID follows a move. The same method and exact path can match a renamed or missing ID. Duplicate incoming IDs, multiple possible old requests or competing matches block export. Correct the inputs or explicitly skip all conflicting imports and keep the affected local requests. Moving and renaming together produces separate added and old-only entries.

**Smart merge** keeps edited named parameters and the entire modified JSON body. An explicitly deleted query key stays deleted. **Prefer local** prioritizes existing examples and incorporates new keys. **Prefer spec** replaces examples with the incoming set. Per-request choices override the global strategy. Changed path templates use only their current placeholder names. A removed query or body retained from a local edit may no longer be valid for the new API. Check the result before use.

## Format boundaries

- OpenAPI 3.0.x and 3.1.x, UTF-8 JSON with `paths`. Reads GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS and TRACE. No YAML, Swagger 2, callbacks, webhooks or full specification validation.
- Path-level and operation-level path/query parameters are combined by location and name. Operation values win. Simple variables use Postman colon syntax. Values become strings, with objects and arrays encoded as JSON text. Complex serialization styles and repeated query keys are outside scope.
- One `application/json` body or the first `application/*+json` alternative. Takes explicit example, first named inline value or simple schema sample. Schema fallback covers example, default, first examples/enum member, basic objects, arrays and primitives. Explicit false, zero, null and empty values survive. Unsupported request media stop the import. Composition, discriminators and validation constraints are outside scope.
- Document-local object references with URI decoding and JSON Pointer escapes are supported. Cycles, dangling pointers, nonlocal `$ref` and selected external examples are refused. Reference siblings are ignored. No resources are fetched.
- A compatible base has an item array, object requests and raw JSON bodies if present. Folders are flattened. Structured path and query fields take precedence over raw URL text. Disabled or duplicate URL parameters are rejected. Without the baseline, matching relies on the route and existing examples count as local. Saved responses, custom request names, original hosts, scripts, authentication, user headers and collection variables are outside the merge.
- Limit 8 MiB per file and output collection, 1,000 operations per side and in the output. Depth, reference expansion and identifier limits also apply. Split large inputs into related groups.

## Local data and CLI

Use **only synthetic inputs**. Credential-like fields and suspicious strings are masked or refused by heuristics. This cannot recognize every secret. Values and baselines appear in exports and reports. The generated host is `https://example.invalid`. Nothing is sent, no input scripts run, and no files are automatically uploaded. Only a manually chosen language is remembered locally. English is the default, with Simplified Chinese available even when storage fails. User inputs stay in memory until the page is closed or reloaded.

For Node.js 20+ with no runtime packages, use the extracted Adapter folder or the included `adapter` directory. The CLI reads the selected files and writes JSON to standard output or a new file. For language memory it uses a local preference beside the script. See [CLI instructions](adapter/README.md) for plan options. Plans are intended for the same inputs and have no input fingerprint.

```sh
node adapter/main.cjs --demo --report
node adapter/main.cjs --spec api.json --base edited.json --plan plan.json --out updated.json
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
```

The build recreates the standalone HTML from `web/`, `icon.svg` and shared adapter modules. Browser tests require Playwright and installed desktop browser channels. See [testing](docs/testing.md) and [compatibility](RIGHTS.md).
