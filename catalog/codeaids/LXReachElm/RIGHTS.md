# Rights and distribution

The original LXReachElm code, interface, icon, documentation and synthetic fixtures are distributed under [MIT](LICENSE). The project is independent of Python, Ruff, Vulture, unref, coverage.py, Microsoft and the Model Context Protocol maintainers. No upstream detection rules, test suites, screenshots, fonts or brand artwork are included.

## Windows executable

The build takes a [CPython 3.14.11 Windows embeddable distribution](https://www.python.org/downloads/release/python-31411/) from the Python Software Foundation. The executable includes unmodified python.exe, python314.dll, python314._pth, python314.zip, unicodedata.pyd and LICENSE.txt from that archive. All other archive members are omitted. The application scripts are added alongside those files. The original notices are retained in the payload and can be read through **Licenses**. Python and incorporated components remain under [their own terms](https://docs.python.org/3.14/license.html).

Windows, WPF, .NET Framework, fonts and Visual C++ runtime DLLs are supplied by the system. No standalone Microsoft redistributable is packaged. The Python license file includes conditions for Microsoft code linked into its binaries. Use and redistribution of those binaries are subject to the included notices and restrictions. Redistributors must preserve them and require equivalent protection from downstream users and distributors. The MIT grant applies to the original project files. The source archive contains no runtime binaries.

## Data boundary

Only analyze projects and reports you are authorized to inspect. The analyzer reads local files. Root configuration is supplied by the launching user. Reports contain relative filenames, symbols, locations and evidence. Review this information before sharing. An MCP client may forward results according to its own settings.

The protocol adapter uses the public [stdio transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [tool interface](https://modelcontextprotocol.io/specification/2025-11-25/server/tools). Coverage input follows the [JSON report](https://coverage.readthedocs.io/en/latest/commands/cmd_json.html) format. No third-party MCP or coverage library is bundled.
