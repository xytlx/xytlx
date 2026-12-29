# Verification for 0.1.0

Tested on Windows 11 build 22631 with Node.js 24.22.3, Playwright 1.62.1 and installed desktop browsers in isolated, offline contexts. Tests use synthetic records and in-memory files. They do not need real sessions or a provider account.

| Browser | Observed result |
| --- | --- |
| Chrome 159.0.8154.113 on Windows | Passed file-based workflow and sampled axe checks |
| Edge 159.0.4402.78 on Windows | Passed file-based workflow and sampled axe checks |
| macOS browsers | Not tested on a Mac |

## Repeat

From the source root, use Node.js 22 or later. No installation is required for the build or the first two suites. The browser suite separately needs Playwright resolvable by Node and the specified desktop browser installed.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXPollAvocet.html chrome
node tests/browser.cjs LXPollAvocet.html msedge
```

The first browser argument can also be an absolute path to a copy of the HTML. Quote paths with spaces. To include automated accessibility checks set AXE_JS to a trusted local axe.min.js. To test an extracted adapter, set AVOCET_MAIN to the absolute path of its main.cjs before the adapter suite. To capture the three product states, set AVOCET_SHOTS to an existing output folder. These environment settings are optional and used only by tests.

Eight core cases cover interleaved IDs, missing and conflicting data, gaps, terminal input, size and duration limits, known-time schedules, recommendation constraints and a comparison with 2,700 step-by-step replays. Three stdio cases launch Node children, negotiate the protocol, discover the tool, send English and Chinese requests, verify summary mode and recover from malformed or oversized lines.

Both browsers exercised English startup under a Chinese locale, two-way changes with state intact, reload persistence, invalid preference, unavailable storage, Alt+/ with Enter and Esc, task selection, filters, paging, empty and malformed input, oversized files, explicit file replacement, sample provenance, user data with markup-like characters, delay changes, missing completion, export and parsing of the downloaded JSON. Checks included 1440 × 900, narrower desktop windows, a root font-size override and no page HTTP or HTTPS requests. Sampled accessibility scans covered the overview, ledger, import and guide. This is not a full conformance or screen-reader evaluation.

## Manual checks

Open the standalone HTML offline. The sample shows 70 requests and 51 empty outcomes, with four missing token counts. Select the ledger and filter for empty returns. Return to the overview and change the delay limit from 15 to 20 seconds. Run the simulation. The recommendation switches from fixed to backoff, with 20 simulated checks versus 53 on four eligible tasks. Import the example in the main guide and inspect the JSON download for the incomplete token subtotal. Use the adapter guide for a manual protocol exchange.

No real background process was controlled. No third-party MCP host, paid accounting, macOS hardware or browser versions outside the table were verified.
