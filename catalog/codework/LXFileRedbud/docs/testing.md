# Build and test 0.1.0

The source archive includes all test fixtures, driver sources and build instructions. Use Node 22 or later for tests and Python 3.10+ for packaging. No package install, account, marketplace or build service is needed.

```sh
node --test tests/core.test.js tests/host.test.js
python -B build.py LXFileRedbud.vsix
```

The builder uses an explicit file list, fixed timestamps and Python's standard library. Compare builds with the same Python and zlib versions. The regular VSIX contains no test driver.

## Isolated desktop smoke test

Use a new, disposable directory with no other files. The following PowerShell commands assume the VS Code CLI is on PATH. Run them from the extracted source directory. Do not use a personal profile. Only the generated synthetic workspace should be used with the driver. It opens test files, changes selections, closes editors and quits its isolated instance.

```powershell
$base = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $base | Out-Null
$env:REDBUD_FIXTURE = Join-Path $base 'sample'
$env:REDBUD_LOG = Join-Path $base 'result'
$driver = Join-Path $base 'driver.vsix'
$profileArgs = @("--user-data-dir=$base/user","--extensions-dir=$base/extensions","--disable-telemetry","--disable-updates")
python -B tests/fixture.py $env:REDBUD_FIXTURE
python -B tests/pack_driver.py LXFileRedbud.vsix $driver
code @profileArgs --install-extension ./LXFileRedbud.vsix
code @profileArgs --install-extension $driver
$env:REDBUD_PHASE = 'save'
code @profileArgs --new-window --wait "$base/sample/Atlas.code-workspace"
Get-Content "$base/result-save.txt"
$env:REDBUD_PHASE = 'restore'
code @profileArgs --new-window --wait "$base/sample/Atlas.code-workspace"
Get-Content "$base/result-restore.txt"
python -B tests/fixture.py $env:REDBUD_FIXTURE --check
```

If prompted, inspect and trust only the generated sample. Check for PASS in both logs, no FAIL and identical fixture hashes. The restart must begin with zero visible editors and reopen four tabs, including two files called notes.md. Both panes must contain two directed selections. The driver also calls a separate instance of the installed controller with scripted picker responses for negative import and repair cases. This probe uses the real document API. The file chooser and consent clicks are simulated.

## Additional checks

- In a clean trusted local profile, verify English startup. Navigate by keyboard. Group external and project files, reorder them, switch to Chinese, then reopen the workspace and verify the saved choice. Check English again and compare filenames, groups and positions.
- Export to a fresh JSON file. Review it, map folders, cancel, then approve a known set. Confirm that only an explicit open action displays files. Repeat with a parent path and a missing file. Rename a test copy and locate the replacement. Try a folder move and undo. Compare the original file hashes and the workspace roots.
- The Node suite checks invalid language, failed storage, corrupt state, duplicate names, link traversal, limits, cancellation, folder mapping, missing references, undo and overwrite refusal. The desktop smoke test does not replace those cases.

## Coverage

The release environment was Windows 11 x64 with desktop VS Code 1.151.1, Node 24 and Python 3.12. The declared minimum VS Code version, macOS, Linux, remote workspaces and web hosts were not tested. This extension has no GitHub Actions workflow. Local tests require no tokens or background jobs.
