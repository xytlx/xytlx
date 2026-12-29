# LXIssueTamarack

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Combine issues from several repositories into one release, check conflicting milestone dates and see exactly what remains open. Double-click **LXIssueTamarack.html** to work offline.

[简体中文](README.zh-CN.md) · [CLI and MCP](adapter/README.md) · [Test evidence](docs/testing.md)

![Release board with four synthetic repositories](docs/preview.png)

## First release • 0.1.1

Use the HTML file alone in a modern desktop browser with JavaScript enabled. No installation, token, server or extension is needed. The optional Adapter ZIP is for Node.js clients. The Source ZIP includes the build and tests. Check downloaded files against SHA256SUMS.txt.

1. The labeled sample has 8 open issues out of 32. Click a repository lane to see its remaining issues. Click an issue title to inspect its snapshots.
2. Choose **Import data** and paste the following CSV or choose local files. Select **Import**. The result has two issues, one remaining and a date mismatch.
3. Open **Edit scope**, name your release, set a target date and select milestones. The preview updates before you apply. Use + in **Outside scope** for a single issue, or − to remove one. Clear individual overrides in the scope dialog to use milestone membership again.
4. **Export** saves a Markdown checklist or a portable JSON workspace. Filters only change the list. Exports cover the whole release. Import the saved JSON alone to resume. Save before closing or replacing a workspace.

```csv
repo,number,title,state,milestone,milestone_due
pine/api,7,Retry upload,open,API v3,2027-01-12
pine/ui,7,Focus ring,closed,Winter,2027-01-14
```

## Files and counting rules

- Provide UTF-8 CSV with a header or GitHub issue and milestone JSON arrays. The four required issue fields are `repo`, `number`, `title` and `state`. JSON can supply `repository_url`, `html_url`, `url` or a repository object with `nameWithOwner` or `full_name`. For rows without a repository, enter a default owner/name. Import one repository per batch when using defaults. A wrapper `{"repo":"pine/ui","issues":[...],"milestones":[...]}` also works.
- Use `open` or `closed`. An explicit `reopened` state also counts as open. Use `type=pr` for pull requests. REST `pull_request` objects are detected. PRs appear separately across the input and never count toward the issue denominator. A milestone can be a title or an object with a title and optional `due_on`. Supply CSV milestone rows with `type=milestone`, repo, title and optional due_on. Standalone REST milestones are recognized by their counts or URL. Use the milestones wrapper for minimal objects.
- Repositories are lowercased for matching. Milestones use the exact title within a repository. A renamed milestone has a new identity. Duplicate issues use the newest `updated_at` or `updatedAt` timestamp, then the last row on ties. Dated rows win over undated ones. Dates use YYYY-MM-DD or ISO timestamps with timezone, compared in UTC. The issue's `due` or `due_on` takes precedence, then its embedded milestone date or `milestone_due`, then a unique linked date and finally the target date. Multiple milestone or target dates produce a warning. Resolve conflicting source dates in your export. A warning alone does not change counts.
- Fresh batches select every available milestone. Without milestones all issues are initially included. Otherwise unassigned issues start outside scope. Appending retains existing selections and overrides. Review new milestones manually. Missing rows in a later snapshot do not delete earlier issues. For a complete replacement, choose Replace and confirm. The date of an observed transition is the observation time. Changes show daily closures, reopens and their net effect only for observed state changes in the current scope. A single snapshot cannot establish a trend.
- Import complete open and closed issue lists for meaningful percentages. Counts in milestone metadata cannot identify missing rows. A zero denominator has no percentage. Rounding never shows 100% while issues remain. Progress reports issue closure, not release readiness.
- One target per workspace. Up to 100 files per import, 4 MiB per batch and normalized workspace, 10,000 records, 200 repositories and 1,000 milestone groups. Limits on title, milestone and target name are 512, 180 and 120 UTF-16 code units. JSON exports retain normalized fields and mapping, excluding unknown fields and issue bodies. Keep your original exports.

## Optional assistant and terminal

Extract LXIssueTamarack-Adapter.zip. Use Node.js 20+. For a local MCP stdio server, set command `node` and supply the absolute path to `main.cjs` as one argument. In a source checkout use `node adapter/main.cjs`. Add `--lang zh-CN` for Chinese prompts. Send inline text as `data`. To test manually, send the following lines in order and wait for initialization before the second line.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"release_progress","arguments":{"data":"repo,number,title,state,milestone,milestone_due\npine/api,7,Retry upload,open,API v3,2027-01-12\npine/ui,7,Focus ring,closed,Winter,2027-01-14"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"release_gaps","arguments":{"data":"repo,number,title,state,milestone,milestone_due\npine/api,7,Retry upload,open,API v3,2027-01-12\npine/ui,7,Focus ring,closed,Winter,2027-01-14"}}}
```

Expected results in `content[0].text` are 50% closed with a date conflict and a single remaining `pine/api#7`. For CLI mode pipe the CSV to `node adapter/main.cjs --cli --gaps`. See [the adapter guide](adapter/README.md).

## Privacy and verification

The HTML processes selected files in memory and downloads only requested exports. It stores only an explicit language preference when browser storage is available. Default and invalid preferences use English. The Node adapter uses standard streams only. Neither component fetches repositories, writes issues, requests credentials nor sends telemetry. Review exported content and your assistant's privacy settings before sharing.

Run `node build.cjs` from the source root to rebuild the standalone HTML from web/, icon.svg and adapter/core.cjs. Run `node --test tests/core.cjs tests/adapter.cjs` for dependency-free checks. Browser tests require separate local Playwright and desktop browsers. See [testing](docs/testing.md). Version 0.1.1 is the first release. Preserve original files and a JSON backup before changing versions. MIT © 2026 xytlx.
