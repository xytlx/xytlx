# Validation for 0.1.0

## Reproduce the source checks

Run these commands from the trusted source root with Python 3.12 or 3.14. No test requires installation of the projects being inspected.

```powershell
python -B -m unittest discover -s tests -v
python -B tests/benchmark.py tests/development.json
python -B tests/benchmark.py tests/holdout.json
```

## Scoring

Each synthetic project has one target chosen before scoring. The positive class is a function to review. The declared scope covers straight-line, unambiguous module-level references with complete roots, import aliases, explicit re-exports, package-relative imports, cycles, callbacks and same-name symbols. An import initializes the module. Binding a name by import does not alone count as referencing the function. The scorer uses the entry and public lists in each case. Ground truth comes from the designed reference graph.

The 80 development cases include paired variations. A separate AI agent created the 40 holdout cases from the scope without seeing the implementation or development samples. The analyzer and executable were frozen before the first holdout run. The file is now public for regression use. Further runs are no longer blind. The holdout SHA-256 is `68ee83ccc5e43ce34cdd1112439d906f2aa31f499d9aae31eec6edbe843bd823` for the LF-terminated JSON.

| Split | Targets | Static | TP | FP | FN | TN | Precision | Recall | Unknown (all) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Development | 80 | 64 | 32 | 0 | 0 | 32 | 100% | 100% | 16 (20%) |
| First holdout | 40 | 32 | 16 | 0 | 0 | 16 | 100% | 100% | 8 (20%) |
| Combined | 120 | 96 | 48 | 0 | 0 | 48 | 100% | 100% | 24 (20%) |

Precision is TP / (TP + FP). Recall is TP / (TP + FN). Abstaining on a static positive would count as a miss. There were no static abstentions. The predeclared thresholds were 95% precision and 80% recall. The separate 24 dynamic or decorator cases were all marked unknown, including all eight holdout cases. No dynamic case was flagged for removal. The labeled projects omit coverage. Separate regression tests exercise evidence conflicts, one-line definitions and path mismatches.

These are small, balanced synthetic tests. Sixteen true positives in the holdout do not establish a population precision of 95%. This study does not measure performance in production repositories, the prevalence of unused code, or the safety of removal.

## Product checks

- Windows 11 Pro x64 build 22631, .NET Framework WPF, CPython 3.14.11 embedded. Source regression suite on CPython 3.12.14, 19 tests passed. The packaged stdio endpoint returned the same structured reports as the source for all 120 projects. Project filenames and content hashes stayed unchanged.
- A six-module fixture with 17 functions was used for a real coverage.py 7.18.1 JSON report. Only the test operator ran this original fixture for report generation. A definition hit left a disconnected function under review. A body hit retained a four-node static path. Marking a public root changed one decision from review to keep.
- Desktop automation tested the packaged EXE, arrow-key selection, English launch, both language directions with a filter, Chinese after restart, invalid and unwritable preferences, mismatch recovery, missing folder, export outside the project and rejection inside. No installed Python or network endpoint is used by the app. The test machine was network-capable. There was no whole-machine network shutdown or end-user study.
- A persistent Python MCP SDK 2.4.1 client initialized the packaged server, listed one read-only tool, obtained the same report as the desktop JSON export and received an error when attempting to override the fixed path. The SDK is a test client only.

## Interpretation and bounds

Use a stable local copy of a Python project. The analyzer reads UTF-8 .py files and skips conventional virtual environments, dependency and cache directories listed in engine.py. It skips links. Source guardrails include 4,000 modules, 2 MB per source, approximately 24 MB of source overall, 12,000 functions, 250,000 collected uses and a 32 MB coverage report. Split very large projects and leave completeness unchecked if external uses are unknown.

A breadth-first traversal supplies a representative path. Details show up to 128 path nodes, 100 incoming reference locations, 50 outgoing symbols, 20 namesakes and 50 observed statement lines per function. refCount records the full number of distinct incoming source and line pairs. At most 100 scan issues are retained. Match coverage paths exactly relative to the project or by absolute path below it. The report format cannot establish revision identity. A stale report with matching paths and valid line numbers can mislead.

Nested declarations are folded into the enclosing analysis. Local shadowing, runtime rebinding, implicit framework discovery, string-based configuration, conditional imports, type-driven dispatch, generated files and nonstandard package layouts can produce incorrect or incomplete paths. Detected uncertainty may affect a whole project. Keep completeness off when in doubt. Always examine callers and external contracts before making changes.
