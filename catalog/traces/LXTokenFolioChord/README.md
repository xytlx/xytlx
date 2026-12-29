# LXTokenFolioChord 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion. Model series use a seven-color categorical palette.


See which projects and models drove a change in token usage. Compare dates, inspect cache traffic and try your own rates directly in an offline browser tab. [简体中文](README.zh-CN.md)

**Double-click LXTokenFolioChord.html** in a recent desktop Chrome or Edge browser with JavaScript enabled. No server, account, extension or installation is required. If you have the source ZIP, extract it first. English opens by default. Switch to 简体中文 at the top right.

![Overview of synthetic token usage](docs/preview.png)

## First session

1. Try the sample. Use the chart legend to switch token categories, toggle the dashed comparison or inspect points with the arrow keys. Pick an active calendar day to focus it. Reset restores the starting dates and all models and projects in the selected time zone.
2. Choose **Import logs** and select all desired UTF-8 JSONL files in one batch. A successful batch replaces the current data and prices. If no event is usable the previous data stays. **Ledger** shows counts and up to 70 flagged line locations in file selection order. Mixed batches can contain skipped lines.
3. Set the time zone, project, model and both date ranges. Dates are inclusive. **Rates** recalculates immediately. **Export CSV** downloads UTF-8 rows grouped by period, day, source, project and model for both ranges. Overlapping dates can appear under both labels. Empty estimates indicate missing rates. Spreadsheet formula-like names receive a leading apostrophe in CSV.

The calendar shows a whole month under the project and model filters. Color intensity is relative to that month's maximum. The graph aligns the two ranges by elapsed day, groups long ranges into equal day steps and treats gaps as no recorded use. Percentage changes use whole-period totals, including for unequal lengths. A missing or zero comparison base has no percentage.

## What counts

Use one object per line. Timestamps need an ISO date, time including seconds and an explicit Z or numeric offset. The default grouping zone is UTC. The importer accepts years 1900–2199. Use full sessions in their original line order so metadata precedes events.

- **Claude Code** reads assistant records with `message.usage`. Ordinary input and output, cache reads and cache creation are separate. Monotone snapshots of one message count once at the largest observed usage. The identifier is `message.id` or, if absent, `requestId`. A fallback based on time, session, project, model and counts is approximate.
- **Codex** reads `session_meta`, `turn_context` and `event_msg` with `payload.type` equal to `token_count`, or a direct `token_count`. It reads `info.total_token_usage` and/or `info.last_token_usage`. Cached reads and reported cache writes are treated as parts of input. Reasoning is already in output. Unchanged totals are suppressed. The first snapshot uses the latest increment when available to avoid inheriting old history. Later snapshots use differences after intervening increments. A decrease starts a new baseline. Mixed decreases without a usable increment are flagged and skipped. Mismatches, incomplete identifiers and initial total-only snapshots may be approximate.
- **Portable JSONL** uses nonnegative integers and a string event ID unique within a session. Input excludes both cache categories. The following two lines are independent examples.

```jsonl
{"type":"usage","id":"a","timestamp":"2026-11-01T03:00:00Z","project":"Atlas","model":"A","input":120,"output":36,"read":20,"write":0}
{"type":"usage","id":"b","timestamp":"2026-11-02T08:00:00+08:00","project":"Atlas","model":"B","mode":"cumulative","session":"run-b","input":310,"output":50}
```

The default mode is `delta`. For `cumulative` use one stable session per counter stream, a new event ID per observation and a complete first snapshot. Keep the modes in separate streams. Optional read and write counts default to zero. Missing model or project names form unknown groups. For native logs the final working-directory component is the default project name. Equal folder names can merge. A conflicting duplicate keeps the first accepted record. Avoid combining a converted copy with its native source. There is no cross-format identity.

## Accuracy and privacy

Rates are USD per million tokens for ordinary input, output, cache read and cache write. For each event multiply each count by its rate, add the products and divide by one million. Zero is free. Any used category with a missing or invalid rate makes the corresponding estimate unknown. Prices start blank on import and use up to six decimal places from 0 through 1,000,000. Fictional prices are for the sample only. These estimates cannot establish official charges or plan consumption. They exclude tiers, subscriptions, taxes, cache lifetimes and special fees.

Selected files are decoded locally in memory. There is no automatic directory access, upload, telemetry or conversation storage. Only an explicit language choice is written to browser storage, where available. Reloading the tab or selecting Reload sample discards the batch and its rate edits. CSV files remain wherever you save them and contain model and project labels. Review them before sharing.

Supported limits per batch are 64 MiB, 150,000 unique candidate events, 500 models and 2,000 projects. Model and project fields are limited to 240 UTF-16 code units each. Large files can temporarily pause the page. Logs are version-dependent. Truncated histories, retries with no stable identity, absent metadata, restarts and unrecognized schemas can cause undercounts or overcounts. Only the listed shapes are supported. No provider API is queried.

## Source and testing

With Node.js 20 or later, run `node build.cjs` to rebuild the self-contained HTML from `src/` and `icon.svg`. Run `node --test tests/core.cjs` without third-party packages. See [browser test evidence and commands](docs/testing.md). Windows 11 desktop was tested. macOS was not tested. To upgrade or roll back, open the desired HTML copy and reselect your files.

[MIT license](LICENSE) · [Rights and independent compatibility](RIGHTS.md)
