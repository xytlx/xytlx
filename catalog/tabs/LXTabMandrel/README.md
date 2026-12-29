# LXTabMandrel 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Preview which open tabs match your domain rules, see the winning pattern and move the matches into native groups in one window after confirmation. Try the same rules offline before using them on real tabs.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Offline workspace with synthetic domains](docs/preview.png)

## Try it locally

Double-click **LXTabMandrel.html** in a recent desktop Chrome or Edge browser. No server, account or installation is needed. **Edit addresses** accepts one hostname or HTTP(S) URL per line, up to 500 lines and 100,000 characters. **Review changes** shows how five of the eight samples would be grouped. This file cannot inspect or move browser tabs. Reloading resets the address list.

## Organize real tabs

1. Extract **LXTabMandrel-Extension.zip** into a permanent folder. From a source checkout use the **extension** folder directly.
2. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing **manifest.json**. Managed browsers may prohibit this.
3. Click **LXTabMandrel** in the extensions menu of the window you want to organize. Keep the workspace in that window. Click **Add rule** or **Import** a rules file. The extension starts with no rules.
4. Choose **Scan window**. Check the matched patterns and skipped tabs. The result filters only change the display. **Review changes** always lists the entire proposed batch. Close it to cancel, or select **Confirm grouping** to apply.
5. Keep the workspace open for **Undo**. For changes to the tab list, scan again. A changed snapshot cancels the batch before the first move. Avoid moving or navigating tabs during grouping. Browser operations are sequential and can partially succeed.

## Rule examples

| Domain pattern | Action | Effect |
| --- | --- | --- |
| `*.atlas.test` | Research | Groups all descendants, including `a.b.atlas.test` |
| `private.atlas.test` | Exclude | Skips this exact host |
| `atlas.test` | Reading | Groups only the root domain |

- An exception wins over any assignment. Otherwise an exact host wins, followed by the longest wildcard suffix. Use a second exception for the descendants of an excluded host. A leading `*.` requires at least one extra label. There is no public-suffix list or path matching.
- Enter at least two DNS labels, without a scheme, port, credentials, path or IP address. The browser normalizes international names to ASCII for comparison. Case and a trailing dot are ignored. Verify unfamiliar international names before grouping. Duplicate and conflicting normalized patterns are rejected.
- Group names are case-sensitive, up to 48 UTF-16 units. A unique existing name is reused. Multiple target groups with the same name, shared groups reported by the browser, pinned tabs, pending navigations, unsupported addresses and browser store hosts are skipped. Tabs already in place stay there.
- **Undo** attempts to restore membership for the last batch only. Closing or reloading the workspace loses this record. Closed, re-grouped, pinned, moved or changed-host tabs may be skipped. Empty groups can disappear. Recreated groups can have new IDs. Tab order and all group metadata cannot be guaranteed.

## Data and permissions

Only user rules and the explicit language preference are saved in local storage, separately for the file and extension. New and invalid preferences use English. Switch to 简体中文 at any time. Storage can be blocked or tied to the file location. Export before closing if storage is unavailable. **Export** creates a local version 1 JSON file containing only rules. **Import** validates the whole file before offering to replace your current rules. Keep a backup. Limits are 500 rules and 1 MiB for imports.

The extension requests **tabs** to obtain URLs for matching in the current window and **tabGroups** to inspect and label groups. The tabs permission is broader than one site and can cause a browser warning about browsing history. The tool processes hostnames and grouping metadata on request, keeps its preview and undo information in memory and does not log browsing history. It does not read cookies or page contents, inject code, monitor browsing or send data. Browser history and any browser sync settings remain under the browser's control. Groups do not isolate sessions or accounts. Private browsing is disabled for the extension.

## Source and checks

**LXTabMandrel-Source.zip** contains the source, tests, artwork and license. **SHA256SUMS.txt** lists the three deliverable hashes. With Node.js 20 or newer, run `node build.cjs` to rebuild the self-contained HTML from the extension files using only built-in modules. Run `node --test tests/core.cjs` without additional packages. Browser integration tests require separate test tools listed in [testing](docs/testing.md). There are no runtime dependencies.

To remove the extension, export rules if needed and use **Remove** in the browser's extensions page. Existing native tab groups remain. To restore a previous installation, load the retained folder and import its compatible backup.

[MIT](LICENSE) © 2026 xytlx
