# LXWirePetal 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Encode small Protocol Buffers messages from JSON, open local binary payloads, and match each field to its tag and exact byte range. Double-click **LXWirePetal.html** in a recent desktop browser. Everything runs offline in one file.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md) · [MIT](LICENSE)

![Telemetry decoded into a byte strip and field table](docs/preview.png)

## Try it

1. Open **Examples → Counter**. The value 150 in field 1 gives `08 96 01`. Select the field name to highlight the three bytes. The underline marks the tag.
2. Change the JSON value to 1, choose **Encode**, then **Download .bin**. The resulting file contains `08 01`.
3. Keep the same definition and root. **Import .bin** opens a picker and decodes the selected file. Alternatively use **Edit hex**, enter byte pairs with optional spaces, and select **Decode**. An empty message is valid.

Encode replaces hex. Decode replaces JSON. Undo restores the inputs before the last conversion, example load or formatting action. Save your work before closing the tab. The faceted strip represents the top-level fields on the current byte page. Select a byte to find its innermost field. The table uses decimal offsets starting at zero with both ends included. Dashed borders mark lengths. Tab to a field and press Enter to inspect it, then Escape to clear selection.

## Compatibility

Use a matching schema for **one raw message**. A valid decode cannot establish that the chosen schema is correct. A type mismatch, truncation or unsupported declaration stops conversion. Check the field type, root and reported position before retrying.

- Start with `syntax = "proto3";`. An optional package declaration is accepted. Use local message names, nested declarations or relative dotted names. Select the root explicitly when several messages exist. ASCII identifiers start with a letter and have up to 64 characters. Use decimal field numbers.
- Use exact field names as JSON keys. Supported values include `string`, standard padded Base64 for `bytes`, JSON booleans, finite `float` and `double`, and nested objects. Floating-point values follow IEEE rounding. Maps, enums, imports, descriptors, services, oneof, optional, other options, well-known type mappings, RPC and framed streams are outside this subset.
- For int, uint, sint, fixed and sfixed, use integer literals without exponents for 32 bits and canonical quoted decimal strings for 64 bits, e.g. `"18446744073709551615"`. Unknown JSON keys, duplicate keys and null are rejected.
- Use arrays for repeated fields. Numeric and boolean arrays default to packed. Set `[packed=false]` to emit individual entries. Both forms are accepted on read. Groups, non-minimal varints, invalid UTF-8 and bool values outside 0/1 are rejected.
- **Keep the original file if bytes matter.** Download immediately after decoding preserves the input. Unknown fields of wire types 0, 1, 2 and 5 appear in the table and are omitted from JSON. Re-encoding loses them, writes fields in declaration order and omits implicit scalar defaults. Duplicate singular scalars use the last value and singular messages merge. Repeated values concatenate.

## Limits and privacy

64 KiB raw, 16 message levels, 4,096 wire records and 16,384 field values. Schema limits are 65,536 characters, 128 messages and 1,024 declared fields. JSON has a 1,048,576 character limit, 34 levels and 32,768 values. Hex input including whitespace has a 262,144 character limit. Text counts use UTF-16 code units.

Use a current desktop browser with JavaScript, BigInt, TextEncoder and CSS container queries. No install, server, external assets or network access. File selection, downloads and copying require user action. If clipboard access is blocked, select and copy manually. The app starts in English. Only an explicit choice of English or 简体中文 is saved in local storage when available. File storage behavior varies by browser and file location. The app does not save messages. Your browser and OS manage downloads and clipboard history.

## Source

The HTML is ready to open after extracting the source ZIP. With Node.js 20+ run `node build.cjs` to regenerate it, then `node --test tests/core.cjs`. Neither command requires third-party packages. See [browser checks](docs/testing.md) for separate test tools. This initial release uses no persistent project format. Keep a previous HTML file when replacing a version.
