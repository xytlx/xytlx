# LXCursorFrame

**0.1.1**  调整了窗口颜色，保留原有文件和偏好设置。


[English](README.md) · [简体中文](README.zh-CN.md)

先框选屏幕区域，再用倒计时展开菜单、触发悬停提示，或把鼠标移到文字上。程序截取一张包含鼠标指针的图片，预览后由你决定是否保存。

![英文首屏与延时选项](docs/preview.png)

## 启动

1. 使用 Windows 10 1703 或更高版本、Windows 11 的 x64 电脑，系统需具备 .NET Framework 4.8 或更高版本。从发行附件选择 `LXCursorFrame-Windows-x64.zip`。源码压缩包供自行构建使用。
2. 选择“全部解压”，打开解压后的文件夹，双击 **LXCursorFrame.exe**。程序未签名，运行前请核对来源和 `SHA256SUMS.txt` 中的校验值。
3. 首次打开为英文，点击右上角 **简体中文** 即可切换。可以随时切回 English。系统文件保存窗口的语言由 Windows 决定。

## 操作

- 选 3、5 或 10 秒，点击 **选择区域**，拖动框选，松开鼠标开始计时。框选时按 Esc 或单击右键可取消。
- 在倒计时结束前展开菜单或移动指针，保持静止。点击计时窗的 **取消** 可中止。截取前计时窗会关闭。
- 用 **实际像素** 查看细节。**原区重拍** 成功后会替换预览。**放弃截图** 清空预览，之后可以重新选区。已保存的文件仍保留。
- 点击 **保存 PNG** 或按 Ctrl+S，选择可写的文件夹和新的文件名。程序不会覆盖已有文件。取消保存仍会保留预览。

## 范围与隐私

程序只在手动操作后截图一次。预览留在内存，保存需手动确认。无剪贴板操作、后台录屏、全局快捷键或上传功能。分享前请检查隐私和使用权限。Windows 可能保留系统文件对话框记录。

程序只把手动选择的语言记在 `%LOCALAPPDATA%\LXCursorFrame\language.txt`。无记录或记录无效时默认英文，无法写入时仍能在本次使用中切换。关闭后删除解压文件即可移除程序。删除语言文件可恢复初始偏好。

选区最小 2 × 2 像素，最多 4000 万像素。跨屏按物理像素处理，显示器之间的空隙填黑。显示器布局变化后请放弃旧预览再框选。受保护的内容可能为空白，应用也可能隐藏或自行绘制指针。屏幕和指针分别采样，快速移动可能产生偏差，动画指针取首帧。鼠标的 I 形指针和闪烁的输入插入符是两个不同对象。使用特殊指针、混合缩放或远程桌面时，请先检查预览。

## 构建与验证

在源码目录使用 64 位 Windows PowerShell 5.1 执行。构建通过系统自带的 C# 编译器及框架程序集生成 `bin\LXCursorFrame.exe`。

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File tests/verify.ps1 -Exe bin/LXCursorFrame.exe
```

[测试范围](docs/testing.md) · [版本说明](docs/release.md) · [权利说明](RIGHTS.md) · [MIT 许可](LICENSE)
