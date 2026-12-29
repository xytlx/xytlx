# Verifying 0.1.0

Use an interactive Windows x64 session with .NET Framework 4.8 or later and a writable temporary folder on a fixed local drive. In a fresh checkout or extracted source directory, run from PowerShell.

```powershell
.\build.ps1 -Test
```

To test an existing release binary, put it beside the extracted project folder and run this command in the project.

```powershell
.\build.ps1 -Test -Binary ..\LXCornerBirch.exe -Capture .\bin\captures
```

The second command copies the specified EXE into the build directory and compiles the tests against it. Use only a trusted binary. The test harness loads the EXE assembly in its own process. It uses a unique temporary settings directory, shows non-activating WPF windows off screen, and briefly creates its own tray icon. Capture renders only the application's own visual tree. A test failure produces a nonzero exit. No downloads, system keyboard shortcuts, desktop capture, cursor movement or real Shell actions are required.

## Coverage

| File | Checks |
| --- | --- |
| `tests/CoreChecks.cs` | Half-open boundaries, negative origins, DPI scaling, reordering, coverage rectangles, timing, jitter, resume, cooldown, corrupt XML, unsupported language, existing local directories and invalid inputs |
| `tests/Platform.cs` | Real monitor enumeration, simulated disconnection during dwell and reattachment, changed position, disabled-corner regression, blocked visits, probe callbacks, fixed Shell methods and parameters |
| `tests/Window.cs` | Real client windows, empty and edited layouts, 40-unit corner targets, tab stops, accessible names, both language directions, reopen, themes, narrow-window error, backup recovery, tray pause and disposal |

The reference run used Windows 11 x64 build 22631 and one physical 2560 × 1440 display at reported 96 DPI. All 78 assertions passed in that configuration. The number of identity checks depends on the display count. The two-display views use synthetic 1920 × 1080 and 2560 × 1440 displays at different scales and an offset. No physical multi-monitor or live cable change, full-screen game, screen reader or other Windows build was tested.

The tests invoke actual controls and the tray menu through their event handlers. They verify timer and icon lifetime. They do not verify the appearance of the notification area, mouse interaction in other applications, OS shortcut behavior, or a complete end-to-end Shell session. The test suite never calls a valid Shell action. Do not infer that Task View is supported on every Windows build.

## Optional checks on a dedicated test desktop

Start with all corners off. Assign an empty local test folder, exit and reopen to verify persistence. On an isolated test desktop only, check that one visit opens that folder once. Test leave and re-entry, pause, foreground full screen, reconnecting the same displays, switching languages without changing folder names, and removing the rule. Exit from the tray and confirm there is no remaining process. Use a separate test account for these manual steps. No unattended workflow is included.
