# Verification for 0.1.0

The editor and adapter run without downloaded dependencies. Browser automation uses separate test tools. All fixtures are synthetic.

## Reproduce

Run in the extracted source root with Node.js 20 or later.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/path/to/LXSkillParterre.html" msedge
node tests/browser.cjs "/path/to/LXSkillParterre.html" chrome
```

Give the browser tests the absolute path to the standalone release HTML. They require an available Playwright module and the requested desktop browser. They launch fresh offline contexts. For the optional full axe scan, set `PARTERRE_AXE` to a local axe-core script. To exercise a separate unpacked adapter, set `PARTERRE_ADAPTER` to its directory. To save screenshots, set `PARTERRE_SHOTS` to an existing, empty output directory. No test needs your personal skill files or a configured assistant.

## Observed results

Tested on Windows 11 (10.0.22631) with Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3.

| Environment | Result | Coverage |
| --- | --- | --- |
| Node.js, Windows | Passed | 6 core checks, 7 adapter checks using child processes |
| Edge 159.0.4402.78, Windows | Passed | Local file, offline editor, role export and stdin/stdout readback |
| Chrome 158.0.8127.108, Windows | Passed | Same workflow, language and layout checks |
| macOS | Untested | No Mac test run |
| External assistant applications | Untested | Protocol exercised directly, no client installation or credentials |

The core checks cover the embedded license, names, duplicate skill titles, frontmatter, malformed text, unknown fields, role matching and empty selections. Adapter checks cover help, startup failures, framed and split messages, initialization, negotiation, discovery, metadata vs body, unknown IDs, oversized messages, extra arguments, language and recovery.

Both browsers ran with a Chinese locale, English first use, two-way switching, reopening, invalid preference and blocked storage. The suite uses keyboard activation, a duplicate name, a failed batch, malformed UTF-8, a large file, reopening an exported catalog, cancellation and a download read back by the real process. It confirms the selected skill is available and another ID is rejected. Desktop viewport widths were 960, 1280 and 1440 CSS pixels at 100%, 125% and 200% CSS zoom. These checks exercise page reflow, not OS magnification. No axe violations were reported on the audited states. Automated scans do not establish full accessibility conformance.

## Manual walkthrough

1. Open the HTML locally. Select a role, toggle one skill with Space and verify the count and preview change. Compare the same skill across roles.
2. Import two different files named SKILL.md with the same title. Read each, select just one and export. Inspect the JSON for the chosen body and the absence of the other.
3. Reopen the JSON using the arrow beside Import skills. Check the role, then repeat the sample protocol in the README. A wrong role at startup should exit with no standard output.
4. Keep a copy of the inputs. Try an invalid header followed by a valid import and verify the first failure did not append a partial batch.
