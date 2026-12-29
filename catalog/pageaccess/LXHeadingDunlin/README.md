# LXHeadingDunlin

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

Find a section on a long page, jump there and keep a copy of the complete
outline. Use the extension for a live web page or open the single HTML file
for your own notes. Both work locally without an account or runtime install.

![Offline reader showing a sample field journal and its navigable outline](docs/preview.png)

## Try it now

Double-click **LXHeadingDunlin.html** in a desktop browser. The first page
is a built-in sample. Type **sand** in **Find a heading** and press Enter.
Choose **Export outline**, select Markdown or Plain text, then **Copy** or
**Save file**. Search and folds never exclude rows from the export.

For your own material, choose **Paste text** or **Open file**. Review the
text, then select **Build outline**. For example, paste these four lines.

```text
# Trip log
## West bank
The path crosses the creek here.
### Field notes
```

The reader accepts UTF-8 plain text or Markdown up to 1 MiB, 20,000 lines,
500 headings and 2,000 UTF-16 units per heading. It recognizes # through
###### followed by whitespace, single-line setext headings and labels such
as H2: or H2 followed by a space. Fenced and four-space indented code is
excluded from the outline. It treats markup as text and never runs pasted
HTML. It is a heading reader with a limited Markdown syntax. Arbitrary
HTML, plain lines with no heading marks, nested Markdown containers, PDFs
and full Markdown rendering are outside its scope. Local headings have no
web links. Choosing **Sample** asks before replacing a personal document.
Keep your originals. Editing or importing never updates a source file.
Reloading or closing the window discards work.

## Use the extension on a web page

1. Extract **LXHeadingDunlin-Extension.zip** to a folder you can keep.
   Check that `manifest.json` is directly inside. In a source checkout,
   use the `extension` folder instead.
2. In desktop Chrome visit `chrome://extensions` or in Edge visit
   `edge://extensions`. Enable **Developer mode**, choose **Load unpacked**
   and select that folder. The **Install extension** button in the HTML
   reader illustrates these manual steps. Managed browsers can prohibit them.
3. On an ordinary HTTP or HTTPS document, select **LXHeadingDunlin** from
   the extensions menu or pin it and click its toolbar icon. The outline
   appears on the page. A second invocation removes it.
4. Select a title or use the arrows beside a parent to fold its children.
   Search reveals matches and their ancestors. Enter and Shift+Enter move
   through matches. With focus in the outline, Alt+Down and Alt+Up jump to
   the next and previous section. The current row follows page scrolling.
5. Use the side-switch button if the panel covers text. Minimize with the
   minus button, reopen with **Show contents** and remove it with ×.
   Loading new sections or changing a single-page route requires **Rescan
   headings**. For a restricted page, open a regular web article and retry.
   If the page has no headings, expand its sections or use the offline reader.
6. **Export outline** shows a preview. Web links start off. Opt in to include
   existing unique heading IDs on simple HTTP(S) addresses. Missing or
   duplicate IDs, credentialed URLs, query strings and common hash routes
   are omitted. No IDs are generated or written. Links are checked against
   the current document only. Review paths and titles before sharing.
   If copying is unavailable, select the preview and use Ctrl+C or ⌘C.
   Downloads use `outline.md` or `outline.txt` in your browser's download flow.

Use **English** or **简体中文** at any time. First use and invalid preferences
default to English. Controls and sample text change language. Your headings,
file names and source text stay as supplied. Only a deliberate language
choice persists, independently for the file and extension. With storage
blocked, the current interface still switches.

### Scope and privacy

Use a current desktop Chrome or Edge with Manifest V3 support. The extension
reads the main document's visible h1–h6 elements and explicit heading roles
with aria-level 1–6. Repeated titles remain distinct. Skipped levels attach
to the nearest shallower heading. It inspects at most 5,000 candidates,
keeps up to 500 headings and skips overlong labels. Extremely fragmented
titles may be incomplete. The visibility check uses layout, hidden and
editable state. Frames, shadow trees, canvas content, browser pages and
restricted sites are excluded. Unusual scrolling containers, sticky bars,
virtual lists and site styles can affect tracking or positioning. Like any
in-page interface, the panel shares the document with the site. Avoid typing
private material into a site's outline search.

| Permission | Purpose |
| --- | --- |
| `activeTab` | Temporary access after a toolbar action on this tab. |
| `scripting` | Run only bundled code in the main frame's isolated world and add the removable panel. |
| `storage` | Share the manually chosen language between the panel and restriction notice through local extension storage. |

There are no persistent host permissions, background workers, automatic
content scripts, analytics or uploads. No access to other tabs is required.
The offline file cannot inspect browser tabs. Copy and save happen on request.
Site scripts and the browser's own clipboard, downloads and history are
outside the tool's control.

To remove the extension use **Remove** on the extensions page and reload
open articles. For updates, keep a copy of your previous folder, load the
new folder and reload the article. To roll back, remove the new copy and
load your retained folder. Offline editions can be kept as separate files.

### Build and verify

The source archive is **LXHeadingDunlin-Source.zip**. With Node.js 20+
run `node build.cjs` in its extracted project folder to regenerate
`LXHeadingDunlin.html` from `reader/` and shared `extension/` modules.
There is no dependency installation for the build or core tests.
Run `node --test tests/core.cjs`. [Testing](docs/testing.md) covers
the optional Playwright browser checks and their limits. Use SHA256SUMS.txt
to compare the supplied files. See [rights](RIGHTS.md) before redistribution.
