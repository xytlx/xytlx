# Reproducing the checks

Version 0.1.0 was tested on Windows 11 (build 22631) with Node.js 24.22.3.
The desktop checks launched installed Chrome 159.0.8154.113 and Edge
159.0.4402.78 in isolated headless sessions using file URLs and a Chinese
browser locale. Both passed. No HTTP(S) page requests or uncaught page
exceptions were observed. macOS, Node 22 itself, physical assistive
technology, commercial models and third-party hosts were not tested.

## From the source directory

With Node.js 22 or newer, run the following commands. Only the browser tests
need a resolvable Playwright module and the named installed browsers. If
AXE_PATH points to an existing local axe-core script, those tests also check
the initial, dark, matched, Chinese and mismatched views. The local run used
this option. This is a focused check, not certification.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "./LXSampleBunting.html" chrome
node tests/browser.cjs "./LXSampleBunting.html" msedge
```

The browser script accepts an absolute path to a separate HTML copy.
LXSB_ADAPTER can point to an extracted adapter directory for the stdio
suite. Run tests against trusted local copies only.

- Three core cases check exact text preservation, ID type, response shape,
  six outcomes, schema and bounds.
- Seven adapter cases launch real child processes. They cover initialization,
  tool discovery, simulated calls, opt-in, unsupported capabilities, two
  outstanding requests answered in reverse order, unknown and late IDs,
  refusal, invalid results, timeout, cancellation propagation, oversized
  and malformed lines, recovery, language and the included offline client.
- Both browser runs check English first use, language persistence and
  fallback, active language changes, editing, inert markup, recovery,
  all outcomes, cancellation frames, replay, reset confirmation, shortcuts,
  the actual downloaded JSON and page width at several desktop sizes.
  A 200% root font check supplements the width checks.

## Manual check

Open the HTML, select Run simulation, and compare both IDs. Try Return a
different ID. Inspect both JSON views, then restore the example and repeat.
Select 简体中文 while editing and check that input stays unchanged. Press
Alt+/ and search for a message. Press Enter to focus it or Esc to return.

In the extracted adapter directory run
`node mock-client.cjs --confirm --message "Local check"`. Check the returned
message and matching ID. Repeat with `--scenario refused` to see refusal.
Use `--scenario cancelled` to see the cancellation notice.
