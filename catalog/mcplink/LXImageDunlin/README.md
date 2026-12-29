# LXImageDunlin

Recover the original images embedded in recorded MCP tool results. Browse a numbered filmstrip, save individual files or take a ZIP with a source-order manifest. A separate local MCP server can return selected images to a client.

[简体中文](README.zh-CN.md) · Version 0.1.0 · MIT

![Image lightbox with five sample images](docs/preview.png)

## Start offline

1. Double-click **LXImageDunlin.html** in a recent desktop Chrome or Edge browser. No installation or account is needed. The five generated images are labeled **Sample**.
2. Choose **Open file** or drop a UTF-8 JSON or JSONL file. For text, choose **Paste JSON**, paste a tools/call result and click **Extract images**. Try the tiny example below. Import replaces the current view. The input file stays untouched.
3. Select a thumbnail or press ← and →. Use + and − to zoom, scroll to pan, or click **Fit**. The expand button opens a larger view. Press Esc to return. **Review issues** explains rejected records. You can reopen Paste JSON to correct the draft.
4. **Save image** downloads the selected file without re-encoding. **Save all as ZIP** includes valid images and manifest.json. **Export manifest** saves just the report. Check your browser’s download location and prompts. The trash button clears results and the draft.
5. Alt + / searches available actions. Enter focuses the match and Esc cancels. Switch between English and Simplified Chinese in the header. First use and invalid preferences default to English. Only an explicit language choice is stored locally. If storage is unavailable the choice lasts for the session.

```json
{"content":[{"type":"image","mimeType":"image/png","data":"iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAHUlEQVR4nGNQ9cqfsvMes4Yvw/Q9D9m0A0pn7QcAS9oIBTHIse4AAAAASUVORK5CYII="}]}
```

## Inputs and limits

Use a result containing content, a response containing result.content, a JSON array of either, or one such object per nonblank JSONL line. Text, nested arbitrary logs, resource references and URLs are never searched for images. Only type=image blocks containing data and mimeType are candidates.

| Limit | Value |
| --- | --- |
| UTF-8 input | 16 MiB, 4,096 records, 100 image candidates |
| Decoded file | 8 MiB, 8,192 px per side, 16 million pixels |
| Scan budget | 48 million inspected pixels, including valid dimensions of files rejected later |
| Formats | Static PNG, JPEG and WebP with canonical padded standard base64 and matching MIME |

Use image/png, image/jpeg or image/webp without parameters. Remove whitespace and data URL prefixes. SVG, animation and other image types are unsupported. Some unusual encodings may be rejected. The shared engine checks signatures, container structure and dimensions, plus PNG checksums and inflated row layout. The page also requires browser decoding. JPEG and WebP checks in the adapter are structural. Inspect the output before relying on it. A reference alone cannot restore missing bytes.

Numbering starts at 1. A manifest entry gives the original image index including rejected slots, record, physical JSONL line when available, content block including text positions, file, MIME type, dimensions and byte size. A pretty-printed object or array has no physical record line. The on-screen content path uses zero-based array indices. Malformed JSONL lines appear under issues. The manifest excludes image payloads, input file names and unrelated text.

## Optional local MCP service

Extract **LXImageDunlin-Adapter.zip** together. In a local stdio client set command to `node` (Node.js 22+) and pass the absolute path of main.cjs as its sole argument. Reload the client. Call `dunlin_images` with source as a string to inspect the manifest. Repeat with the same source and indices such as [1,3] to replay selected image blocks. See [configuration, working example and errors](adapter/README.md). No npm install is required.

## Privacy and maintenance

The page reads only the files you select or drop and the text you supply. It requests no network or account permissions. Original files may include sensitive metadata. An MCP host may store or forward inputs or outputs. Use only authorized data and a trusted client. The tool cannot force another client to forward images to a model. Replace or remove the standalone file to upgrade or uninstall. Keep a previous copy for rollback.

Run `node build.cjs` to rebuild the page and `node --test tests/core.cjs tests/adapter.cjs` to check the engine and service. See [test instructions and coverage](docs/testing.md) and [rights](RIGHTS.md).
