# Rights and sources

LXTileRecess 0.1.0 is an independent utility by xytlx. The original implementation, window layout, icon paths, interface text, documentation, fixtures and screenshots are distributed under the [MIT license](LICENSE). Retain its copyright and permission notice in copies and substantial portions.

## Materials

- The C# and XAML are written for this project. The UI uses native WPF controls with a custom checklist, zone renderer and puzzle artwork.
- The executable icon is rendered at build time from the original paths in [icon.svg](icon.svg). The English screenshot shows the running WPF interface with self-created test windows. It contains no desktop capture, third-party artwork or personal documents.
- Windows supplies WPF, .NET Framework, the compiler, native window APIs and installed fonts. None of these components are redistributed. There are no downloaded packages, external icons, web fonts or embedded media.
- The tests implement their own private desktop launcher and create their own windows. No third-party test framework is included.

## Functional research

[An automatic tiling request](https://github.com/microsoft/PowerToys/issues/2694) and [a related reflow discussion](https://github.com/microsoft/PowerToys/issues/46108) helped identify the task. [FancyZones](https://learn.microsoft.com/en-us/windows/powertoys/fancyzones) and [GlazeWM](https://github.com/glzr-io/glazewm) were considered as existing options. No code, examples, assets, branding or layouts were taken from those products.

API behavior was checked against Microsoft documentation for [window positioning](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setwindowpos), [placement](https://learn.microsoft.com/en-us/windows/win32/api/winuser/ns-winuser-windowplacement) and [DPI awareness](https://learn.microsoft.com/en-us/windows/win32/hidpi/high-dpi-desktop-application-development-on-windows). Product names identify their respective owners. No affiliation or endorsement is implied.
