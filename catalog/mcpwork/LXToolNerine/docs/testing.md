# Validation for 0.1.0

## Reproduce

From the source root, run `node --test`. Set `LX_ADAPTERS` to a directory containing the three folders `LXOrderSorrel`, `LXBudgetTansy` and `LXPromptAcanthus`, each with its reviewed 0.1.0 adapter files. Without that setting the three integration tests are skipped. No package installation is needed for these tests. The optional browser replay requires Playwright on the Node module path and an installed desktop browser.

```powershell
$env:LX_ADAPTERS = (Resolve-Path ./adapters).Path
node --test
node bench/browser.cjs "$env:LX_ADAPTERS" chrome
node bench/browser.cjs "$env:LX_ADAPTERS" msedge
node bench/run.mjs "$env:LX_ADAPTERS" qwen3:4b-instruct-2507-q4_K_M http://127.0.0.1:11434 --approve-fixtures
```

Adjust the port for your local service. Use trusted original adapter folders. The last command explicitly authorizes starting the three adapters and running the fixed synthetic data through them for evaluation. It also invokes each adapter directly as an independent stdio reference. It never enables automatic approval for the desktop host.

## Real inference

Windows 11 x64 build 22631, Ryzen 5 5600H, 16 GiB RAM, CPU inference, Ollama 0.40.26, Qwen3 4B Instruct 2507 Q4_K_M. Model digest `0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0`. Node.js 24.22.3. Temperature 0, seed 42, context 4096. All three services were open on every trial.

The 20 fixed tasks include eight ordered JSON comparisons, six budget plans and six template inspections. Each task supplies named inputs, including distractors. The model sees task text, input IDs and tool schemas. It selects the function and argument IDs. The same production code resolves each ID to a full payload. The test requires the expected tool, exact IDs and resolved arguments, full result equality with the direct call and a nonempty final model response. It does not score the truth of every sentence, unconstrained argument generation or general model quality.

| Trial | Selection | Exact arguments | Direct result match and response | Tool errors |
| --- | ---: | ---: | ---: | ---: |
| Initial | 20/20 | 19/20 | 19/20 | 0 |
| Revised field descriptions | 20/20 | 20/20 | 20/20 | 0 |

The initial model reversed the direction in case 9. That call was refused. The revised schema identifies the source and destination roles explicitly. Ignored change categories are now also included in the response summary. Cases and scoring were unchanged. Suite data digest `cf7589b7afb6601348b83211d4d89bd96a6943102588cfa9a9fb6ee35b0cbed6`. These are repeat measurements on the same cases. They are not a held-out estimate.

Separate runs with the same model confirmed zero tool calls for refusal, cancellation before approval and malformed JSON. After an intentional service disconnect, reconnect and reapproval made one call. A 120,000-character old turn was omitted and the latest turn retained. A large output stopped at the result limit.

## Placeholder count regression

A separate real-model replay exposed a semantic error even with a correct tool call. The model attributed the combined occurrence count to a single placeholder. The client now groups the original positions by exact name, supplies each count separately from the total and displays the same evidence. The unchanged replay produced correct counts of two and one. Additional tests cover multiple repeated names, case distinctions, empty results and preserving the original tool payload and model reply. These checks are separate from the earlier 20-task measurements.

## Other evidence and boundaries

The Node suite covered 30 checks including three real adapters, strict loopback access, transport failures, invalid and repeated requests, stale decisions, bounded tool loops and retries. Model doubles exercise deterministic failures separately from real inference. The browser regression uses a delayed HTTP double and a real adapter. It reloads during inference and recovers from a failed response without calling the tool again.

Windows desktop Chrome 159 and Edge 159 were used for interactive checks including English first launch on a Chinese locale, switching languages with a pending proposal, storage unavailable and invalid preference, denial, stop, JSON comparison and budget evidence. The Windows launcher was run with the bundled Node.js executable and a system-only PATH, opening its private link in an isolated browser. No macOS hardware, other operating systems or screen readers were tested.

Confirm that an unrelated web origin, missing token or unsupported adapter fails before work begins. Open an example and verify that only the language choice persists in local storage. Check **Arguments** before approval and compare **Raw JSON** with the human-readable result. Stop and restart the host to discard the session.
