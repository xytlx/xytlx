# LXBranchCorm 0.1.1 · 工作树位置与基线规划

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把多项任务安排到不同盘符和目录，在创建 Git 工作树前检查分支与路径冲突。可逐项复核命令，导出 JSON 计划。[English](README.md)

## 日常使用

1. 双击 **LXBranchCorm.html**，用桌面浏览器打开。无需网络，也无需安装 Node。首次打开为英文，点击右上角 **简体中文** 即时切换。浏览器能保存偏好时，下次沿用你的选择。首次看到的 Atlas 是虚构示例。
2. 点击 **新建计划**。在自己的 Git 仓库内分别运行以下两条只读命令，把完整输出粘贴到对应框中。其他已占用的目录可另填，每行一个绝对路径。点击 **应用清单**。

```sh
git branch --format="%(refname:lstrip=2)"
git worktree list --porcelain
```

3. 填任务名，选择本地基线并填写新分支，或点击 **复用分支** 选择空闲分支。根目录可填 `F:/Reviews` 或 `/Volumes/SSD`，单层目录名可填 `Atlas QA`。点击 **添加任务** 可为下一项选择不同的位置和基线。**编辑清单** 可更新仓库信息并保留任务。
4. 在任务列表或目录图中逐项查看冲突。修正后核对 PowerShell、POSIX 或参数表。点击 **导出计划** 下载 JSON，`input` 保存清单和任务，`plan` 保存检查结果。冲突项保留原因，不生成命令。刷新或关闭页面会丢失编辑，先导出再离开。**载入示例** 可回到初始样例。

## 命令行与助手接入

只有需要批处理或连接助手时才需要 Node.js 20 或更高版本。将 **LXBranchCorm-Adapter.zip** 解压到独立文件夹，在其中打开终端。使用源码时，先进入 `adapter/`。无需安装其他包。

在 PowerShell 7 中试运行

```powershell
node main.cjs --help --lang zh-CN
Get-Content -Raw -Encoding utf8 example.json | node main.cjs --plan --lang zh-CN
```

在 POSIX shell 中试运行

```sh
node main.cjs --plan --lang zh-CN < example.json
```

复制 example.json 后修改副本，或取网页导出的 `input` 对象作为输入。命令行直接返回计划，退出码 0 表示可复核，2 表示存在冲突，1 表示输入或用法无效。命令行和服务每次启动默认英文，添加 `--lang zh-CN` 切换说明与提示。网页偏好不会改变服务语言，JSON 字段名、命令和输入内容保持原样。

### 手动连接 MCP

在支持本地 stdio 的客户端中新增服务器，命令填 `node`，第一个参数填解压后的 `main.cjs` 完整路径，例如 `D:/Tools/BranchCorm/main.cjs`。如需中文，再依次加两个参数 `--lang` 和 `zh-CN`。下面以使用 mcpServers 的客户端为例，请替换路径。保存后重新连接，检查工具列表中是否有 `plan_worktrees`。

```json
{
  "mcpServers": {
    "branchcorm": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs"]
    }
  }
}
```

解压后直接运行 `node main.cjs` 会等待协议消息。源码根目录的等价命令是 `node adapter/main.cjs`。支持 MCP 2025-11-25 和 ping，每行一个 UTF-8 JSON-RPC 消息。以下四行可以依次发给进程复核。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_worktrees","arguments":{"branches":["main","dev"],"worktrees":"worktree /code/atlas\nHEAD 1111111111111111111111111111111111111111\nbranch refs/heads/main\n","tasks":[{"name":"Search","mode":"new","base":"dev","branch":"feat/search","root":"/mnt/SSD","folder":"Atlas QA"},{"name":"Review","mode":"reuse","branch":"dev","root":"/mnt/SSD","folder":"review"}]}}}
```

第二行是通知，没有响应。编号 3 的结果应为 `isError: false`，`structuredContent` 内 `ready` 为 2、`blocked` 为 0，`rows` 内的两组 `argv` 如下。文本结果与结构化结果一致。

```json
[["git","worktree","add","-b","feat/search","/mnt/SSD/Atlas QA","refs/heads/dev"],["git","worktree","add","/mnt/SSD/review","dev"]]
```

将第二项改为复用 `main`，该项会返回 `busy`。有冲突时 `isError` 为真，仍能查看其他项。输入内容有误会返回工具错误，协议格式有误会返回 JSON-RPC 错误。

## 输入、限制与隐私

- 每次使用同一仓库的最新本地分支短名、完整工作树清单和可选的 `occupied` 路径。分离 HEAD、裸仓库、锁定和可清理记录仍保留占用。没有首次提交、带 C 风格引号的记录、残缺或相互矛盾的清单可能使整批停止。
- 每项填简短的 `name`、绝对根目录 `root`、单层目录 `folder`、本地分支短名 `branch` 和 `mode`。新建选 `new` 并填大小写完全匹配的 `base`，复用选 `reuse` 并省略基线。检查分支前缀、已检出分支、重复和父子目录。任务间冲突会在两边标出。
- 名称采用保守字符集，支持中英文、组合标记、数字、空格、点、下划线、连字符、加号、等号、@ 和英文单引号，仍须符合路径及分支规则。分支不能含空格。拒绝相对路径、UNC、命令运算符、越界路径、修订表达式、远程基线和首尾空白。盘符路径统一使用正斜杠。比较时规范化 Unicode 并忽略大小写，可能拒绝部分实际合法的名称。
- 每批最多 100 项任务、2,000 个分支、1,000 个工作树和 1,000 个其他占用路径。清单原文最多 262,144 个 UTF-16 单元，任务名、分支、根目录、目录名分别上限 100、240、1,024、255 个单元。路径分段限制为 255 个 UTF-8 字节。适配器每次命令行输入或单行协议消息最多 1 MiB。
- 仅按清单预检。运行前自行核实目标磁盘、符号链接、挂载别名、权限、空间、Git 版本及同名标签。两种引用格式不会转换操作系统路径。程序不执行命令、不移动工作树、不修改客户端设置。
- 工具不联网、不读取凭据、不扫描磁盘、不自动保存报告。网页仅在明确选择时保存语言。复制和导出由你触发。计划含路径和分支名，注意保密。把清单交给助手前请核实客户端自身的数据处理方式。

## 源码与复测

解压 **LXBranchCorm-Source.zip**，进入项目目录，运行 `node build.cjs` 重建 HTML。用 `node --test tests/core.cjs tests/adapter.cjs` 复测。浏览器要求和实测环境见[测试记录](docs/testing.md)。可用 SHA256SUMS.txt 逐项核对下载文件。初版无迁移要求，停用时移除本地副本和自行添加的客户端条目即可。

[MIT 许可](LICENSE) · [独立兼容说明](RIGHTS.md)
