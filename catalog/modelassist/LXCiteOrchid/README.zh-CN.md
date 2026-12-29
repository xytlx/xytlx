# LXCiteOrchid｜AI 模型与运行环境引用

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


[English](README.md) · 0.1.1 · [MIT](LICENSE)

把模型和实际运行它的软件分别记清楚。每次运行保留一组参数，可以导出两条引用和对应的方法段落。

## 日常使用

1. 双击 **LXCiteOrchid.html**，右上角选「简体中文」。桌面浏览器即可离线使用，无须装 Node.js 或连接助手。初始三组内容均为虚构示例，编辑后仍会带示例标记。录入自己的数据请点「新建空白项目」。
2. 在「AI 模型」和「运行软件」两个页签分别填写名称、版本或修订、作者或组织、标识、来源链接、发布日期、检索日期和引用键。参数填写在本组下方。多次运行请点「添加运行记录」。
3. 检查两个页签的缺项，引用键冲突时可以点击建议值。右侧选择参考文献、BibTeX、RIS 或方法说明，再复制或下载。默认只输出当前组，勾选「全部记录」可合并导出。
4. 点「保存 JSON」留存整个项目，确认浏览器下载成功后再关闭。下次点「导入 JSON」继续。替换或删除前可选取消。浏览器限制剪贴板时可在弹窗手动复制或直接下载。

页面首次为英文，只在本机记住主动选择的语言。存储不可用时本次切换仍有效。切换只改变界面和生成说明，原始数据保持不变。网页不联网，不检测安装环境，仅读取主动选择的文件。项目不自动保存。

## 引用边界

输出是自制草稿。请先查作者指定的引用或首选论文，再按投稿要求核对。程序不查重、不检索数据库、不验证 DOI，不代替作者指定引用。每项署名按一个完整字面值处理。仅在有依据时输入纯 DOI，也可以使用其他标识。无名称的条目不会进入格式化结果。日期用 YYYY-MM-DD。无效日期、早于发布日期的检索日及格式不合规或内含账号密码的链接会被略去，JSON 保留原记录。

各组独立生成，重复使用同一软件时也会生成多条记录。引用键以英文字母或数字开头，可含英文句点、冒号、下划线和连字符。缺失、非法或重复的键会按全项目顺序生成建议值，比较时忽略大小写。方法草稿方括号内是引用键，投稿前请换成论文采用的引文标记。

BibTeX 使用 UTF-8 的 `@misc` 条目。RIS 将模型记为 GEN，软件记为 COMP。不同文献管理器对版本、日期、标识和 Unicode 的支持不同，导入后请核对。参数保存在方法说明和 JSON 中。

## 可选的命令行和助手接入

需要 **Node.js 20 或更高版本**。完整解压 **LXCiteOrchid-Adapter.zip** 后在该目录打开终端。使用源代码时进入 adapter 目录。运行 `node main.cjs --lang zh-CN --help` 查看帮助。可在 PowerShell 试用下面的虚构样例。

~~~powershell
'{"runs":[{"model":{"name":"Petal","version":"r3","key":"petal"},"software":{"name":"Loom","version":"1.2","key":"loom"},"params":"seed = 27"}]}' | node main.cjs --lang zh-CN --format methods
~~~

预期标准输出如下。

> 使用 Loom（版本 1.2） [loom] 运行模型 Petal（版本 r3） [petal]。运行参数为 seed = 27。

在 Windows 命令提示符或 POSIX shell 中运行 `node main.cjs --lang zh-CN --format report < project.json` 可读取网页保存的项目。report 返回全部结果和警告，bibtex、ris、methods 分别生成对应文本，json 输出原项目。纯文本模式将提醒写入标准错误。命令行和助手服务默认英文，每次用 `--lang zh-CN` 指定中文，独立于网页偏好。

连接助手时，添加本地 stdio 服务，命令选 `node` 或其完整路径。第一个参数是解压后 main.cjs 的绝对路径，后续参数可分别填 `--lang` 和 `zh-CN`。不要加 `--format`。从源码根目录启动的等价命令是 `node adapter/main.cjs --lang zh-CN`。下方仅适用于支持 mcpServers 配置的客户端，请替换路径并重启客户端。

~~~json
{
  "mcpServers": {
    "LXCiteOrchid": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--lang", "zh-CN"]
    }
  }
}
~~~

工具列表应出现 **format_citations**。传入上方项目对象即可批量生成。手动测试可运行 `node main.cjs --lang zh-CN`，逐行输入下列消息，收到初始化响应后再发第二行。

~~~json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"check","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"format_citations","arguments":{"runs":[{"model":{"name":"Petal","version":"r3","key":"petal"},"software":{"name":"Loom","version":"1.2","key":"loom"},"params":"seed = 27"}]}}}
~~~

最后一条响应中 `result.isError` 应为 false，`result.structuredContent` 含两条引用、两组格式化条目和上述中文方法段落。检查 `entries[].issues` 中各条缺项和 `missingParams` 中缺少参数的组号。示例故意省略作者及来源，应能看见对应提示。关闭标准输入可结束服务，移除客户端配置即可断开。

## 限制、隐私与测试

项目含 1 至 20 组 runs，可选布尔值 sample 标记示例。每组必须有 model 和 software 对象，另可含 params 字符串。每项可选字符串 name、version、author、id、date、accessed、url、key，长度上限依次为 200、120、300、300、20、20、1000、80 个 UTF-16 代码单元。params 上限为 2000。来源链接限 HTTP(S)。元数据请使用单行，格式化时换行会转为空格。导入文件、命令行输入和单条 MCP 消息均限 UTF-8 的 1 MiB。结构错误或未知字段会被拒绝。

适配器仅处理标准输入，不访问网址、执行命令或自动修改客户端配置。助手客户端可能记录或发送输入和结果，请勿填入密钥、私人链接或敏感资料。首版无旧数据迁移，升级前保留原网页、适配器和 JSON 副本以便回退。

解压 **LXCiteOrchid-Source.zip**，在项目根目录用 `node build.cjs` 重建网页，运行 `node --test tests/core.cjs tests/adapter.cjs`。具备 Playwright 和对应桌面浏览器时，运行 `node tests/browser.cjs "HTML文件绝对路径" msedge` 或将 msedge 改为 chrome。详见[实测记录](docs/testing.md)和[权利说明](RIGHTS.md)。
