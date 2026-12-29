# Verification guide for 0.1.0

Run the commands from the extracted source root on Windows x64. Use PowerShell 7, Git for Windows, Python 3.10+ and .NET Framework 4.8 or later with its in-box C# compiler. Keep a trusted Git installation on PATH. Use a temporary local folder on a fixed disk. No service, browser, package restore or account is needed.

```powershell
./build.ps1
python -B tests/run.py
python -B tests/run.py --exe ./out/LXRefTupelo.exe
$work = Join-Path $env:TEMP ([guid]::NewGuid().ToString('N'))
python -B tests/run.py --sample "$work/Field Atlas"
python -B tests/run.py --large "$work/Many"
./tests/window.ps1 -Exe ./out/LXRefTupelo.exe -Sample "$work/Field Atlas" -Evidence "$work/Views" -Large "$work/Many"
```

The first integration run compiles the history reader from source. The second references an executable copy. To test a downloaded executable, replace the executable argument in both commands. The WPF driver creates native windows from the selected assembly and uses their controls. Screenshots contain the actual client area. The test workspace holds the two generated repositories and screenshots for inspection. Only pass the generated repositories to the driver.

## Expected checks

- For every comparison, the ordered left and right lists agree with `git log --left-right --topo-order`. All best bases agree with `git merge-base --all`. Non-merge marks agree with `git cherry` in both directions.
- One cherry-pick, two independent pairs, rebased changes, a merge, criss-cross merges, an annotated tag, packed refs, equal tips, unrelated roots, a shallow local clone and 1,024 commits exercise different graph boundaries. The shallow clone uses a file URL to a generated repository.
- Every probe compares file hashes before and after, including metadata, the index and untracked files. A separate assertion covers the parent worktree when opened via its metadata directory. Sentinel commands in synthetic Git configuration and hooks must remain inactive. A missing commit in a configured promisor repository must produce a read error.
- The report includes full IDs, patch caveats and identified counterparts. Exports into the selected repository and overwrites must fail. Check the bilingual labels and original Chinese filenames.
- On the Field Atlas fixture select main and release/1.1. Expect eight left commits, six right commits, two matching commits and one common ancestor. The scale change has three added files. The merge has two changes relative to its first parent.
- The window driver checks English first launch, counterpart navigation, merge search, language changes with selection retained, a smaller window, keyboard navigation, refresh, unavailable preference storage, invalid values, restart and recovery. In the large fixture End should reach the base and show its initial file.
- For a manual export, choose a new text filename outside Field Atlas. Check both tips, the two scale-fix IDs and the common ancestor in the saved file. Cancel a second save. Verify the first file is unchanged.

## Coverage limits

The reference environment is Windows 11 x64 build 22631 with .NET Framework 4.8.1, Git 2.56.0.windows.4, PowerShell 7.6 and Python 3.12. Native file pickers and confirmation dialogs require a manual check. The tests do not certify all Git installations, hostile repositories, assistive technologies, DPI settings or other operating systems. The local suite is intentionally serial. No hosted workflow or deployment credentials are required.