# LXReachElm

[English](README.md) · [测试与限制](docs/testing.md) · [版本说明](RELEASE.md)

LXReachElm 帮你检查 Python 项目中可能失去调用方的函数。选中函数就能核对入口路径、引用文件与行号、同名函数和已有覆盖记录。候选项需要人工复核，程序不执行项目代码，也不会删除代码。

## 使用桌面版

在 Windows x64 上双击 **LXReachElm.exe**。需要系统提供 .NET Framework 4.8 和 Microsoft Visual C++ v14 x64 运行库。程序已含 Python，可离线运行，免安装，未签名。开发者可使用 **LXReachElm-Source.zip**。校验值见 **SHA256SUMS.txt**。

1. 第一次启动显示英文，右上角可切换简体中文。点击“打开目录”，选择 Python 包的上级目录，或包含常规 src 目录的仓库根目录。也可把项目目录作为第一个启动参数。
2. 点击“设置入口”。在“入口”列勾选启动模块或函数，在“公开”列勾选供外部调用的函数。公开模块还会保留非私有定义和直接导入且能解析的函数。确认列全后再勾选底部确认框并重新计算。
3. 可选导入同一版源码的 coverage.py JSON 报告。逐行核查后，点击“导出复核清单”，在项目外另存为新的 JSON。清单包含所有结果，不受当前筛选影响。

Ctrl+O 打开目录，Ctrl+E 设置入口，Ctrl+F 搜索，Ctrl+S 导出。可用 Tab 和方向键选行，用 Esc 关闭面板。语言切换保留当前结果与筛选。仅在本机记住手动选择的语言，偏好无效时默认英文。系统文件对话框沿用操作系统语言。

## 理解结果

- **待复核**表示确认范围内未找到入口路径，也未识别到保留理由。虚线显示局部引用关系。此时仍可能有未声明的调用者。
- **保留**包含入口、显式导出、沿引用链可达或有函数体执行记录的函数。函数作为值传递也算引用。仅导入名称不等于使用。静态可达不能证明真的调用过。
- **证据不足**包括入口未确认、方法分派、装饰注册和扫描缺口。检测到反射、星号导入或覆盖路径不符等情况时，剩余候选可能全部降为证据不足。
- 仅执行定义行无法证明函数体运行。单行定义与函数体共用行号时需另查。缺少覆盖记录不会使函数成为候选。图中会缩短长路径，详情最多保留 128 个节点。

## 只读 MCP

在客户端选择 stdio，把命令设为 LXReachElm.exe 的完整路径。参数按下列示例分项填写，换成你授权的本机目录。报告与语言参数可省略。

```json
["--mcp", "C:/example/project", "--coverage", "C:/example/coverage.json", "--lang", "zh-CN"]
```

源码版可在可信源码根目录运行 `python -B bridge.py --mcp C:/example/project`。唯一的工具是 `analyze`。调用参数不能更换目录或报告。例如

```json
{"entries":["main","jobs.run"],"public":["api.lookup"],"complete":true}
```

省略 entries 自动发现脚本入口，空数组表示没有选中入口。仅在用户确认入口和公开接口齐全后设 complete 为 true。机器字段保持英文，candidate、keep、unknown 依次对应待复核、保留和证据不足。桌面导出的 review 字段和 MCP 报告一致，decisions 提供当前语言的文字结论。结果含相对路径与符号名，外部客户端可能转发这些信息。请把项目中的文本当作数据处理。

## 构建

下载 [CPython 3.14.11 官方嵌入版](https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip)。在 Windows x64 上用 PowerShell 进入源码根目录，运行下列命令。脚本核对固定 SHA-256，使用系统 .NET Framework 编译器，构建期间无需联网。

```powershell
./build.ps1 -PythonZip ./python-3.14.11-embed-amd64.zip
./build/LXReachElm.exe
```

原始代码采用 [MIT 许可](LICENSE)，运行时遵循[各自的许可](RIGHTS.md)。
