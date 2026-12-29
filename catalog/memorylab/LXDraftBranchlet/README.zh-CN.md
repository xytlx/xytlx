# LXDraftBranchlet · 对话分支试写

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


回到任意一轮改写问题，保留原路线。两条路线可以逐轮对照、接着写草稿，最后只导出一条路线，或保存整棵树供下次继续。

[English](README.md) · [测试记录](docs/testing.md) · [MIT 许可](LICENSE)

## 日常使用

双击 **LXDraftBranchlet.html**，用桌面浏览器打开。无需安装、登录、联网或配置助手。首次打开为英文，右上角可切换到简体中文。切换不会翻译现有内容。想试中文样例，切换后点“载入示例”。

1. 点图中任意消息，或点对照区的“改写”。修改内容后点“创建分支”。原路线和后续回复保留，新草稿成为路线 B 的终点。
2. 点“接续”在所选消息后继续写。你可以代拟助手回复，内容始终标为草稿。程序不会发送问题或生成回答。用两列下拉菜单或图中消息指定 A、B 终点。“显示共同轮次”可查看相同的上文。左右按深度对齐，高亮不同的字词，长文本可能整轮高亮。
3. 关闭前点“导出”，选择“整棵树”，确认文件已下载。下次点“导入 JSON”继续。只导出路线 A 或 B 时，文件仅含所选终点及祖先消息，保留草稿标记。

## 使用自己的对话

点“新建”从第一个问题开始，或选择“导入 JSON”，打开 UTF-8 文件或粘贴单段文本对话。可用下面的例子试写。

```json
{"title":"下午茶","messages":[{"role":"user","content":"喝茶吗？"},{"role":"assistant","content":"想喝哪一种？"},{"role":"user","content":"红茶。"}]}
```

- 网页支持直接粘贴 messages 数组、含 messages 的对象、含父级引用的单个 mapping 对象或本工具保存的树。mapping 的键为节点 ID，各项包含 parent 和 message，根节点 parent 为 null。程序会先校验关系，再跳过无消息的虚拟根和明确隐藏的空系统占位。消息可用 author.role 与纯文本 content.parts，也可用 role 和 content。多段文本以换行连接，若有 children 必须与父级引用一致。
- 整树含 nodes（id、parent、role、content、draft）和左右终点 left、right。首轮的多个版本均用 null 父级。线性消息可省略 ID。ID 允许 1 至 128 个英文字母、数字、下划线、波浪号、冒号、点和短横线，不能以点开头。角色支持 user、assistant、system、developer、tool、function。会忽略额外元数据，请保留原件。
- 每次输入最多 4 MiB，嵌套至多 64 层，整理后的整树最多 1 MiB、1,000 条消息，每条消息最多 32,000 个 UTF-16 单元，标题最多 240 个。一次只导入一段对话，不支持整个账号归档、附件或图片。拒绝错误结构、重复键或 ID、孤儿节点、循环和空消息。
- 程序只读你主动选择或粘贴的内容，不改原文件和上游记录。工作内容只在当前标签页内。本机浏览器仅记住明确选择的界面语言，偏好无效时回到英文，无法存储时只在当前页生效。下载的是明文 JSON，分享前请检查内容。

## 可选的本机助手接入

网页可独立完成全部试写和对照。助手接入使用另一个文件 **LXDraftBranchlet-Adapter.zip**。需要 Node.js 20 或更新版本，无其他依赖。解压后保持各文件在同一目录，用 `node main.cjs --help` 查看帮助。在源码根目录可运行 `node adapter/main.cjs` 启动服务。

在支持 MCP 的客户端中手动添加 stdio 服务。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。需要中文说明时，再依次增加两个参数 `--lang` 和 `zh-CN`。默认英文，设置只改变工具描述、帮助与错误文案，协议键名、ID 和原始文本保持不变。

服务启动后静默等待输入，使用 MCP 2025-11-25。它不读取网页状态或磁盘对话，不自动配置客户端。每次调用都要显式传入图。客户端可能另行记录或发送数据，请先核对客户端设置。

按顺序向标准输入写入下列请求，每条一行。收到初始化响应后再发送初始化完成通知。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"example","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"create_branch","arguments":{"graph":{"messages":[{"id":"a","role":"user","content":"Tea?"},{"id":"b","role":"assistant","content":"Which kind?"},{"id":"c","role":"user","content":"Black."}]},"nodeId":"c","mode":"rewrite","content":"Green."}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"extract_path","arguments":{"graph":{"nodes":[{"id":"a","parent":null,"role":"user","content":"Tea?"},{"id":"b","parent":"a","role":"assistant","content":"Which kind?"},{"id":"c","parent":"b","role":"user","content":"Black."},{"id":"m4","parent":"b","role":"user","content":"Green.","draft":true}]},"nodeId":"m4"}}}
```

应收到编号 1、2、3、4 的响应。编号 3 的 `result.structuredContent` 返回整棵树，原节点 c 保留，草稿 m4 的父节点为 b。编号 4 的 `result.structuredContent.messages` 依次包含 a、b、m4。实际连续调用时，把返回的树作为下一次的 graph。改用 `continue` 可在指定消息之后接续。单独使用命令行的方法见[适配器说明](adapter/README.md)。

## 源码与复验

解压 **LXDraftBranchlet-Source.zip**，进入源码根目录，运行 `node build.cjs` 即可用内建模块重建相同的 HTML。运行 `node --test tests/core.cjs tests/adapter.cjs` 检查核心功能和适配器。浏览器复验另需 Playwright 和桌面浏览器，见[测试范围和命令](docs/testing.md)。

0.1.1 为首版候选。更换版本请保留原件和整树备份。停用时移除客户端手动添加的服务条目并删除独立程序文件即可。[权益与兼容说明](RIGHTS.md)。
