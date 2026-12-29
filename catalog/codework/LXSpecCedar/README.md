# LXSpecCedar 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare two VS Code extension manifests before updating. See which defaults changed, which shortcuts moved and what the extension now declares. Export the changes you care about in English or Simplified Chinese.

[简体中文](README.zh-CN.md)

## Start offline

1. Double-click **LXSpecCedar.html** in a recent desktop Chrome or Edge browser. Try the built-in example or choose **Open package.json** on each side. The baseline is on the left. The first selection clears both examples.
2. Alternatively, unpack each VSIX yourself and choose its folder. The folder must contain exactly one candidate at `package.json` or `extension/package.json`. Use the file button if the folder picker is unavailable or ambiguous. The second selection starts the comparison automatically.
3. Choose a category, search by name or value, and expand a row to inspect both declarations. Swap the versions to reverse the comparison. **Export Markdown** previews all matching changes, including rows beyond the display limit. Choose the report language, then copy or download the file. Browser download settings determine where it goes.

![Example comparison](docs/preview.png)

**User-facing only** shows commands, settings, keybindings and menus. The complete view also covers explicit activation events, engine requirements and the main and browser entries. The copy button beside Export uses the current interface language. When clipboard access fails, select the report and press Ctrl+C or ⌘C.

## How to interpret the results

- Object keys and declaration lists are compared without regard to order. Order within a setting's default array is retained. A pure list reorder can still affect priority. Use the comparison notes to flag possible issues.
- Settings are keyed by property. Group metadata and configuration defaults are separate records. Menus use location and command or submenu. A move between locations appears as removal and addition.
- Repeated records keep their multiplicity. Identical entries match first. Remaining shortcuts match by condition plus primary key, then condition, then primary key. Ambiguous leftovers pair by position. Verify these pairs manually.
- Extension IDs use publisher and name. A missing publisher limits identification. Versions are compared using major, minor, patch and prerelease precedence. Build metadata is ignored. Version changes alone do not count as declaration edits.
- The tool does not resolve localization files, implicit activation, effective shortcut priority, user overrides, bundled code, dependencies or runtime behavior. Matching declarations cannot establish safety. Consult the publisher's release notes for behavior changes.

## Privacy and input limits

No installation, server, remote resources, editor access or account is required. The page reads the selected manifest as data and never executes extension code. A folder selection lets the browser list the files under that folder. Only the selected manifest's contents are read. Select a single file to avoid directory enumeration. The tool never uploads manifests or edits them. Clear removes the comparison from view. Closing or reloading discards the session.

Only an explicit language choice is stored locally when available. English is the default. The language buttons preserve your current work. Copying writes to the clipboard and downloading creates a separate file. Check the report for sensitive text before sharing.

Use strict UTF-8 JSON with a name, version and extension fields. Each file is limited to 2 MiB, 10,000 declarations, 60 nesting levels and 100,000 JSON nodes. Record keys and contexts are limited to 2,048 UTF-16 units. The browser's JSON parser keeps the last duplicate object key and uses JavaScript numeric precision. This is a focused comparison, not a schema validator.

## Source and tests

**LXSpecCedar-Source.zip** contains the source and tests. **SHA256SUMS.txt** covers the HTML and ZIP. Retain the previous HTML to roll back. No project data migration is required.

From the extracted source root, use Node.js 20+ to run `node build.cjs` and `node --test tests/core.cjs`. The builder inlines the original scripts, styles, messages and icon using only Node built-ins. For browser tests see [test evidence](docs/testing.md). Windows desktop Chrome and Edge were tested. macOS was not tested.

[MIT license](LICENSE) · [Rights and compatibility](RIGHTS.md)
