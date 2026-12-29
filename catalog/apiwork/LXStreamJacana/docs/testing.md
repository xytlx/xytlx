# Desktop checks for 0.1.0

Local checks on 2026-12-29 used Windows 11 build 22631 and Node.js 24.22.3. The application and adapter have no third-party runtime dependencies. Browser tests used an existing Playwright installation and isolated, headless desktop browser profiles.

| Target | Evidence |
| --- | --- |
| Pure core | Nine tests passed. Grouping, signed and missing gaps, ISO times, metadata inheritance, gRPC trailer faults, credential patterns, round trips, clip order and size limits. |
| Node stdio | Two tests passed with real subprocesses. Initialization, tool discovery, packing, replay, both response languages, invalid methods, malformed input, oversized line and recovery. |
| Windows Chrome 159.0.8154.113 | English and Simplified Chinese workflows passed. No external page requests or sockets observed. |
| Windows Edge 159.0.4402.78 | Same desktop workflow passed. No external page requests or sockets observed. |
| macOS | No physical Mac test. No compatibility claim based on emulation. |

The desktop checks cover English first launch with a Chinese locale, manual switching and state retention, language on reload, invalid and blocked storage, Alt+/ search, Enter and Escape, clipping two example streams, merged download, malformed and empty input recovery, user-selected synthetic JSONL containing inert markup, local playback, download and reimport. Page overflow was checked at 1440 × 900 and 1024 × 720, including a CSS zoom check at the latter size. Optional axe-core WCAG A/AA checks on the main English and Chinese states found no violations in the tested rules. These checks are not a full accessibility audit.

One early Chrome reload assertion returned English unexpectedly. Instrumented runs showed the requested language in storage and the rendered page after reload. Tests now verify the stored choice and wait for the frame list before checking the rendered language. The earlier result was not reproduced in subsequent checks. Storage restrictions can still prevent preference persistence on local file URLs.

## Repeat from the source folder

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXStreamJacana.html>" chrome
node tests/browser.cjs "<absolute path to LXStreamJacana.html>" msedge
```

Use Node.js 22 or newer. Only browser tests require Playwright resolvable by Node and the named installed desktop browsers. AXE_JS may point to a trusted local axe-core script. JACANA_TEST_MAIN can identify the absolute main.cjs path of a separately unpacked adapter for the subprocess tests.

For a manual check, open the HTML offline. In the sample add frames 2–6 of Tide telemetry and 1–4 of Beacon sync. The merged preview has nine frames and no wait at the splice. Export the merged file and import it again. Confirm the original frame references under Timing & source. Switch languages, inspect a flagged frame and try malformed JSONL. Cancel should return to the previous selection. Do not use real secrets as test data.
