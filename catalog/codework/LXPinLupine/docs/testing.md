# Testing LXPinLupine

Use a disposable local directory and a trusted Windows install with Python 3.11+ and uv on PATH. No download or package install is required by the tests. Tested on Windows 11 x64 build 22631 with Python 3.12.14, uv 0.14.0 and .NET Framework WPF. No other OS is claimed.

## Automated checks

From the source root in PowerShell, run

```powershell
python -m unittest discover -s tests -v
```

The 34 cases generate synthetic metadata-only wheel archives. They never install or execute those wheels. Lock tests use real uv subprocesses. The timeout case sets an intentionally tiny deadline. The crash cases inject process termination immediately after the first project file replacement. They do not simulate power failure.

| Tests | What they check |
| --- | --- |
| 01–08 | Automatic exact pin, ranges, comments and CRLF, markers, optional and dependency groups, identical literals, extras, multiple selections and graph changes |
| 09–12 | Conflicting upper bounds, bounded subset search, absent releases, isolated empty uv cache |
| 13–17 | Direct Git, local project, workspace, custom index and dynamic metadata refusal |
| 18–24 | Denied writes, occupied destinations, changed input, timeout, normal and interrupted restore, third-party edits, invalidated previews |
| 25–30 | Invalid target, unsupported lock source, missing transitive wheel, marker split, legacy development group and uv.toml |
| 31–34 | Matching conflict explanation, external edits after apply, static project with unavailable build backend, stale second window |

Each successful preview includes a clean offline lock check. The export tests copy both output files to an additional empty project and repeat that check.

## Desktop replay

Run these commands in PowerShell to build and open a new, isolated example. The sample contains no real project data.

```powershell
./build.ps1
$example = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
python tests/fixtures.py $example.FullName
./dist/LXPinLupine.exe "$example/shoreline" --wheels "$example/wheels"
```

1. Record both SHA-256 hashes. Set coast to `2.0.0` and radial to `>=2,<3`. Preview. Expect two selected and six related changes. Click tide to see coast → prism → tide. Switch languages twice and verify inputs and the selected result.
2. Also set delta and ocean to `2.0.0`. Preview and inspect the conflict. Applying must be disabled. Revert the last two selections and preview again.
3. Export to an empty folder. Check the pair there with `uv lock --check --no-build --offline --no-index --find-links "<wheel folder>" --no-python-downloads`. Cancel an apply and compare hashes, then confirm, reopen, restore and compare again.
4. Test default English with no language file, invalid preference and unwritable preferences. Confirm session switching works. Check keyboard focus, long labels, empty state and a missing lockfile.
5. Use a separate test project with a cold cache. Cancel the PyPI prompt. The next offline preview should report missing metadata. A live online preview is outside the offline test suite.
