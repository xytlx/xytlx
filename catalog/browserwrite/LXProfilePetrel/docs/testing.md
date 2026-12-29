# Testing LXProfilePetrel 0.1.0

## Recorded desktop checks

Run on Windows 11 (10.0.22631) on 2026-12-29. Node.js 24.22.3 and Playwright 1.62.1 were used for tests. The applications need neither at runtime.

| Browser | Standalone file | Unpacked MV3 |
| --- | --- | --- |
| Google Chrome 159.0.8154.113, Windows | Passed | Passed |
| Microsoft Edge 159.0.4402.78, Windows | Passed | Passed |
| macOS desktop | Not run | Not run |

Five built-in Node tests checked URL normalization and rejection, literal fields, lookup, backup validation and conflict handling. Both browsers ran offline in isolated profiles. The extension test loads the actual manifest with the browser debugging protocol and triggers the toolbar action on a synthetic page served by the test harness. It does not simulate the extension API, install into an existing profile or visit a real account.

- The four application runs covered English under a Chinese locale, switching with a draft and a search, remembering a choice, creating and editing a record, completion filters, actual JSON downloads, duplicate input, per-URL conflict decisions, a cancelled deletion, confirmed deletion and restoration.
- Standalone runs also verified keyboard action search, Esc and Enter, examples, invalid and overlong URLs, conflicting tabs, invalid locale fallback, inaccessible and damaged storage, long names, and a narrower desktop view.
- Extension runs checked the exact permission set, a second invocation with different tracking parameters, a separate query ID, an unusable token-bearing link, and absence of fixture content in exported data.
- Edge desktop visual viewport scaling at 1.25× and 2× verified keyboard focus on the note field. The Chinese action finder also focused the nickname field. These were browser emulation checks on Windows.
- A separate Chrome walkthrough transferred a downloaded backup from the HTML file into the extension and exported an edited record back for explicit replacement. A clean context confirmed separate storage. Ctrl+S was checked in the HTML editor.
- Windows Chrome screenshots at 1440 × 900 were reviewed in both languages. Desktop viewport widths of 720, 800, 960, 1024 and 1280 CSS pixels had no document-level horizontal overflow in the tested dark Chinese view. Automated axe-core checks of the English first view in light and dark themes returned no violations for tags wcag2a, wcag2aa, wcag21aa and wcag22aa. The audit library was injected only in a separate test context. These checks do not establish full accessibility conformance.

No live social site, mobile device, store distribution, macOS hardware or human usability study was tested.

## Repeat

Use the source root. Node 22+ is sufficient for the first two commands. The other commands need Playwright available to Node and installed desktop browsers that support the Extensions debugging domain. Use a writable temporary directory. The test harness creates its own browser profiles.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "./LXProfilePetrel.html" chrome
node tests/browser.cjs "./LXProfilePetrel.html" msedge
node tests/extension.cjs "./extension" chrome
node tests/extension.cjs "./extension" msedge
```

Replace the second argument after Node with the absolute path of the HTML file or the extracted extension directory to test a distribution. Verify that the rebuilt HTML matches the distributed file byte for byte.

## Manual walkthrough

1. In a fresh desktop browser, open the HTML file. Select an example, then select **New profile**. Enter `https://people.example.org/member?id=5&utm_source=test`, a nickname and a follow-up.
2. Switch languages and back. Save and reopen. Search for part of the follow-up. Try **Alt + /**, type “nickname” and press Enter. Esc should return focus when used inside the action finder.
3. Export. Mark the task done and save. Import the original backup and leave the replacement unchecked. Confirm that the completed task stays complete. Repeat with replacement checked and confirm that the task becomes pending.
4. Delete the entry, restore it by importing the file and inspect each field. Keep the backup private.
5. For the extension, use a public, non-sensitive test page you control. Click the toolbar action, add a note and save. Revisit the same URL with a different ordinary fragment and invoke again. Confirm the note is present. A different identity parameter should open a separate editor.
