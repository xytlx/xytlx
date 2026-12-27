# Verification for 0.1.0

Tested on Windows 11 (10.0.22631), Node.js 24.22.3, Git 2.56.0.windows.4 and PowerShell 7.6.9. The minimum supported Node version is 20. Node 20, macOS, Linux, Safari, specific assistant products and physical screen readers were not tested.

| Desktop browser on Windows | Result |
| --- | --- |
| Chrome 158.0.8127.108 | Offline local HTML, 960/1280/1440 CSS px and 125%/200% browser zoom passed |
| Edge 159.0.4402.78 | Same tests passed |

Run from the extracted source directory with Node.js.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXBranchCorm.html" msedge
node tests/browser.cjs "/absolute/path/to/LXBranchCorm.html" chrome
```

Core and adapter tests need no additional packages. Browser tests need Playwright resolvable by Node, the corresponding installed browser, a writable temporary directory, and a normal 100% display scale for the zoom assertions. They create isolated temporary profiles. Set AXE_PATH to an existing local axe.min.js to include automated accessibility checks. PROOF_DIR optionally points to an existing folder for screenshots and an accessibility snapshot. These optional test resources are not needed by users.

- Nine core tests cover creation and reuse, baseline matching, collisions across tasks, normalization, unsafe names, byte and shape limits, inventory parsing, missing commits and localized errors.
- Four adapter tests launch real child processes for CLI status and output, initialization, tool discovery and calls in both languages, line framing, oversized frames, protocol errors and recovery.
- Browser runs used fresh profiles with a Chinese locale and blocked networking. They covered English startup, both language directions, persistence, invalid and unavailable storage, keyboard navigation, a sample, invalid and corrected personal inventories, conflicting and successful tasks, command views, copy feedback, downloaded JSON contents, unsaved replacement protection, long text and task removal. Automated axe scans reported no violations in the tested states. That does not establish full accessibility conformance.
- A separate disposable Git repository supplied real branch and porcelain output. A tag sharing a branch name verified the branch-list command. PowerShell parsing and a POSIX shell literal-argument probe round-tripped spaces and straight apostrophes without executing a generated Git command. The application never checks actual disk occupancy.
