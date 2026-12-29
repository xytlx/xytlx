# LXChannelOriel · 信息流语言筛选

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


按帖子声明的语言整理当前信息流。未标注和多语帖子默认保留，折叠的帖子能逐条展开，也能一次恢复。

[English](README.md) · 0.1.1 · [MIT 许可](LICENSE)

## 从哪里开始

- **先试用**　双击 `LXChannelOriel.html`，用桌面版 Chrome 或 Edge 打开。点击左侧 English，12 条示例中会显示 7 条，其中 3 条英语、2 条未标注、2 条多语。点击 Show all 恢复。右上角可切换简体中文，也有安装图解。
- **筛选实际网页**　把 `LXChannelOriel-Extension.zip` 解压到可长期保留的文件夹。打开 `chrome://extensions` 或 `edge://extensions`，启用开发者模式，点击“加载已解压的扩展程序”，选择直接包含 `manifest.json` 的文件夹。进入普通 HTTP 或 HTTPS 信息流页，从扩展菜单点击 LXChannelOriel，再选择语言。
- **查看源码**　解压 `LXChannelOriel-Source.zip`。校验表 `SHA256SUMS.txt` 覆盖以上三个文件。日常使用无需命令行或账号，也无需接入 AI 助手。

## 怎么筛选

“主语言”按首个子标签分组。“完整标签”精确区分 `en-US`、`en-GB`、`zh-Hans`、`zh-Hant` 等。每次选择一个分组，切换匹配方式会清除语言选择，修改条件会清除手动展开或折叠的例外。

- 只看最外层帖子内部的非空正文。逐段采用最近的 `lang`，空值会阻断继承，页面或帖子外容器的默认语言不参与分类。不会根据用户资料或词语猜测语言，也不翻译。
- 比较忽略大小写，本地检查 BCP 47 结构，不查询注册表或替换别名。私用标签及以 i 开头的特殊旧标签保留完整分组键。语言显示名由浏览器提供。
- 缺失、空值、格式错误、`und` 和 `zxx` 归入未标注。多个不同标签、`mul`、仅部分标注都归入多语与混合，即便同一帖子包含两种中文变体也只计一次。这两组有独立开关，均不计入“全部单语帖子”。
- 网页面板可以移到另一侧或收起。点击“展开帖子”恢复单条。“全部恢复”仍会观察新帖。“恢复并停止”会撤回修改并停止观察。刷新也会结束本次筛选。卸载前可先恢复活动页面，再从扩展管理页移除。

## 离线导入与导出

“导入信息流”可粘贴或选择 UTF-8 文件，上限 2 MiB、2,000 条。支持 HTML 文章、顶层段落或列表项、带 lang 和 text 表头的 CSV / TSV 表格，以及 JSON 数组。语言列可留空。

```html
<article lang="en-GB"><p>The pier is open.</p></article>
<article><p lang="zh-Hant">港口</p><p lang="en">Harbour</p></article>
<article>08:30</article>
```

```csv
lang,text
en-US,"Coast, west"
zh-Hans,码头
,08:30
```

HTML 在惰性模板中解析，只显示提取的文字，块元素和换行可能影响空白。“导出筛选稿”把当前显示的帖子按顺序写入 `LXChannelOriel.json`，包括手动展开的帖子。每条含正文 text 和去重后的原始 lang 值，后者可以是字符串、null 或数组。稿件可重新导入，省略标记、图片和其他字段。扩展不导出网页正文。

## 隐私和适用范围

离线文件与扩展分别记忆手动选择的界面语言。首次或无效偏好使用英文，无法存储时当次仍可切换。界面切换不改变正文和标签。没有网络请求、遥测或自动发帖，网页自身能观察到布局变化。

- activeTab 在点击时临时访问当前标签页。
- scripting 在顶层页面的隔离环境运行随包代码。
- storage 仅保存界面语言。

没有常驻网站权限。图标显示感叹号时，请换到普通网页重试。浏览器设置、商店保护页、本地文件和内嵌框架不在支持范围内。单位管理的浏览器可能禁用加载解压扩展。

扩展识别最外层的 article、[role=article]、[data-post]、.status 和 [data-testid=tweet]，优先使用 [data-post-body]、.status__content、.e-content 或 [data-testid=tweetText] 等正文标记。跳过表单、页眉、控件和部分隐藏内容。嵌套引用可能归入混合。虚拟列表可能复用条目。站点自定义结构、封闭组件、CSS 隐藏和错误标注均可能影响结果。重要内容请展开复核。

## 构建与测试

Node.js 20+ 运行 `node build.cjs` 可重建同目录单文件。运行 `node --test tests/core.cjs` 复核核心规则。[英文验收记录](docs/testing.md)列出额外 Playwright 测试方式。本轮在 Windows 桌面 Chrome 和 Edge 使用合成数据验证，未实测 macOS 或登录站点。详见[权利说明](RIGHTS.md)。
