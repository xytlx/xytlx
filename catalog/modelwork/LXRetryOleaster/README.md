# LXRetryOleaster

[简体中文](README.zh-CN.md) · Version 0.1.0 · [MIT](LICENSE)

Compare how much time two retry policies spend on the same model failures. See when a retry helps, when a timeout discards a late response and when switching models saves a request. Everything runs locally on supplied events.

## Start in a desktop browser

Double-click **LXRetryOleaster.html** in a current Chrome or Edge desktop browser. The file is self-contained. No server, sign-in, package installation or API key is required.

1. Select **Step** to advance the example one attempt per policy. Use the arrow controls to go back or jump to the end. **Run simulation** replays the complete comparison. You can pause and resume.
2. In **Model events**, type a name and change each response and its duration. Use the arrows beside model names to reorder the candidates. Add events for later attempts. Use **Policies** to change the two sets of limits and error decisions side by side. Edits recalculate both results.
3. Choose **Policy A** or **Policy B** in the attempt log. Open a row number to compare the supplied event with the simulated outcome and inspect planned versus actual waiting.
4. Choose **Export → Scenario & policies** to save a reusable JSON file. **Import JSON** below the editor accepts a local file or pasted JSON. Choose **Replace scenario** only after saving any edits you need. **Full simulation** and **Attempt schedule** export both complete runs as JSON and CSV, including steps beyond a paused preview.

Try reducing A's retries from 2 to 1. In the example, A drops from 5,030 ms to 3,230 ms by skipping one 600 ms delay and one 1,200 ms timeout. B still takes 1,860 ms. These numbers describe the example only.

![Offline simulator with a shared time scale and an attempt log](docs/preview.png)

## Reading the results

The blue blocks are requests, striped blocks are waits and green blocks are successes. The ruler is in milliseconds. 429, 5xx, T/O and NET denote rate limiting, server failure, timeout and network failure. Narrow segments may omit text. The log includes every attempt, including zero-duration events.

- Each policy uses the same model order and starts at the first event of each model independently. Retries are extra attempts per model. A switch resets the counter and costs no time. On a retryable failure with no retries left, the next candidate is used.
- Each error class can trigger retry, immediate switch or stop. The first success ends the run. A response later than the attempt limit becomes a timeout. A supplied timeout event takes its declared duration up to that limit.
- Fixed backoff uses the initial delay. Exponential backoff uses the initial delay multiplied by 1, 2, 4 and so on. For same-model rate-limit retries, the wait is the largest of the backoff, rate limit floor and Retry-After hint. A larger hint does not affect future backoff.
- The total budget includes attempts and delays. A success exactly on the deadline counts. A shorter remaining budget clips a request or wait. Exhaustion means all candidates failed. Missing event means that the next scheduled attempt has no input. Add a response to that model or change the policy. Incomplete runs cannot establish which policy is faster.
- Use 1–12 unique models, 1–21 events each, 0–20 retries per model, names up to 64 characters. Times are whole milliseconds up to 3,600,000. Timeout is positive. Total budget is 1–86,400,000. Import accepts UTF-8 JSON up to 256 KiB.

## Privacy and controls

English is the default. Choose 简体中文 or English at any time. Only the explicit language preference is stored locally when supported. The scenario lives in memory. Save it before refreshing or closing the tab. The browser handles file selection and downloads. Model names appear in exports. CSV prefixes formula-like names with an apostrophe for spreadsheet safety. Use scenario JSON to preserve exact names.

Press **Alt+/** to find a control, **Enter** to focus it or **Esc** to return. The page makes no network requests, reads no provider logs and needs no special browser permissions. This is deterministic replay. It cannot route real calls, estimate success probabilities, predict outages or model streaming, concurrency or jitter.

## Optional adapter and source

For a local MCP client, extract **LXRetryOleaster-Adapter.zip** and follow the [stdio guide](adapter/README.md). It requires Node.js 22+ and runs the same engine. The client may have its own logging and network behavior.

For development, extract **LXRetryOleaster-Source.zip** and open its top-level directory. Run `node build.cjs` and `node --test tests/core.cjs tests/adapter.cjs`. See [test steps and environments](docs/testing.md) and [rights](RIGHTS.md). The distribution checksums cover the HTML and both ZIP files. To remove the app, close the tab and remove your copies. Keep any scenarios you need.
