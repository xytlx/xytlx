# Desktop and adapter verification · 0.1.0

Tested on 2026-12-27 on Windows 11 Pro, build 22631. Node.js 24.22.3 ran the build and the tests. The app and adapter use no external runtime packages.

| Surface | Environment | Observed |
| --- | --- | --- |
| Core | Node test runner | 9 passing tests, including exact RSS sums, units, time zones, PID changes, tag conflicts, missing parents, cycles, 1,000 entries, bad fields and bilingual checks |
| CLI and stdio | Child processes, redirected stdin and stdout | 5 passing tests. English and Chinese responses, protocol negotiation, discovery, ping, actual calls, error recovery, split lines, invalid and oversized frames |
| Local HTML | Edge 159.0.4402.78 on Windows | Passed offline desktop flows |
| Local HTML | Chrome 158.0.8127.108 on Windows | Passed offline desktop flows |

The browser test uses Playwright 1.62.1 with isolated headless browser profiles, file URLs, offline mode and blocked HTTP(S). It exercises the sample, process tree reference switch, service and tree totals, a new input via file and paste, replacement protection, malformed JSON recovery, search, empty results and a real JSON download with verified values. It checks keyboard entry, Escape, English start under a Chinese locale, both language directions, reopening, an invalid preference, unavailable storage, long PIDs and a cross-day sample. Layout checks use desktop widths of 960, 1280 and 1440 pixels and root CSS zoom factors of 1, 1.25 and 2. These are layout stress tests. They do not automate the browser zoom menu.

Axe-core 4.10.3 reported no violations in the tested overview, Chinese review, import and guide states. This is partial automated coverage. Native assistive technology, human usability trials, macOS, other browsers, Node 20 specifically and third-party assistant clients were not tested. All inputs were synthetic. The protocol was exercised through real stdin and stdout without collecting a live process list.

For the built-in pair the expected RSS totals are 880 and 794 MiB. Two candidates account for 416 MiB, one uncertain worker for 92 MiB and two workers with missing parents for 302 MiB. The last group overlaps the others. Rebuild and repeat the checks with the [source commands](../README.md#build-and-test-from-source).
