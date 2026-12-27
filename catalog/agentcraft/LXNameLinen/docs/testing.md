# LXNameLinen 0.1.0 test record

Local checks on 2026-12-27 used Windows 11 Pro 10.0.22631, Node.js 24.22.3 and synthetic text. Node 20 is the target minimum. Neither Node 20 nor a macOS machine was available for this run.

| Check | Result |
| --- | --- |
| node --test tests/core.cjs | 9 passed. Repeated values, alias collisions, literals, punctuation, dates, phone formats, Windows and POSIX home prefixes, overlapping matches, per-occurrence choices, scoped restoration and bounds. |
| node --test tests/adapter.cjs | 5 passed. Real processes, CLI input and bilingual help, version negotiation, ping, discovery, tool calls, malformed and oversized lines, UTF-8 split across writes and recovery. |
| Edge 159.0.4402.78 on Windows | Passed the offline desktop file workflow. |
| Chrome 158.0.8127.108 on Windows | Passed the same workflow. |

The page tests used Playwright 1.62.1 in isolated headless contexts with a Chinese locale, network offline and a check for HTTP requests. They cover the example, creating a draft, invalid input and file recovery, literal HTML, selecting from both panes, exclusion and confirmation, clipboard payload, blocked copy fallback, reply restoration, cancellation, keyboard operation, English default, language persistence and invalid or blocked storage. Widths were 960, 1280 and 1440 CSS pixels, with additional 125% and 200% CSS zoom checks. These are layout simulations, not OS scaling tests.

A test clipboard captures the exact write request and simulates denial without touching the system clipboard. Real OS clipboard integration, a third-party assistant host and screen readers were not tested. The adapter tests use a direct stdio peer.

## Repeat

Run the commands in [README](../README.md) from the extracted source. Supply an absolute path to the released HTML instead of the relative path if desired. No external packages are required for the build, core or process tests. For the browser tests expose Playwright in the Node module search path and provide the corresponding desktop browser. Optional LINEN_AXE points at a local axe-core script and LINEN_SHOTS at an existing directory for fictional screenshots. The release checks used axe-core 4.10.3 on the example, editor, review, reply dialog, Chinese review and guide in both browsers. No violations were reported in these states. Automated checks alone cannot establish full accessibility.
