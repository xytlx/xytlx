# Reproduce the checks

Use a clean PowerShell 7 session on Windows x64 with .NET Framework 4.8 and Git for Windows on PATH. Use trusted source files and a local temporary directory with free space. The build uses the system C# compiler and WPF. No package restoration, network access or CI runner is required.

```powershell
./build.ps1 -Out "$PWD/build" -Test -WindowTest
```

Omit both switches to build only. Run tests outside a Git hook. The harness creates synthetic repositories below the process temporary directory, never opens an existing repository for writing, and removes its own fixtures on normal completion. It writes screenshots of the WPF client area to the build output's pictures folder. To exercise a shipped binary separately, pass its absolute path with `-App` and use `-WindowTest`. The repository test compiles the same source with its test entry point.

| Area | Exercise | Expected evidence |
| --- | --- | --- |
| Selection | Stage one version and modify it again. Include a binary path. Keep an unrelated staged edit and an untracked file. | Compare both stash trees, raw bytes and all index entries. The unrelated edit and untracked file stay local. |
| Identity | Create two stashes with the same name. Select the older object ID. | Both remain in the stack. The branch tip is unchanged. |
| Conflicts | Edit a target, stage an unrelated edit, modify a small untracked file or move the stash reference after preview. | Confirmation fails. The test compares raw index bytes, references and working data before and after denial. |
| Recovery | Hold the second target open without delete sharing. Also test a pre-existing index lock. | First file rolled back, index unchanged, own lock released, retry succeeds. |
| Restrictions | Try a rename, untracked selection, gitlink and custom clean filter. | Blocked without modifying the affected files. A repository hook that would reject reference updates is disabled. |
| Compatibility | Apply the stored object with ordinary Git using the index option. | Working bytes and staged version survive. |
| Window | Reopen after a bad folder, select three files, preview, switch languages, stash, restore, try the same restore again, press Escape. | Changes persist across language switches. Separate snapshot versions are visible. The second restore is blocked. |
| Language | Test absent, Chinese, invalid and unwritable preferences. | First and invalid launches use English. Explicit choices persist when writable. |

The reference environment for 0.1.0 is Windows 11 x64, .NET Framework 4.8 and Git for Windows 2.56.0.windows.4. The window harness loads the executable's real WPF window on a dispatcher with an isolated preference path. It invokes controls directly and uses the same repository opening method as the folder picker. It does not automate the operating system folder picker. This is a local integration test, not a crash-consistency guarantee.
