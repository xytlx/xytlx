# LXRoutinePlover

Plan recurring team duties, find missing cover and overlapping assignments, and take an offline calendar or roster to your next handoff.

[简体中文](README.zh-CN.md) · Version 0.1.0 · [MIT](LICENSE)

![Week view showing named assignments, cover and review flags](docs/preview.png)

## Start in a desktop browser

1. Double-click **LXRoutinePlover.html** in a recent Chrome or Edge. This file works on its own. No sign-in, installation, browser permissions or server is needed. English is the default. **简体中文** switches language without replacing your draft.
2. Try **Review** in the fictional sample. Select an overlap to see the other duty, then choose **Change this duty** and enter a different name. Leave the name blank to skip the occurrence. Undo is available for the last 12 changes in this session.
3. Click **Sample plan → New blank plan**, confirm, then click the date range to choose your window. **Add routine** sets an ID, name, owner, backup, same-day hours and weekdays. Use a distinct name per person. Click the routine name to edit it.
4. Use **Changes** for leave, transfers or single-day exceptions. **Import** appends UTF-8 changes from a local file or pasted text. A full JSON plan opens separately after confirmation. The old plan remains if validation fails.
5. Check **Week**, **Agenda** and **Review**. **Export** downloads an ICS calendar, CSV duty roster or editable JSON plan. Keep a JSON copy before leaving. Use the plan menu → **Open plan** to restore it. Alt+/ finds visible actions, Enter focuses the match, Esc returns.

## Schedule rules

- A planning window includes both ends, up to 366 days in 1900–2099. Long windows page in seven-day blocks. For a single week the arrows shift the range. Counts, Review and exports cover the entire selected window. Up to 100 routines, 500 entries of each change type and 5,000 occurrences. Split larger plans.
- Repeat every 1–12 weeks on selected weekdays. For longer intervals, supply a first date. Its Monday starts the first cycle. The task's optional first and last dates restrict the schedule. End must be later than start on the same day. No overnight shifts or time-zone conversions.
- Handoffs apply from the effective date. The outgoing name must match the current owner. A mismatch or blank successor leaves ownership open and marks a gap on subsequent duties. Correct the record or use a new handoff with an empty outgoing name to resume. A one-day assignment takes precedence for that occurrence. An exception with no owner skips it. Exceptions outside the recurrence do not add duties.
- Exact names link records. Full-day leave or a missing assignee triggers the designated backup unless also away. A duty with no available person is unassigned. The planner flags both duties if one person has overlapping hours. Adjacent intervals are allowed. Cover does not clear a broken handoff. Review counts duties once even when they have several flags.
- Example changes file for the built-in sample, starting after its first week. Extend the date range to see these changes. Keep the header, use the task ID shown under Routines, and quote names containing commas. The person column names the outgoing owner for a handoff. Duplicate transfers on the same date for one routine are rejected.

```csv
type,task,date,person,until,to
leave,,2027-01-11,Mira,2027-01-12,
handoff,digest,2027-01-13,Mira,,Jin
```

Changes JSON accepts `leave` and `handoffs` arrays as in the [adapter example](adapter/README.md). Local files are limited to 1 MiB, changes text to 524,288 UTF-16 units. For a malformed file, check the header, names, task IDs and ISO dates, then retry. Keep originals.

## Sharing and privacy

Only the explicit language choice uses local storage. The plan lives in memory. Downloads contain names. JSON includes leave dates. Keep private copies and check recipients. ICS uses floating local clock times and tentative status for flagged duties. Import into a dedicated calendar for a team sharing one time zone. This is a snapshot. Re-import behavior varies by client. Newly created plans have distinct calendar IDs. CSV quotes fields and prefixes formula-like text with an apostrophe. Use JSON to preserve source text.

The app never connects, executes tasks, sends invitations, transfers account access or syncs files. For optional local MCP stdio, extract **LXRoutinePlover-Adapter.zip** and follow [the setup guide](adapter/README.md) with Node.js 22+. A host application has its own data policies.

## Source

Extract **LXRoutinePlover-Source.zip**. From its project folder use `node build.cjs` and `node --test tests/core.cjs tests/adapter.cjs`. See [testing](docs/testing.md) and [rights](RIGHTS.md). To revert, reopen a saved JSON copy in the same version. This is the initial release.
