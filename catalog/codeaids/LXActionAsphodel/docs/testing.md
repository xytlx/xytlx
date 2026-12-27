# Local verification for 0.1.0

Windows 11 Pro 10.0.22631, Node.js 24.22.3 and Playwright 1.62.1. The tests used synthetic input, disposable browser contexts and an offline file URL. No user profile, repository, cloud build or remote assistant was involved.

| Desktop environment | Evidence |
| --- | --- |
| Windows, Chrome 158.0.8127.108 | Browser suite passed at 960, 1280 and 1440 px with document CSS zoom 100%, 125% and 200% |
| Windows, Edge 159.0.4402.78 | Same suite and widths passed. The English preview is from the actual sample at 1440 × 900 |
| macOS | No device test performed |

The zoom matrix checks horizontal overflow in both languages. This is a layout stress test, not an OS display scaling measurement. axe-core 4.10.3 reported no violations in six tested states per browser (sample, context, Chinese view, empty, text dialog and confirmation). This does not certify accessibility or replace assistive-technology testing.

## Reproduce from the source root

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute HTML path>" chrome
node tests/browser.cjs "<absolute HTML path>" msedge
```

The build and first two suites require only Node.js 20+. The tested runtime was Node 24. The browser suite requires separately installed Playwright resolvable by Node and the corresponding installed desktop browser. Set AXE_JS to an externally supplied axe.min.js to include accessibility checks. Optional PROOF_DIR points to an existing output directory for screenshots.

- Seven parser tests cover every split of a nested timestamped example, explicit state, interleaved jobs, labels, CRLF, blank rows, unfinished lines, classification, command escaping, invalid state and input bounds.
- Six adapter tests launch real processes. They check receipt before EOF, split UTF-8 bytes, malformed frames and recovery, both languages, protocol negotiation, tool discovery, cumulative context, isolation, output safety and preservation of good rows before a rejected line.
- Browser automation checks both language directions, invalid and denied storage, reloading, keyboard navigation, file validation, split pastes, issue jumps, filters, real downloads, cancellation, follow pause, unread count, speed control and replay completion. It fails on HTTP requests or uncaught page errors.

The preview uses the bundled example. The first problem is a warning at line 9 and the first error is line 16. Structured output never substitutes sample data for supplied input.
