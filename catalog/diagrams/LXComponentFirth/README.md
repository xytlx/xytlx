# LXComponentFirth

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Draw software components and trace a missing or incompatible interface to its ports, entirely offline. This editor keeps the diagram and its consistency checks together in one HTML file.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![The example shows two clients calling an order service with payment and stock interfaces.](docs/preview.png)

## Open and try it

1. Double-click **LXComponentFirth.html** in a current desktop browser with JavaScript enabled. No server, installation, account or administrator permission is needed. Use English or 简体中文 in the top bar.
2. In the example select **IPayment** on **Order service** and change the interface to **IPaymentV2**. Open **Checks**, follow the mismatch to the connection, then use **Undo** to restore the match.
3. Use **Save JSON** to keep an editable copy. **Open JSON** loads it later. **Export SVG** downloads a static drawing for a document. Browser download settings determine where files go.

## Build a diagram

- Choose **New** or edit the example. Change the diagram title in the header. Add containers, then add components and choose their container in **Properties**. Select a component by its title.
- **Add port** opens a named port with one interface. Choose **Required** for a caller or **Provided** for a provider. **Connect** lets you select two ports on the canvas or pick endpoints from lists. An existing connection has an optional label and description. Select the line, label or **Outline** entry to edit it.
- A required port expects one provider. Providers may serve many callers or remain unused. Interface names must match exactly after trimming surrounding spaces. Duplicate names ignore case within the component list, container list or a single component's port list. Checks also flag missing endpoints, invalid directions and duplicate wires.
- **Auto layout** orders callers before providers when possible. The arrows in Properties move containers, sibling components and ports in their lists. Ungrouped components follow containers. Zoom in for dense diagrams. Long labels may shorten on the canvas. Inspect full text in Properties.
- Tab reaches the canvas. Arrow keys move focus between objects. Enter selects one for editing. Esc cancels connecting. Outside text fields, Ctrl/⌘ + Z undoes and Ctrl/⌘ + Shift + Z redoes. The editor keeps up to 80 undo steps in memory. Removing a port or component removes attached wires. Removing a container keeps its components.

## Files, privacy and limits

The application only reads a JSON file you select. It makes no network requests and does no service discovery. It stores only an explicit language choice in browser local storage. If that storage is blocked, switching still works until reload. English is the default. **Save before closing** and verify the download. Reloading starts the example. A malformed project leaves the current work intact. Opening another diagram, starting over and loading the example can be undone in the current session.

Only this editor's version 1 JSON format is supported. It contains a title and four lists of groups, nodes, ports and links with stable IDs. Use UTF-8 files up to 2 MB, with at most 12 containers, 60 components, 240 ports and 300 links. Names and interface fields are limited to 80 UTF-16 units, descriptions to 500. SVG includes user labels and descriptions in the file, including tooltips, so inspect it before sharing. Missing endpoints cannot be drawn. In dense graphs some routes can overlap and some line labels may be hidden. One container level and ordered placement are supported. This is a design aid without full UML semantics or runtime verification.

## Build and test

From the source root with Node.js 24, run `node build.cjs` to rebuild `LXComponentFirth.html` from `src/` and `icon.svg` using built-ins only. Run `node --test tests/core.cjs` without installing dependencies. With Playwright and the target browser already available, run `node tests/browser.cjs "LXComponentFirth.html" msedge` or replace `msedge` with `chrome`. See [test evidence](docs/testing.md) and [rights](RIGHTS.md).
