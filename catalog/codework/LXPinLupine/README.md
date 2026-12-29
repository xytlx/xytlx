# LXPinLupine

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Release notes](RELEASE.md)

Preview a Python dependency upgrade in a copy of your project. Check the resulting lock, inspect related package changes and restore both files together if you change your mind.

## Start on Windows

1. Use **LXPinLupine.exe** from the 0.1.0 package. The source archive is for building the program. Windows 11 x64 with .NET Framework 4.8, [uv](https://docs.astral.sh/uv/getting-started/installation/) and a local Python 3.11+ interpreter are the tested setup. The interpreter must also satisfy your project. The app asks uv to find Python offline. It never installs Python or packages.
2. Double-click the executable. Use **Locate uv.exe** to select your trusted installation if needed. Open **pyproject.toml** in a folder that already has **uv.lock**. English is the initial language. Use **简体中文** or **English** at any time.
3. Select packages. Enter an exact target like `2.1.0` or a range like `>=2,<3`. Leaving **Auto** removes that declaration's version bounds for the trial, then pins the single version uv chooses, including a possible major change or downgrade. Check the proposed constraint before applying.
4. Click **Preview**. The app runs uv in a temporary folder containing only the two files. It then runs an offline `uv lock --check` in a second clean folder. Inspect the selected and related changes. Click a row to see a dependency path or changed edges. A dash indicates an absent package.
5. Choose **Export pair** for an empty directory or **Apply both** to update the project after confirmation. Neither action installs the resolved packages. Test your code separately.

## Sources, conflicts and scope

- **Preview** uses the local uv cache, offline. If metadata is missing, choose **Check PyPI** to authorize one preview, including its conflict checks. This can disclose package names and your network address and populate uv's cache. No project upload, analytics or background update checks. Use a trusted index and toolchain.
- **Wheel folder** accepts a trusted local directory of wheels using `--no-index --find-links`. Keep that directory available for future lock checks. Its path may appear in uv.lock. Avoid sharing private paths. Click **Use uv cache** to return to the default source.
- With a conflict, inspect uv's explanation. The app tests up to six subsets by reverting selected edits to their original declarations. A failing subset is one reproducible example. It may expose a different incompatibility. Expand the original explanation when it differs. The search does not establish a globally minimal set.
- Supports one static project with ordinary PyPI requirements, extras, markers, optional and development groups. Up to 64 selected declarations. UTF-8 files, maximum 2 MiB for the manifest and 32 MiB for the lock. Only simple string constraints are edited. The parsed result is compared with the intended change before solving. Unsupported syntax, dynamic metadata, workspaces, custom uv configuration, private indexes, Git, URL and local project dependencies may block a preview.
- Builds and automatic Python downloads are disabled. Versions are grouped by normalized package name. Paths show a possible relationship in the combined lock graph, including conditional dependencies. They do not prove causality on a particular OS. A verified lock does not establish runtime compatibility. The resolution budget is 75 seconds.

## Recovery and privacy

Close other writers before applying. The program checks both files for changes and saves original and proposed bytes under `%LOCALAPPDATA%\LXPinLupine\backups` before replacing either file. Each replacement is atomic individually. There is no filesystem-wide transaction. If interrupted, reopen the same project and choose **Restore both**. An external edit blocks automatic replacement. Use **Export originals** to compare copies manually. Keep an independent backup for disk failure or edits during the final filesystem operation.

The latest recovery record for that project path is available in the app. Older snapshots remain locally until removed. They contain your manifests and lockfiles in plain text. Keep them private. The same app directory stores your explicit language and uv path choices. Removing this directory resets preferences and removes recovery history. Raw uv diagnostics use uv's own language.

## Build

In a Windows PowerShell session with WPF and the .NET Framework compiler, run `./build.ps1` from the source directory. The output is `dist/LXPinLupine.exe`. No NuGet packages or online build steps. See [rights and dependencies](RIGHTS.md) and the [MIT license](LICENSE).
