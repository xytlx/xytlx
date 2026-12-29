# LXLanePalisade 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Map handoffs between teams, spot steps that cannot be reached and rehearse an order through a decision and parallel work. Everything runs locally in one desktop browser tab.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT](LICENSE)

![Order fulfillment open in the swimlane editor](docs/preview.png)

## Start

Double-click **LXLanePalisade.html** in a current desktop version of Edge or Chrome. No installation, server, account, browser extension or network access is required. First use is in English. Use the language buttons in the header to select English or 简体中文.

1. Choose **Start preview**, then **Next step** twice. At the stock decision choose **Yes**. Packing and invoicing enter the queue. After packing, the join waits for the invoice. Step back to try another choice, or exit and replay with **No**.
2. Select a shape to change its name, type or owner. Use **Lanes** to rename, reorder or add responsibilities. Move all steps out of a lane before removing it.
3. Use **New** for a blank diagram. Add a start, then **Add step** for each handoff. Check **Connect from** as you go. Use **Add route** to link existing steps. Click an outgoing route to change its target or guard, or to remove it.
4. Open **Checks** and select a finding. Missing starts or ends lead to the matching form. Other findings open the affected step. Editing resets the preview. Outside text fields, use Ctrl/Command + Z to undo and Ctrl/Command + Shift + Z to redo. Up to 100 edits are retained per session.
5. **Save JSON** before closing or refreshing the page. Use **Import** to reopen the file. **Export SVG** creates a static image without preview or selection marks.

## Exchange data

Use **Import** to paste or open UTF-8 text or saved JSON. Local text uses one pipe-separated record per line. Use the same step IDs in routes. IDs start with a Latin letter and allow up to 32 ASCII letters, digits, hyphens and underscores. Blank lines and lines beginning with # are skipped. A route's last field is an optional guard. A decision needs at least two routes, each with a guard.

```text
title | Counter pickup
lane | a | Customer
lane | b | Desk
step | s | start | a | Arrive
step | d | decision | b | Ready?
step | p | activity | b | Hand over
step | w | activity | a | Return later
step | z | end | a | Leave
route | s | d
route | d | p | Yes
route | d | w | No
route | p | z
route | w | z
```

The seven step types are `start`, `activity`, `decision`, `merge`, `fork`, `join` and `end`. Save JSON to keep literal pipes and surrounding spaces. The JSON object contains `title`, `lanes` (id, label), `nodes` (id, type, lane, label) and `edges` (from, to, guard). Only these fields are retained. Duplicate connections between the same ordered pair are rejected. Fix an import error in place or cancel to retain your diagram.

## Scope and privacy

- A preview starts at all starts, processes queued steps in order and never executes actions or evaluates conditions. A merge accepts each arrival. A join consumes one arrival from each incoming edge. A missing arrival can block completion. Checks use graph reachability. They cannot prove correctness of guard logic, timing or synchronization.
- Limits are 12 lanes, 100 steps, 200 routes, 500 preview steps and 250,000 bytes per input file. Titles and step names allow 80 UTF-16 units, lanes 40 and guards 48. Dense routes can cross. Captions may shorten in the drawing. Use the inspector for full labels and the zoom controls for larger diagrams.
- Files are read only when selected. Downloads go through the browser. No analytics or remote resources. Only the explicit language choice is stored locally when allowed. With blocked storage, a new session starts in English. Editing or importing preserves your own labels across language changes.
- The text format belongs to this app. There is no external diagram parser or workflow engine. Version 0.1.1 is the initial release. Keep earlier JSON copies to recover prior edits.

## Build and test

The source ZIP includes the ready-to-open HTML and its source files. From the extracted folder, Node.js 20+ can regenerate the HTML and run the core tests using built-in modules.

```sh
node build.cjs
node --test tests/core.cjs
```

The optional [desktop checks](docs/testing.md) use an existing Playwright setup. See [RIGHTS.md](RIGHTS.md) for redistribution notes.
