# LXReachElm 0.1.0

First local release for Windows x64. Select entry points and public interfaces, review reference paths with optional coverage.py JSON, and export a read-only analysis as a new JSON checklist. The same executable provides a directory-scoped MCP tool over stdio.

- **LXReachElm.exe** opens the desktop workspace. Requires .NET Framework 4.8 and the Microsoft Visual C++ v14 x64 runtime. No separate Python installation is needed.
- **LXReachElm-Source.zip** includes source, tests and build instructions.
- **SHA256SUMS.txt** records the two download hashes.

The executable is unsigned. No installer, network service, automatic cleanup of source files or in-place changes. Close the application before replacing its executable. Keep the previous binary if you want to roll back. Only the language choice persists.

This first version reviews functions. Reflection, decorator registration, incomplete inputs and report mismatches can limit conclusions. Check the path and evidence before changing any code. See [testing and limits](docs/testing.md).
