# LXShotMeridian · 照片时区错位诊断

[English](README.md) · [简体中文](README.zh-CN.md)

两台相机拍到了同一瞬间，合并相册后却相差几分钟，甚至错开一天。可以用这款离线工具对照 JPEG 的原始时间、偏移和文件修改时间，预览统一时区后的顺序，再导出疑点清单。程序不会改写原图。

![两台相机的自制码头场景样本，时差七分三十秒，校准预览跨过午夜](docs/preview.png)

## 打开程序

1. 在装有 .NET Framework 4.8 或更高版本的 Windows x64 电脑上选择 **LXShotMeridian-Windows-x64.zip**。源码包用于自行构建。
2. 核实文件来源，可用 **SHA256SUMS.txt** 比对 ZIP 摘要。程序未签名。右键选择“全部解压”，打开解压后的文件夹，双击 **LXShotMeridian.exe**。无需安装或登录。
3. 首次启动为英文。点右上角“简体中文”，再点“试用示例”和“以 A 校准 B”，可以看到 B 的时间跨过午夜。点“清空”后即可导入自己的照片。

## 对照自己的照片

1. 点“添加 A”和“添加 B”，分别多选同一台相机拍摄的本地 JPEG，每台最多 500 张。替换会更换该侧整批照片。在“所选照片”中找到同一瞬间，缩略图可悬停查看。
2. 指定“显示时区”。原始拍摄时间和 EXIF 偏移保留原值。文件修改时间按 UTC 展示，复制可能使它变化，程序不把它当作拍摄时间。
3. 只有确定某台相机当时设置的时区，才在“缺少偏移时”一行选用它。它只用于该侧缺少偏移的照片。如果中途换过设置，请分批核对。夏令时回拨造成的重复时刻需逐张选择第一次或第二次，跳过的时刻保留为未知。星号表示时区规则可能变化，换算结果附拍摄时的实际偏移。
4. 上方时差等于 B 减 A。确认同一瞬间后点“以 A 校准 B”，程序固定基准，并把 A 减 B 的差值加到时刻已知的 B 照片上做预览。白圈表示当前 A 照片的时刻。可继续切换照片复核，取消校准、更改相机时区或重复时刻、替换批次都会清除校准。
5. 点“导出疑点清单”，使用新的 TXT 文件名。报告汇总两台相机需核对的照片、已设置的基准和受影响的预览。跨日或文件修改时间不同都可能有正常原因。分享前请检查文件名和时间信息。

单对照片只能估计固定时差。基准选错、时钟漂移或相机中途调时，都会影响结果。程序不猜拍摄地点，不修改照片或文件时间。

## 范围与隐私

0.1.0 读取 JPEG 的 EXIF DateTimeOriginal 和 OffsetTimeOriginal，精确到秒。缺失、格式错误或存在歧义时可能无法换算。不读取 RAW、视频、旁车文件、定位或亚秒字段。历史时区规则来自当前 Windows 系统，数值偏移不能唯一确定地区。元数据扫描有上限，大图或不支持的 JPEG 可能没有缩略图，预览方向可能沿用原始像素排列。

无需联网。切换语言会保留当前选择，系统文件对话框沿用 Windows 语言。程序仅把手动选择的语言存到 `%LOCALAPPDATA%\LXShotMeridian\language.txt`，无法保存时本次仍然有效。清空或关闭后不保留照片选择。卸载时删除解压文件夹，可按需删除语言偏好。报告留在自行选择的位置。

## 自行构建与复测

在源码目录使用 64 位 Windows PowerShell 5.1 和系统 .NET Framework 编译器。

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXShotMeridian.exe
```

参阅[测试范围](docs/testing.md)、[版本说明](CHANGELOG.md)、[素材与依赖](RIGHTS.md)和 [MIT 许可证](LICENSE)。
