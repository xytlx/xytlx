# Testing LXProjectGraftlet 0.1.0

The tests use synthetic paths only. Run these from the extracted source directory with Node.js 20 or newer.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "ABSOLUTE_PATH_TO_LXProjectGraftlet.html" msedge
node tests/browser.cjs "ABSOLUTE_PATH_TO_LXProjectGraftlet.html" chrome
```

The first three commands use only built-in Node modules. The browser script uses a separately supplied Playwright and installed desktop browsers. Set `AXE_PATH` to the path to a trusted local axe-core script for automated accessibility checks. Set `SHOTS` to an existing test output directory for three screenshots. Set `ADAPTER_MAIN` to the absolute path of the unzipped adapter's `main.cjs` to run the process tests on that copy. Do not point test outputs at a real project.

## Evidence from Windows 11, 2026-12-27

- Node.js 24.22.3. Nine core cases cover path origins, parent traversal, slash styles, paired quotes, nested prefixes, collisions, case, line limits, deletion precedence, duplicate entries, unsupported types, renames and unresolved conflicts.
- Four real child-process cases cover stdio startup, version negotiation, initialization, ping, tool discovery, split UTF-8, multiple messages, grouped JSON resources, CLI help and plan mode, bad requests, oversized frames and session recovery. The client is a protocol test harness. No third-party assistant account was used.
- Desktop Edge 159.0.4402.78 and Chrome 158.0.8127.108, automated with Playwright 1.62.1 offline on local file URLs. Checked sample and new lists, rejected traversal, corrected paths, cancellation, mapping edits through a language switch, keyboard activation, JSON download content, copy feedback, grouping and skipped rows. First use under a Chinese locale, invalid preference, persisted explicit language and blocked storage were exercised.
- Confirmation regression. The earlier build allowed an old JSON download between the dialog losing its open attribute and the native close event. Reproduced on both browsers when removing a rule, replacing work with the sample and starting a new list. The browser test now observes both moments during real submissions, checks the resulting rules, preview, copy and download states, and waits for the expected results. Removing the sample directory must immediately merge four roots into one config. Loading the sample must restore two groups. Clearing the list must leave no export available. The downloaded JSON is compared against the expected data and the displayed text with its final newline. No timer delay is used to synchronize the test.
- Tested 960, 1280 and 1440 CSS-pixel desktop widths and reduced layout widths with scaled pixel density. Separate fresh browser profiles verified actual 125% and 200% page zoom in each browser, Chinese input and no page-width overflow. axe-core 4.10.3 reported no violations for the sample, blank, error, result, Chinese skipped list and guide states with default rules. This does not certify screen-reader usability or WCAG conformance.
- No macOS, mobile, other browser engine, Node 20 runtime or third-party client verification was performed.

## Optional real compiler experiment

Set `TSC_JS` to an absolute path to a trusted installed `tsc.js` or the TypeScript library `typescript.js` with its command-line entry point. Set `FIXTURES` to an existing, isolated test folder. Run `node --test tests/compiler.cjs`. A new fixture folder is created and retained for inspection. Only this optional test invokes the compiler.

The local run used TypeScript 6.0.3 through its installed `executeCommandLine` entry point. A project option combined with an explicit file produced TS5042. The generated project inherited strict mode, narrowed a broad base include and an existing files list, and followed an import. An error in that import produced TS2322 while an unrelated invalid file stayed outside the check. Fixing the import yielded exit code 0 without a JavaScript file. Turning on composite in the fixture produced TS6307 and a build info file.

## Manual check

Open the HTML offline, choose **New list** and paste `src/main.ts`. Expect one group. Save the downloaded file beside a test `tsconfig.json` and inspect `files` for `./src/main.ts`. Confirm that a parent step blocks export and that correcting it re-enables download. The generated JSON must be placed at the displayed path. Never replace an existing project config during testing.
