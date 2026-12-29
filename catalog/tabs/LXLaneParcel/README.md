# LXLaneParcel

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Preview the exact order of selected tabs, append them to an existing window and undo the last move if both tab strips still match.

[简体中文](README.zh-CN.md) · Version 0.1.1 · MIT

![Practice workspace with two selected tabs](docs/preview.png)

## Try it without installing

Double-click **LXLaneParcel.html** in a desktop browser. The sample windows are independent of your open tabs. Click **Move 2 tabs**, then **Undo move**. Use **Practice scenario** to interrupt the second step or simulate a destination change. **Reset practice** returns to the sample. **Save checklist** downloads a UTF-8 text list for the selection or last exercise. Only fictional data is exported.

## Use real tabs

1. Extract **LXLaneParcel-Extension.zip** to a folder you will keep. From source, use the **extension** folder directly.
2. In a recent desktop Chrome or Edge, go to `chrome://extensions` or `edge://extensions`. Enable Developer mode, choose **Load unpacked**, and select the folder containing **manifest.json**. A managed browser may disallow this.
3. Open at least two regular windows in the same profile. In the Extensions menu, click **LXLaneParcel**. Keep the separate panel open. The window you launched from is the initial source when available.
4. Check the two lists. Choose pages on the left and verify the numbered preview on the right. **Move** appends in source order, even when you check pages in reverse. **Undo move** restores prior positions while the same pair still matches. A new move replaces the undo record. Closing or reloading the panel drops the record.

## Safeguards and limits

Only HTTP(S) pages are candidates. Private and nonstandard windows, pinned tabs, grouped tabs, reported split views, pending navigations, browser pages, local files and recognized browser store pages are excluded from moves. Leave at least one tab behind. No tab or window is deliberately closed. Browser focus, highlighting and page loading are browser-controlled.

Before and after each individual move, the tool compares both ordered lists by tab ID, location and protection state. If a step fails with no layout conflict, it attempts to roll back verified moves. Use **Resume undo** after a partial recovery. On a conflict, inspect both windows and choose **Refresh windows**. The extension never forces an old layout onto a different one. Browser reads and moves are separate calls. Simultaneous edits, closing the panel, or a browser interruption can leave a partial result. Avoid dragging, navigating or closing pages during the operation.

## Privacy and language

The only requested permission, `tabs`, exposes titles and URLs across open tabs for previews, page eligibility and change detection. The extension reads regular windows when the panel opens, refreshes or checks a move. It has no host permissions, content scripts, account, analytics, server or external assets. Tab data and undo are in memory. Only an explicit language choice is stored locally, separately for extension and practice. English is the default. Switch to 简体中文 at any time. If storage is blocked the choice applies to the current page.

## Source and verification

No runtime packages or build step are required to use the tools. Node.js 20+ with built-in modules can rebuild the standalone file with `node build.cjs` and run `node --test tests/core.cjs`. See [test instructions and coverage](docs/testing.md) for isolated browser checks and [rights](RIGHTS.md) for compatibility details.

To remove the extension, use the browser's Extensions page. To update, keep a copy of the old folder and reload the new files after finishing any move. There is no stored tab history to migrate.
