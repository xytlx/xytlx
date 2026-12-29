# Rights and dependencies

LXPinLupine 0.1.0 is an independent MIT-licensed project by xytlx. The application code, interface, translations, lupine icon, documentation and synthetic test data are original. The executable embeds LICENSE and this notice.

The following components are used locally and distributed separately by their maintainers.

| Component | Role and reference |
| --- | --- |
| Windows and .NET Framework 4.8 | Operating system, WPF, native dialogs, system fonts and compiler. No runtime or font files are redistributed. [WPF](https://learn.microsoft.com/en-us/dotnet/desktop/wpf/overview/) |
| CPython 3.11 or later | The user's interpreter supplies the standard library. Tested with 3.12.14, including [tomllib](https://docs.python.org/3/library/tomllib.html). [PSF license and bundled notices](https://docs.python.org/3/license.html) include the parser's Tomli provenance. No parser source is vendored. |
| uv | The user's executable resolves and verifies locks. Tested with [uv](https://github.com/astral-sh/uv) 0.14.0, MIT OR Apache-2.0. No binaries or dependencies from uv are included. |

[uv's documentation](https://docs.astral.sh/uv/concepts/projects/sync/) and public discussion of [dependency updates](https://github.com/astral-sh/uv/issues/6794) informed the scope. No upstream patch, branding or sample assets are reused. Names of third-party tools and services identify interoperability only. There is no endorsement or affiliation.

The user retains responsibility for rights to projects, private metadata, local wheels and any exported files. [PyPI terms](https://policies.python.org/pypi.org/Terms-of-Service/) apply when choosing its index.
