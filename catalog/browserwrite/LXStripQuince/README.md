# LXStripQuince 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Review tracking parameters one at a time and copy a share link you have checked. Each occurrence is independent, even if two fields have the same name.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [License](LICENSE)

![The English workspace compares the original link, parameter choices and copy preview](docs/preview.png)

## Start with the offline file

1. Double-click **LXStripQuince.html** in desktop Chrome or Edge. The first screen contains three labeled examples. Choose **Next example** to explore them or **Paste links** to enter your own, one per line.
2. Compare the original with **Share preview**. The highlighted fields are marked for removal. Click any row or press Space on it to switch between Keep and Remove. **Reset choices** restores this link's suggestions.
3. Tick **I’ve checked this link**, then **Copy link**. A change clears that link's confirmation. If clipboard access fails, the preview is selected for Ctrl+C or ⌘C.
4. For batches, select each link in **Link list**. **Export checked links (.txt)** downloads only checked results, in input order, one per line as UTF-8. Look in your browser's downloads. **Edit links** shows the original inputs. Replacing the list resets all choices and requires confirmation.

Example input `https://example.org/a?x=1&utm_source=letter&x=2#top` previews as `https://example.org/a?x=1&x=2#top`. Restore the middle row to keep the source.

## Use the current tab instead

1. Extract **LXStripQuince-Extension.zip** to a folder you can keep. Open `chrome://extensions/` or `edge://extensions/` on desktop.
2. Enable **Developer mode**, select **Load unpacked**, then choose the folder containing **manifest.json**. You may pin LXStripQuince to the toolbar. Managed browsers may prohibit unpacked extensions.
3. On a regular HTTP or HTTPS page, click **LXStripQuince** from the toolbar's extensions menu. Review the snapshot, confirm it and click **Copy link**. Opening the popup again reads the current address afresh. The popup does not follow subsequent navigation. Close it to discard its work.
4. For unavailable pages, switch to a regular public page and click again. Use the offline file for links you paste yourself. To remove the extension, select **Remove** in the extensions manager. Keep the extracted folder until removal.

The only manifest permission, **activeTab**, temporarily allows access to the current URL when you invoke the toolbar action. No persistent site access, tab inventory, background worker, content script or clipboard-reading permission is requested. The popup asks the browser for the active tab in this window. It never reads page text, follows links, changes traffic or rewrites the address bar. Clipboard writes use your click.

## Limits and privacy

- Both tools work locally without a server, account or runtime installation. English is the initial and fallback language. Select **简体中文** or **English** without changing any URL. Only the explicit language preference is saved when local storage works. The file and the extension have separate storage. No links are saved by the tool. Copies and downloaded files remain under your control.
- Use public HTTP(S) links only. Up to 50 nonblank lines and 410,000 UTF-16 units per batch, 8,192 per address and 256 ampersand-separated fields per address. Avoid whitespace and malformed escapes. Recognized credentials, sign-in, signature or expiry markers block output. These checks can miss private links or block harmless ones. Never paste secrets.
- The default suggestions cover specific UTM fields and common click IDs, including gclid, fbclid and msclkid. Names such as ref, si and unrecognized utm_ fields are retained by default. Check every choice. Removing a field can break a link or change attribution. This does not guarantee anonymity or remove tracking in paths, fragments or nested links.
- Surviving fields keep their literal order, repeats, empty values, percent escapes and plus signs. The input fragment is untouched. The extension starts with the URL supplied by the browser, which may already be normalized or redirected. This is a share-time review tool. There is no automatic keyboard filtering, right-click service or bookmark integration.

## Source and checks

Extract **LXStripQuince-Source.zip** for source, tests and documentation. **SHA256SUMS.txt** contains checksums for the three downloads. With Node.js 20 or newer, run `node build.cjs` in the extracted project root to recreate the offline HTML using built-in modules. Run `node --test tests/core.cjs` for dependency-free tests. The [browser test guide](docs/testing.md) covers optional development tools. This first release has no data migration. Keep your previous files when testing a later version.

Tested on Windows 11 with desktop Chrome and Edge. macOS was not tested. See [RIGHTS.md](RIGHTS.md) for independent compatibility and licensing.
