# LXHeaderTwill

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


See which shared headers reach each synthetic API request, trace the winning rule through overlapping environments and export a reusable JSON copy without sending traffic.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

## Open and try

Double-click **LXHeaderTwill.html** in a modern desktop Edge or Chrome browser. The HTML is the entire app. JavaScript, local file selection and downloads must be available. No server, installation, account, administrator access or network is required.

1. In the sample, choose **List orders**. Expand **X-Region**. The group sets `{{zone}}` and the last enabled definition of `region` comes from Staging. The result is `eu-west-1`.
2. Move Staging above Defaults using its up arrow. The result becomes `us-east-1`. Choose **Changes** to see overrides and exclusions. **Variable priority** shows competing environment definitions.
3. Select a layer to edit names and rules. **Add header** adds a local rule. Open **Add multiple rows** for one `Header: value` or `NAME=value` per line. Append rows, then apply.
4. **Export → Collection copy** downloads the entire workspace with resolved headers. **Shared rules only** omits requests and their overrides. Check browser downloads. **Import JSON** reopens a copy or applies rules. **Undo** restores up to 15 previous edits, including replacements.

![The sample order request and its header sources](docs/preview.png)

## Build your own collection

Choose **New**, name the collection and edit the first request with the pencil. Use + beside Collection to add a group and + beside a group to add a request. Each group keeps at least one request. Edit an environment by its name. The switch enables it. Move it up or down to change priority.

- Headers merge by ASCII case-insensitive name, in collection → group → request order. The last enabled row wins, including duplicates within a layer. Set replaces a value, Disable leaves earlier rules in effect, and Exclude removes the field until a later Set. Disabled entries stay in the editable lists. Repeated fields are reduced to a single value.
- Variables are case-sensitive. The last enabled definition wins across environments from top to bottom. Use `{{region}}` inside values. Resolve missing variables, loops or excessive expansion before exporting a collection. All requests and enabled variables are checked, including unselected requests. A rules file can keep unresolved references for later use.
- Sensitive headers such as Authorization, Cookie and X-API-Key accept a single unbound reference like `{{ACCESS_TOKEN}}`, optionally prefixed by `Bearer ` or `Basic `. These references stay literal. Do not bind their names, even in disabled rows. Common sensitive variable names are rejected.

## Format and limits

Use only **synthetic** UTF-8 LXHeaderTwill/1 JSON. Export the sample as a template. The tool does not import other API client formats, scripts, bodies or live browser requests. A minimal collection follows.

```json
{
  "format": "LXHeaderTwill/1",
  "kind": "collection",
  "name": "Demo",
  "headers": [{"key":"X-Region","value":"{{region}}","disabled":false,"exclude":false}],
  "environments": [{"name":"Lab","disabled":false,"variables":[{"key":"region","value":"east","disabled":false}]}],
  "groups": [{"name":"Orders","headers":[],"requests":[{"name":"List","method":"GET","path":"/orders","headers":[]}]}]
}
```

A collection copy adds `resolved` arrays to requests. When hand-editing the JSON, remove those derived arrays first. Mismatched arrays, extra fields, controls, line breaks and invalid names are rejected. Importing a collection replaces the workspace. A `rules` file contains the same shared fields with no `requests`. Importing rules replaces collection headers and environments, replaces headers of exact-name groups and creates missing groups with one starter request. Other groups, the collection name and existing requests stay unchanged.

Files including exports are limited to 1 MiB. Up to 32 groups, 128 requests total, 16 environments and 100 rows per layer. Names allow 80 characters, HTTP field names 96, variable names 64, paths 256 and values 1024. Expansion is limited to 24 levels and 4096 characters. Paths begin with a single slash and exclude queries and fragments. Only GET, POST, PUT, PATCH, DELETE, HEAD and OPTIONS are supported.

## Privacy and recovery

Never enter real secrets, private collections or actual traffic. Validation cannot identify every secret. Exports include raw synthetic values, including disabled entries. Review them before sharing. No browser traffic is read, no HTTP calls are made and no input is run as code. Only files explicitly selected are read. Originals are left intact.

Work lives in memory. Export before closing or reloading. English is the default. English and Simplified Chinese can be switched without resetting edits. Only an explicit language choice is saved locally where available. Local-file storage behavior depends on browser settings. Keep backup copies before switching versions. This is the initial release.

## Source and verification

Extract **LXHeaderTwill-Source.zip** for development. Use Node.js 20+ from the extracted project directory. No build packages are needed. `node build.cjs` inlines the source files into **LXHeaderTwill.html**. `index.html` is a build template. Run `node --test tests/core.cjs` for the independent engine suite. [Test evidence and browser commands](docs/testing.md) · [Rights and scope](RIGHTS.md).

**SHA256SUMS.txt** lists the HTML and source archive. Compare the SHA-256 of the downloaded file with its entry to check for accidental changes.
