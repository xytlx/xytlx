# LXParaReedlet 长文分段跟读助手

**0.1.1**  调整了窗口颜色，保留原有文件和偏好设置。 修复小窗口缩放产生的尺寸偏差。


[English](README.md) · [简体中文](README.zh-CN.md)

粘贴长文或 Markdown，跳过代码块，由本机语音逐段朗读。当前段落会高亮显示。点选任意一段即可回到那里，方便对照原文反复听。

## 开始使用

1. 使用装有 .NET Framework 4.8 或更新版本的 Windows 10 或 11 x64。下载 **LXParaReedlet-Windows-x64.zip**。名称中带 Source 的压缩包用于自行构建。
2. 程序未签名，请先确认来源，并按 SHA256SUMS.txt 核对下载包。解压到可写文件夹，双击 **LXParaReedlet.exe**。无需安装或登录。
3. 首次打开为英文。点击右上角 **简体中文** 切换，点 **English** 可切回。界面语言与朗读声音独立，切换时保留原文、字号、位置和播放状态。
4. 点击 **试用示例** 或按 **Ctrl+V** 粘贴原文。选择 **进入阅读**，检查左下角的声音是否适合原文，再点 **朗读**。

## 分段与回听

- 默认用空行分段。笔记如果每行都是独立内容，打开 **每行独立成段**。
- 默认跳过使用三个及以上反引号或波浪号围起的代码，以及用四个空格或制表符缩进的行。围栏没有闭合时，后续内容都会被跳过。如果缺段，点击 **编辑原文**，检查围栏或关闭 **跳过代码块**。
- 基本标题和列表项会单独分段，简单链接保留显示文字，双星号加粗保留正文。其他 Markdown 标记可能留在阅读文本中。超长段落会拆为每段最多 600 个 UTF-16 代码单元的短段。编辑区保留原文。
- 点击段落可跳转，弯箭头可重听。**A−** 和 **A+** 将字号调至 16 至 40。语速按 Windows 档位调整。播放时更换声音或语速会从本段开头重读，暂停时调整则回到就绪状态。
- **保存文本** 会写出 UTF-8 阅读文本，段落间留空行。导出文件不含已跳过的代码块或音频，需要原始格式时请另存原文。

| 操作 | 快捷键 |
| --- | --- |
| 进入阅读，随后朗读或暂停 | Ctrl+Enter |
| 上一段或下一段 | Alt+← 或 Alt+→ |
| 重听本段 | Ctrl+R |
| 停止并保留位置 | Esc |
| 调整字号 | Ctrl 加上加号或减号 |
| 保存阅读文本 | Ctrl+S |
| 帮助 | F1 |

## 语音与隐私

仅使用已安装且本机数据可用的兼容 Microsoft 桌面 SAPI 语音。Windows 其他功能可用的语音可能不会出现在列表中。若朗读失败，请尝试其他匹配声音。没有合适的声音时仍可放大文字、选段和手动翻阅。

程序不发起网络请求，不下载声音，不录音。除主动保存的文本外，原文只在当前会话中保留。仅将明确选择的界面语言写入 `%LOCALAPPDATA%\LXParaReedlet\language.txt`。无法保存时本次仍可切换。卸载时删除解压文件和可选语言偏好即可。

## 构建和验证

在源码目录使用 64 位 Windows PowerShell 5.1。

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File tests/verify.ps1 -Exe bin/LXParaReedlet.exe
```

参阅[测试说明](docs/testing.md)、[版本说明](CHANGELOG.md)、[权利与依赖说明](RIGHTS.md)和 [MIT 许可](LICENSE)。
