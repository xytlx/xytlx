# Verification for 0.1.0

Local checks on 2026-12-26 used synthetic directories. No real repositories, credentials or conversations are needed.

| System | Runtime | Observed result |
| --- | --- | --- |
| Windows 11, build 22631 | Node.js 24.22.3 | 8 core tests and 6 real CLI process tests passed |
| Windows 11 | Chrome 158.0.8127.108, headless | Offline file URL, capture, import, compare and ZIP download passed |
| Windows 11 | Edge 159.0.4402.78, headless | Same offline workflow passed |
| macOS | Desktop browsers and CLI | Not tested on hardware |

Node 20+ is the intended baseline. Only the runtime listed above was exercised. Playwright 1.62.1 and axe-core 4.10.3 were used solely for local testing. No runtime package installation is required.

## Repeat from an extracted source tree

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXRewindQuilt.html" msedge
node tests/browser.cjs "/absolute/path/to/LXRewindQuilt.html" chrome
```

The browser checks require locally resolvable Playwright and the specified browser. Pass a real absolute path to the HTML file. The optional third argument is an existing, dedicated test-output directory. It receives three PNG captures and a verification ZIP with fixed names. Use a fresh directory. For optional automated accessibility checks set `LXQ_AXE` to a trusted local axe.min.js. To rerun against the extracted command-line package set `LXQ_ADAPTER` to its trusted main.cjs. Leave both variables unset for the basic source tests. Use a stable local test location where temporary directories and links can be created.

## Coverage

- Checkpoint round trips, binary edits of equal length, zero-length originals, Unicode names, deleted, added, omitted and unchanged paths. Stored ZIP entries, full size boundary and above-limit data. Corrupted, truncated and checksummed malformed checkpoints, invalid metadata, duplicate, reserved and conflicting paths.
- Real CLI subprocesses for selection and separate recovery. Rejected existing or nested output, wrong folder name, junctions and hard links. Checked recovery byte identity and retained live changes. Synthetic secret values and build contents did not enter checkpoints. Verified English defaults, explicit language selection, fallback and Chinese report labels.
- Real browser file inputs and downloads, bidirectional CLI format exchange, empty and filtered cases, damaged checkpoint followed by retry, selected originals and manifest, long path, search, keyboard Space and Escape, accessible names, switching languages, persistence on reload, invalid settings and denied storage. UI automation uses a fresh Chinese-locale context and disables networking.
- Desktop widths 960, 1280 and 1440 CSS pixels. Additional CSS zoom checks at 125% and 200% test document overflow. These are layout simulations. The operating system scale and browser settings were unchanged. Four axe runs per browser covered sample, Chinese view, file selection and export, with no violations reported. This does not establish WCAG conformance or substitute for testing with assistive technology.
- There was no human usability study. Native file-picker dialogs, live concurrent writers, hostile directory replacements, network filesystems and every possible archive extractor were outside the checks.

## Format notes

LXQ1 starts with four ASCII bytes, followed by a 32-byte SHA-256 digest of the remaining bytes. Next come the little-endian 32-bit metadata length, canonical UTF-8 JSON array `[root, createdMilliseconds, filteredCount, [[path, byteLengthOrNull], ...]]` and concatenated original bytes in entry order. A null length stores only the path. The reader validates limits, structure, path components, uniqueness, digest and exact length. ZIPs are export-only. The recovery manifest uses stable machine keys, localized labels and selected flags.
