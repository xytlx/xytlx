# LXEndpointCove

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find an operation, parameter or schema in a local OpenAPI 3 JSON file, even when the browser documentation has rendered only a few rows. The optional extension connects search results to the original page and highlights unique matches.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![A sample coastal API with a grouped index and operation details](docs/preview.png)

## Start offline

Double-click **LXEndpointCove.html** in a current desktop Chrome or Edge browser. No server or installation is required. Try `tide predictions` with the GET and Stations filters. **Show in sample** highlights one of the five rendered entries in the small, synthetic page. Search `/forecasts` to inspect an entry available only in the full sample specification.

Choose **Import JSON** to select a UTF-8 OpenAPI 3.x JSON file or paste its contents. Import replaces the current index only after successful parsing. The standalone file does not access other tabs.

## Use a live documentation tab

1. Extract **LXEndpointCove-Extension.zip** and keep the extracted folder.
2. Open `chrome://extensions` or `edge://extensions`. Enable Developer mode and click **Load unpacked**. Select the folder containing `manifest.json`. Your organization may restrict local extensions.
3. Visit a Swagger-style documentation page you are allowed to inspect. Once **LXEndpointCove** is enabled in the extension menu, click it once. The toolbar action becomes available after the click handler is registered. Keep the original tab open. A separate workspace opens for that document.
4. Choose **Import JSON** to supply the same API version. A page match requires every recognized operation to match its exact method and case-sensitive path, and each recognized model to have a corresponding name or unique title. Different visible version labels are rejected when both versions are available. Matching labels alone cannot prove that two documents are identical. With no recognized headings, JSON can be searched independently.
5. **Show on page** rechecks the original document and scrolls to a unique rendered target for a brief highlight. No controls are clicked. If a virtual list changes, scroll the source and select **Rescan page**. After navigation or reload, invoke the extension again. Close the workspace to discard the index. Remove the extension through the browser's extension manager before moving or deleting its folder.

## Search and boundaries

- Press `/` to focus search, Enter to focus a result, Escape to reset. Space-separated terms all have to occur across indexed fields. The method and tag selectors restrict operations. Groups use the first tag, while filters include all tags. **Schemas** and **Params** show named definitions. Select a linked model type to view its fields.
- **Copy anchor** copies a percent-encoded JSON Pointer fragment for a local item, or an existing safe element ID fragment for a page-only item. Use the displayed text if clipboard access is blocked. It never constructs a website deep link. JSON-only items have details without a jump button.
- The page reader targets top-frame Swagger-style operation summaries, tags, description labels, certain parameter metadata and model headings. Custom renderers, closed sections, embedded frames, shadow roots, protected pages and non-rendered entries may be unavailable. It never scans arbitrary page text, executes operations or guesses a specification URL.
- Accepts a single JSON document up to 16 MiB. It indexes paths, webhooks, inline callbacks, parameter metadata, request and response media, named schemas and nested property labels. It resolves local pointer references selectively and lists recursive model links without expanding them indefinitely. Remote references are never fetched. Unsupported references can leave partial details. This is a search tool, with no YAML conversion, schema validation or request runner. Limits include 10,000 rendered headings, 50,000 indexed items and complexity limits on depth and expanded data.
- **activeTab** permits temporary access after the toolbar action. **scripting** runs the documentation reader and temporary highlight on that document. No host permissions, persistent page scripts or remote assets. No input values, cookies, credentials, request history or page application state are queried. The site itself may respond to scrolling. Only use sanitized specifications. Free-text documentation is displayed literally and may itself contain sensitive material.
- English is the initial language. Only an explicit English or Simplified Chinese choice is saved locally when storage permits. The extension and offline file have separate storage contexts. Input, filenames, identifiers and source documentation retain their original language.

## Source and tests

From the extracted **LXEndpointCove-Source.zip** project folder, use Node.js 20+ and run `node build.cjs`. It inlines the same UI resources into `LXEndpointCove.html` using only Node built-ins. The `extension/` directory is directly loadable. Run `node --test tests/core.cjs`. Browser test prerequisites, exact commands and coverage are in [docs/testing.md](docs/testing.md). Verify the distributed files against `SHA256SUMS.txt` before use.

0.1.1 · [MIT](LICENSE) · Independent compatibility utility.
