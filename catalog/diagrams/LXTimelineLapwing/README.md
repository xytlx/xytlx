# LXTimelineLapwing

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Draw digital timing diagrams offline, compare two edges and pin the interval to your figure. Version 0.1.1 · [简体中文](README.zh-CN.md)

**Double-click LXTimelineLapwing.html** in a current desktop browser. The HTML runs on its own. No installation, server, account or internet connection is required. If the file opens in a text editor, use **Open with** and choose a browser.

![Seven editable signals with two cursors and a pinned interval](docs/preview.png)

## First edit

1. Drag across the example's DATA row with the pointer tool. Press **Enter**, type a label and apply. On digital rows, type **0**, **1**, **X** or **Z**. You can also choose a state tool and drag to paint.
2. Drag the A and B flags or click **Δt** to choose two signals and exact boundaries. **Link A & B** keeps a named measurement in place as you move the cursors.
3. Use **Save JSON** before closing. Choose **Open** to resume work from that download. **Export SVG** downloads a static figure for reports. The browser controls the download location.

## Drawing controls

- **New** starts empty. **Add signal** creates a digital row, bus or repeating clock. Click a signal name to change the name, color or length, regenerate a clock or delete the row. Click the diagram title to rename it.
- Each cell lasts one division. Set the division to 1–9999 ps, ns, µs or ms. The ruler starts at zero. The last boundary of an N-cell row is N. Shorter rows stop at their own ends. The value column shows the value at the selection endpoint across rows.
- A clock repeats integer high and low durations. Its generated cells are editable. X denotes unknown and Z high impedance. Other bus labels are literal text. Adjacent equal values form a single span.
- Select A or B in the readout and click a row in pointer mode. The edge buttons move that cursor to the previous or next value change on the selected row. Δt is the absolute boundary difference multiplied by the division. Click a saved link to edit or delete it. Trimming or deleting its endpoint also removes a link.
- Use **−**, **+**, the percentage or **Fit timeline** to change magnification. Very dense views abbreviate labels. Zoom in or double-click a cell for its full value. The SVG lays out the entire drawing independently of the view.

| In the focused grid | Action |
| --- | --- |
| Arrow keys, Home, End | Move by cell or signal, or go to either end |
| Shift + Left / Right | Extend a selection |
| 0, 1, X, Z / Enter | Set a state / open the value editor |
| A / B | Put a cursor at the cell's left boundary |
| [ / ] | Jump to the previous / next transition |
| Esc | Return to the pointer tool |
| Ctrl or ⌘ + Z / Shift + Z | Undo / redo |
| Ctrl or ⌘ + S | Save JSON |

## Scope and privacy

This editor draws digital states. It does no hardware simulation, timing verification, live capture or participant message sequencing. The example is synthetic. The editor accepts only its own version 1 JSON in UTF-8, up to 1 MiB. It supports 24 rows, 1–128 cells per row and 12 pinned intervals. Names, titles, bus labels and link labels are limited to 80, 96, 32 and 48 UTF-16 units respectively. An invalid file leaves the current diagram intact.

There is no automatic project storage. Undo covers up to 80 changes in the current tab, including loading a file or replacing a drawing. It ends when the page closes. Only files you select are read. No network calls, device access, telemetry or special permissions are required. Only an explicit language choice is stored locally when allowed. English is the default, including after an invalid preference. With storage disabled the switch still works for the session.

## Source and tests

The HTML is the complete application. The source ZIP includes the same file, source modules, documentation and tests. Use Node.js 20+ to rebuild from the extracted source root with `node build.cjs` and run `node --test tests/core.cjs`. Both use only built-in modules. Browser checks use an existing Playwright installation and existing desktop browsers. See [test evidence and commands](docs/testing.md). Windows 11 was tested. macOS has not been tested.

This is the first release. Keep the HTML and your saved JSON together if you need to restore this version. See [MIT license](LICENSE) and [rights](RIGHTS.md).
