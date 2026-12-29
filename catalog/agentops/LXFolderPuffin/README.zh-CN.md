# LXFolderPuffin 开源仓库分组目录生成器

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把已确认公开的 GitHub 仓库整理成多层目录，生成可贴进个人主页的 Markdown，或可搜索的独立网页。

[English](README.md) · 0.1.1 · [MIT](LICENSE)

## 日常使用

1. 双击 **LXFolderPuffin.html**，选择右上角的 **简体中文**。无需安装、联网或登录。首屏是合成示例。点 **导入**，粘贴下方 CSV 后点 **应用**，示例就会被替换。
2. **新建文件夹** Ocean，再新建 Maps 并将上级设为 Ocean。打开 **分类规则**，选择“主题为”，输入 coast，选择 Ocean / Maps，依次点 **添加规则** 和 **应用**。bay/iris 会进入 Maps，bay/reed 留在“未归类”，私有记录被排除。
3. 名称按包含匹配，主题和语言按完整值匹配。忽略大小写，第一条匹配的规则生效。选择仓库可手动指定位置，优先于规则，也可恢复“跟随规则”。点铅笔可修改标题或文件夹名称、上级。用箭头按钮或聚焦条目后按 Alt + ↑ / ↓ 调整同级顺序。本次会话可撤销最近 15 步。
4. **保存项目** 下载 JSON，保留规则和排序。下次先导入该文件，再导入新清单并勾选 **合并到当前项目**。只在本地保存项目文件，避免把规则和额外数据公开。
5. 检查右侧后选 **导出**，在浏览器下载列表取回 README.md 或 index.html。选取需要的 Markdown 内容放进个人主页 README，保留原有章节。双击 index.html 可离线搜索，也可以自行托管。程序不会更改 GitHub 仓库页或自动发布。

```csv
full_name,visibility,language,topics,description
bay/iris,public,Go,coast,Map tidal channels.
bay/reed,public,JS,notes,Survey notebook.
bay/hide,private,Go,coast,Excluded.
```

## 输入与限制

- 支持 UTF-8 文件或粘贴的 JSON 数组、单条仓库对象、含 repositories 数组的对象、带表头 CSV 或每行一个 owner/repo 或 https://github.com/owner/repo 链接。仓库标识可用 full_name、nameWithOwner、html_url。可附 language、description、topics。主题可为数组或用逗号、竖线、分号分隔的字符串。CSV 中含逗号的字段要加双引号。
- 结构化数据需明确标出 `visibility: "public"` 或 `private: false`，也接受 isPrivate。私有、内部、未知和冲突记录默认排除。只有自行核实全部裸链接公开后才勾选确认。工具无法离线验证实际可见性、所有权或分享许可。
- 按 owner/repo 忽略大小写合并。新资料更新元数据，保留手工位置、排序和本次未列出的仓库。新清单中标为非公开或无法确认的条目会移除同名旧记录。同一批内存在冲突时排除，否则采用最后一条。改名后的旧条目需手动移除。公开输出不含空目录和规则，包含未归类的公开仓库。
- 最多 1,000 行、200 个文件夹、六层、100 条规则。每个仓库最多 30 个主题。文件夹同级不能重名。文件夹名及单个主题最多 60 字符，标题 80，描述 500。文件最大 8 MB，清单最多 200 万个 UTF-16 单元，整理后的项目最多 190 万个单元。Markdown 最深一级用“父级 / 子级”标题显示。
- 首次使用和无效偏好默认为英文。网页只在本机浏览器记住明确选择的语言，移动文件后偏好可能变化。存储不可用时仍允许临时切换。工作内容不会自动保存。界面、默认标题和未归类标签随语言切换，用户命名、代码和原始数据保持原文。点击仓库链接才会访问外部网站。升级前保留原项目副本，回退时用原版本打开副本。无需卸载程序。

## 接入助手或使用命令行

只用网页可跳过本节。若要在助手中生成目录，请准备 Node.js 20 或更新版本，解压 **LXFolderPuffin-Adapter.zip**，保留所有文件。在解压目录打开 PowerShell。使用源码时先进入 adapter 目录。

```powershell
node main.cjs --lang zh-CN --help
Get-Content -Raw -Encoding utf8 sample.json | node main.cjs --cli
Get-Content -Raw -Encoding utf8 sample.json | node main.cjs --cli --json --lang zh-CN
```

在 macOS 终端可用 `node main.cjs --cli < sample.json`。命令行从标准输入读到结束，默认输出 Markdown，加 --json 输出完整结果。输入支持原始清单或 sample.json 所示的工具参数对象。规则的 field 可为 topic、language 或 name，value 是匹配值，folder 用斜杠分层。只有核实裸链接均公开后才设置 confirmLinks 为 true。编辑项目和生成独立网页请用图形界面。

手动在支持 MCP 的客户端新增本地标准输入输出服务，命令填 node，第一个参数填解压后 main.cjs 的绝对路径。源码根目录运行命令为 `node adapter/main.cjs`。不带 --cli 会等待协议消息。要中文说明，在客户端把 --lang 和 zh-CN 分为两个参数保存。默认或无效语言为英文。服务不写偏好或修改客户端。下面第一段适用于支持 mcpServers 的客户端，请替换示例路径，Windows 路径可用正斜杠。重连后应看到 build_directory。第二段是初始化完成后的请求，图形客户端只需提供 arguments 中的对象。

```json
{
  "mcpServers": {
    "LXFolderPuffin": {
      "command": "node",
      "args": [
        "/absolute/path/to/main.cjs",
        "--lang",
        "en"
      ]
    }
  }
}
```

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"build_directory","arguments":{"inventory":"full_name,visibility,language\nbay/iris,public,Go\nbay/reed,public,JS\nbay/hide,private,Go","rules":[{"field":"language","value":"Go","folder":"Sea/Logs"}]}}}
```

返回的 result.content[0].text 为 JSON 文本。目录树为 Sea → Logs → bay/iris，unclassified 为 ["bay/reed"]，skipped 为 1，Markdown 含 `[bay/iris](https://github.com/bay/iris)`。私有条目不会返回。协议版本为 2025-11-25，每行一个 UTF-8 JSON-RPC 对象，单次消息最多 400 万个 UTF-16 单元。工具只接受文本清单，不读取路径、不联网、不执行输入。助手客户端自身可能把内容发给服务提供方，接入前请确认其隐私设置。

## 源码与复测

解压 **LXFolderPuffin-Source.zip**，在带版本号的目录运行 `node build.cjs` 重建网页，再运行 `node --test tests/core.cjs tests/adapter.cjs`。浏览器证据见 [测试说明](docs/testing.md)。可用 SHA256SUMS.txt 核对文件。
