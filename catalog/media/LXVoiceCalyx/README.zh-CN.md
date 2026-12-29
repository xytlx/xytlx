# LXVoiceCalyx 0.1.0 · 离线语音转写与校对

[English](README.md) · [项目目录](https://github.com/xytlx/xytlx/tree/main/catalog/media/LXVoiceCalyx)

用本机 CPU 把录音转为文字，点击句子回听，改好时码后导出字幕，或将文字复制到编辑器。独立桌面程序，识别引擎为 whisper.cpp。

## 首次使用

1. 下载 **LXVoiceCalyx-Windows-x64.zip**，核对校验值，完整解压到个人可写的本地目录。保留 engine 目录，双击 **LXVoiceCalyx.exe**。程序未签名。Source.zip 用于开发。首次界面是英文，右上角可切换为简体中文。
2. 任选下列一个多语种模型，可在其他电脑下载后离线拷入。点击“选择模型”导入，或按原名放在程序旁并重开。程序在识别前核对 SHA-256，不自行下载。

| 模型 | SHA-256 |
|---|---|
| [Small Q5 · 190 MB](https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small-q5_1.bin) | `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb` |
| [Base · 148 MB](https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.bin) | `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` |

3. 打开或拖入一份 WAV、MP3、M4A 或 FLAC。解码依赖 Windows 媒体组件。短录音建议先选英语或普通话，再点“开始转写”。需要口述时，请先获得同意，再点“录音”并选择新 WAV 文件名。点“停止并转写”后等待保存完成再退出。停止前录音只在内存中。若写入失败，请在退出前点“保存录音”并另选新的本地文件名。
4. 点击句子回听，点击波形定位。需要精细定位时在播放头处点“局部放大”。修改文字和起止时码（时:分:秒.毫秒），点“应用修改”。切换句子也会应用有效修改。“还原”放弃未应用的修改。拆分前先放好文字光标。播放头在句内时按该时间拆分，否则按文字位置分配时长。合并会接上下一句。内存中最多保留 100 步撤销。
5. 复制文稿或按所选格式导出 UTF-8 TXT、SRT、VTT。保存草稿会将文字、时码和解码后的音频指纹写入 .lxc。重开时先打开同一录音，再点“打开草稿”。也可导入简单的 UTF-8 SRT、VTT。多行合并为一行，不处理样式、说话人元数据和时码重叠。

Ctrl+O 打开，Ctrl+空格 播放或暂停，F4 回听，Alt+↑/↓ 切换句子，Ctrl+F 搜索，Enter 与 Shift+Enter 逐个定位，Ctrl+Enter 应用，Ctrl+S 保存草稿，Esc 取消处理。界面语言仅英语和简体中文，不修改录音内容或识别文字。

## 环境与恢复

适用于 Windows 10/11 x64，需要 .NET Framework 4.8、Windows 媒体组件和 [Visual C++ v14 x64 运行库](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist)。运行无需编程环境。识别失败请检查模型、运行库、剩余空间以及 engine 文件是否齐全。N 版系统可能需要媒体功能包。解码失败可先转成无压缩 PCM WAV，使用较短的本地路径。

内部使用 16 kHz 单声道，支持 0.1 秒到 2 小时。长音频需要额外内存和临时磁盘空间。请保留备份，意外中断后可重开已保存的草稿。引擎两次报告进度之间读数可能停留。识别可能增删文字、混用简繁体或出现时码偏差，使用前请人工核对。本版无说话人分离、自动备份或 IDE 集成。

程序无需联网或账号。请使用私有本地目录。语言和模型路径保存在程序旁，删除 language.txt 和 model.path 可重置。转写过程中，系统临时目录下会产生 LXV- 加随机编号的文件夹，正常结束或取消会清理临时 WAV 和字幕，异常退出可能残留。录音和草稿未加密。系统文件历史、同步目录和剪贴板同步可能留存内容。请只分享所需的导出文件。

这是首版。将来升级请解压到新目录，核实草稿可用后再处理旧版，保留原录音。许可见 RIGHTS.md 和 THIRD-PARTY.txt。源码包内的 docs/testing.md 说明构建与复测方法。
