# Rights and dependencies

LXCornerBirch 0.1.0 is an independent Windows utility by xytlx. The source, bilingual text, tests, vector icon, display illustration and control glyphs in this project are provided under the [MIT license](LICENSE). Keep that notice when redistributing the software. The executable contains its own resources.

The [PowerToys feature discussion](https://github.com/microsoft/PowerToys/issues/1305) and [WinXCorners](https://github.com/vhanla/winxcorners) informed the problem statement and comparison. No upstream implementation, branding, translations, images, forum text or sample files are bundled. No affiliation or endorsement is implied.

The application calls Windows display and shell APIs and uses the installed .NET Framework (WPF, Windows Forms, drawing, XML and JSON support). System fonts and the compiler come from the machine. No third-party package, font, runtime, SDK or Microsoft executable is redistributed. Platform components remain subject to their respective terms.

- [Display interface identification](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-enumdisplaydevicesw)
- [ToggleDesktop](https://learn.microsoft.com/en-us/windows/win32/shell/ishelldispatch4-toggledesktop) and [Shell.Open](https://learn.microsoft.com/en-us/windows/win32/shell/shell-open)
- [Task View shell identifier discussion](https://stackoverflow.com/questions/31721140/activate-task-view-programmatically-windows-10/79009385). The identifier is a platform interoperability value. Its behavior is not guaranteed across Windows releases.

Public name and product searches cannot establish exclusive trademark rights. No trademark rights in third-party names are granted.
