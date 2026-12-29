(async()=>{
"use strict";
const markup="<div id=\"app\">\n  <header>\n    <div class=\"identity\"><svg aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\" width=\"128\" height=\"128\" viewBox=\"0 0 128 128\">\n<rect width=\"128\" height=\"128\" rx=\"26\" fill=\"#10343d\"/>\n<path stroke=\"#addfe1\" stroke-width=\"9\" stroke-linecap=\"round\" d=\"M22 35h14m56 0h14M22 64h14m56 0h14M22 93h14m56 0h14\"/>\n<rect x=\"50\" y=\"17\" width=\"28\" height=\"94\" rx=\"5\" fill=\"#58f0dc\"/>\n<path stroke=\"#10343d\" stroke-width=\"7\" d=\"M56 35h16M56 64h16M56 93h16\"/>\n</svg><h1>LXColumnIlex</h1><span class=\"tagline\" data-t=\"select\"></span></div>\n    <div class=\"bar\">\n      <button id=\"install\" class=\"flat local\" data-icon=\"puzzle\" data-t=\"install\"></button>\n      <button id=\"help\" class=\"flat\" data-icon=\"help\" data-t=\"help\"></button>\n      <div class=\"langs\"><button id=\"en\" lang=\"en\">English</button><button id=\"zh\" lang=\"zh-CN\">简体中文</button></div>\n      <button id=\"exit\" class=\"flat web\" data-icon=\"exit\" data-t=\"exit\"></button>\n    </div>\n  </header>\n  <main>\n    <div class=\"tools\">\n      <button id=\"paste\" class=\"local\" data-icon=\"paste\" data-t=\"paste\"></button>\n      <button id=\"open\" class=\"local\" data-icon=\"folder\" data-t=\"open\"></button>\n      <input type=\"file\" id=\"file\" hidden accept=\"text/*,.log,.tsv,.csv\">\n      <button id=\"sample\" class=\"flat local\" data-icon=\"refresh\" data-t=\"sample\"></button>\n      <button id=\"again\" class=\"web\" data-icon=\"pick\" data-t=\"again\"></button>\n      <span class=\"filler\"></span>\n      <label for=\"tab\" data-t=\"tab\"></label>\n      <select id=\"tab\"><option>2</option><option selected>4</option><option>8</option></select>\n    </div>\n    <div class=\"work\">\n      <section class=\"sheet\" aria-labelledby=\"name\">\n        <div class=\"filebar\">\n          <span data-icon=\"file\"></span><h2 id=\"name\"></h2><span id=\"tag\" data-t=\"sampleTag\"></span>\n          <span id=\"dims\"></span>\n          <button id=\"editor\" class=\"flat local\" data-t=\"editor\" data-icon=\"pen\"></button>\n        </div>\n        <div class=\"board\">\n          <div class=\"corner\" aria-hidden=\"true\">#</div>\n          <div class=\"scale\" aria-hidden=\"true\"><div id=\"ruler\"></div></div>\n          <div class=\"side\" aria-hidden=\"true\"><div id=\"numbers\"></div></div>\n          <div id=\"grid\" tabindex=\"0\" role=\"application\" data-label=\"grid\" aria-describedby=\"drag\">\n            <div id=\"surface\"><div id=\"cells\"></div><div id=\"rect\"><i></i><i></i></div></div>\n          </div>\n        </div>\n        <div class=\"under\"><span data-icon=\"pick\" id=\"drag\" data-t=\"drag\"></span><span class=\"filler\"></span><span id=\"pos\" aria-live=\"polite\"></span></div>\n      </section>\n      <section class=\"strip\" aria-labelledby=\"selTitle\">\n        <div class=\"striphead\"><h2 id=\"selTitle\" data-icon=\"crop\" data-t=\"clip\"></h2><button class=\"flat\" id=\"all\" data-t=\"all\"></button></div>\n        <div class=\"bounds\">\n          <span data-t=\"rows\"></span><input type=\"number\" min=\"1\" id=\"y\" data-label=\"startRow\"><span>–</span><input type=\"number\" min=\"1\" id=\"v\" data-label=\"endRow\">\n          <span data-t=\"columns\"></span><input type=\"number\" min=\"1\" id=\"x\" data-label=\"startCol\"><span>–</span><input type=\"number\" min=\"1\" id=\"u\" data-label=\"endCol\">\n        </div>\n        <div class=\"result\"><label for=\"output\" data-t=\"preview\"></label><span id=\"size\"></span></div>\n        <textarea id=\"output\" readonly spellcheck=\"false\" wrap=\"off\"></textarea>\n        <div id=\"edge\" hidden data-t=\"expanded\"></div>\n        <div class=\"actions\">\n          <button id=\"copy\" class=\"primary\" data-t=\"copy\" data-icon=\"copy\"></button>\n          <button id=\"save\" data-t=\"save\" data-icon=\"save\"></button>\n        </div>\n      </section>\n    </div>\n    <footer>\n      <span><kbd>← ↑ ↓ →</kbd><span data-t=\"move\"></span></span>\n      <span><kbd>Shift</kbd> + <kbd>← ↑ ↓ →</kbd><span data-t=\"extend\"></span></span>\n      <span><kbd>Ctrl / ⌘</kbd> + <kbd>C</kbd><span data-t=\"copyKey\"></span></span>\n      <span id=\"privacy\" data-icon=\"lock\" data-t=\"local\"></span>\n    </footer>\n    <div id=\"notice\" role=\"status\" hidden></div>\n  </main>\n  <dialog id=\"inputBox\" aria-labelledby=\"inputTitle\">\n    <h2 id=\"inputTitle\"></h2><p id=\"intro\"></p>\n    <textarea id=\"entry\" data-label=\"entry\" spellcheck=\"false\" autocapitalize=\"off\" wrap=\"off\"></textarea>\n    <p id=\"problem\" role=\"alert\"></p><div class=\"end\"><button data-dismiss data-t=\"cancel\"></button><button id=\"apply\" class=\"primary\" data-t=\"apply\"></button></div>\n  </dialog>\n  <dialog id=\"confirm\" aria-labelledby=\"confirmTitle\"><h2 id=\"confirmTitle\" data-t=\"change\"></h2><p data-t=\"warn\"></p>\n    <div class=\"end\"><button data-dismiss id=\"keep\" data-t=\"keep\"></button><button id=\"replace\" class=\"primary\" data-t=\"replace\"></button></div>\n  </dialog>\n  <dialog id=\"guide\" aria-labelledby=\"guideTitle\">\n    <div class=\"striphead\"><h2 id=\"guideTitle\"></h2><button class=\"flat\" data-dismiss data-icon=\"exit\" data-t=\"exit\"></button></div>\n    <div id=\"guideContent\"></div>\n  </dialog>\n</div>";
const css=":host{all:initial}\nhtml,body{margin:0;background:#0c121b}\n#app {\n  --base:#0c121b;--panel:#131c28;--deep:#0e1621;--rule:#2a3849;--text:#ebf1f9;--muted:#a4b4c8;\n  --accent:#5ce4d2;--mono:Consolas,\"SFMono-Regular\",\"Liberation Mono\",monospace;\n  color-scheme:dark;color:var(--text);background:var(--base);font:15px/1.45 \"Segoe UI\",\"Microsoft YaHei UI\",system-ui,sans-serif;\n  height:100dvh;min-height:655px;display:flex;flex-direction:column;font-variant-numeric:tabular-nums;\n  text-align:left;direction:ltr;letter-spacing:normal;-webkit-font-smoothing:antialiased;\n}\nmain{container-type:inline-size}\n#app.embedded{height:100%;min-height:0;overflow:auto;border:1px solid #526475;border-radius:16px;box-shadow:0 20px 72px #02080e66}\n#app:not(.embedded) .web,#app.embedded .local,[hidden]{display:none!important}\n*,*::before,*::after{box-sizing:border-box}\n*{scrollbar-width:thin;scrollbar-color:#4a6277 transparent}\n::selection{background:#22736d;color:#fff}\nh1,h2,h3,p{margin:0}\nh1{font-size:21px;letter-spacing:-.65px;font-weight:670}\nh2{font-size:17px;line-height:1.4;font-weight:600}\nheader,.identity,.bar,.tools,.filebar,.under,.striphead,.result,footer,footer>span,.actions,.langs,.end,[data-icon]{display:flex;align-items:center}\nheader{background:#101823;border-bottom:1px solid var(--rule);min-height:78px;justify-content:space-between;gap:12px;padding:14px clamp(20px,3.1vw,66px);flex-wrap:wrap}\nheader,.tools,footer{flex:none}\n.identity,.bar{gap:10px}\n.bar{flex-wrap:wrap}\n.identity>svg{width:40px;height:40px}\n.tagline{margin-left:10px;padding-left:20px;border-left:1px solid #3b4959;color:var(--muted)}\nbutton,select,input,textarea{font:inherit;color:inherit;border:1px solid #37475b;border-radius:7px;min-width:0;background:#1a2635;caret-color:var(--accent)}\nbutton,select{display:inline-flex;cursor:pointer;align-items:center;justify-content:center;min-height:40px;font-weight:550;padding:8px 15px;gap:9px;font-size:14px;line-height:1.35;transition:background .14s,border-color .14s}\nbutton:hover,select:hover{background:#253749;border-color:#53667b}\nbutton:active{transform:translateY(1px)}\nbutton:disabled{cursor:default;opacity:.55}\nbutton.flat{background:none;border-color:transparent;color:#c1cfe0;padding-inline:10px}\nbutton.flat:hover{background:#1c2b3b;color:#fff}\nbutton.primary{background:var(--accent);color:#062420;border-color:transparent;font-weight:680}\nbutton.primary:hover{background:#88f4e2}\nbutton svg,[data-icon] svg{width:18px;height:18px;flex:none}\n[data-icon]{gap:9px}\n:focus-visible{outline:3px solid #91e9ff;outline-offset:3px}\n.langs{border:1px solid #314154;border-radius:9px;padding:3px;margin-left:6px;background:#0a111c}\n.langs button{border:0;background:none;padding:6px 12px;min-height:32px;font-size:13px;color:#b3c0d2}\n.langs button[aria-pressed=true]{background:#273849;color:#fff;border-radius:6px}\n.langs button:hover{color:var(--accent)}\nmain{padding:0 clamp(20px,3.1vw,66px);width:100%;max-width:1820px;margin:auto;display:flex;flex-direction:column;flex:1;min-height:0}\n.tools{gap:10px;min-height:88px;flex-wrap:wrap;padding:15px 0}\n#paste{background:#203439;border-color:#396360;color:#97f1e3}\n#paste:hover{background:#275051}\n.filler{flex:1}\n.tools label,.under,footer,#dims,#pos{color:var(--muted);font-size:14px}\nselect{padding:6px 11px;min-width:67px}\n.work{display:grid;grid-template-columns:minmax(0,1fr) clamp(333px,26vw,410px);flex:1;gap:20px;min-height:0}\n.sheet,.strip{display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--panel);border:1px solid var(--rule);border-radius:12px;overflow:hidden}\n.filebar,.under{gap:13px;min-height:62px;padding:0 19px}\n.filebar>span:first-child{color:var(--accent)}\n#name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px}\n#tag{color:#c5ccff;background:#292f4b;border-radius:5px;padding:2px 8px;font-size:12px}\n#dims{margin-left:auto;font-size:13px;white-space:nowrap}\n#editor{font-size:13px}\n.board{flex:1;min-height:0;display:grid;grid-template:42px minmax(0,1fr) / 59px minmax(0,1fr);background:var(--deep);border-block:1px solid var(--rule);font:15px/30px var(--mono);user-select:none}\n.side,.scale,.corner{position:relative;background:#141f2d;overflow:hidden;color:#91a6bc}\n.side,.corner{border-right:1px solid var(--rule);text-align:center}\n.scale,.corner{border-bottom:1px solid var(--rule)}\n.corner{line-height:42px}\n#ruler,#numbers{position:absolute;inset:0;font-size:13px}\n#ruler span{position:absolute;width:36px;text-align:center;line-height:25px}\n#ruler i{position:absolute;bottom:0;width:1px;height:6px;background:#485c72}\n#ruler i.major{height:12px;background:#8ca4b9}\n#ruler i.active{background:var(--accent)}\n#ruler span.active{color:var(--accent)}\n#numbers div{position:absolute;width:100%;height:30px}\n#numbers .active{color:#86f1da;background:#15383c;box-shadow:inset 3px 0 var(--accent)}\n#grid{overflow:auto;min-height:0;outline-offset:-3px;cursor:crosshair;touch-action:none;position:relative}\n#surface{position:relative;margin:10px 16px;min-height:calc(100% - 20px);min-width:calc(100% - 32px)}\n.row{position:absolute;display:flex;white-space:pre;color:#d4dfed;height:30px;pointer-events:none}\n.row span{display:block;flex:none;text-align:center;overflow:hidden;unicode-bidi:isolate}\n.row.sampleHeader{color:#95aacc;font-size:13px;font-weight:bold;border-bottom:1px dashed #374355}\n.row .soft{color:#9db0c8}\n.row .good{color:#7bd9b7}\n.row .warn{color:#b2caf8}\n.row .inside{color:#c4fff6}\n#rect{position:absolute;background:rgb(39 223 204 / 14%);border:1.5px solid var(--accent);pointer-events:none;border-radius:2px}\n#rect i{position:absolute;width:8px;height:8px;background:var(--accent);border-radius:1px;box-shadow:0 0 0 1px #073732}\n#rect i:first-child{top:-4px;left:-4px}\n#rect i:last-child{bottom:-4px;right:-4px}\n.under{min-height:51px;font-size:13px}\n#pos{font:13px/1.4 var(--mono);color:#9edfd9;white-space:nowrap}\n.strip{padding:17px 22px 22px}\n.striphead,.result{justify-content:space-between;gap:8px}\n.striphead svg,#drag svg{color:var(--accent)}\n#all{color:var(--accent);margin-right:-10px}\n.bounds{display:grid;grid-template-columns:minmax(70px,1fr) 25% 12px 25%;gap:12px 9px;align-items:center;color:#c0cddc;font-size:14px;padding:15px 0 22px;border-bottom:1px solid var(--rule)}\n.bounds input{font:16px var(--mono);color:var(--text);width:100%;padding:0 4px 0 13px;height:38px;background:#0d1621}\n.result{padding:19px 0 12px}\n.result label{font-size:15px;font-weight:620}\n#size{font:13px var(--mono);color:var(--accent)}\ntextarea{resize:none;padding:13px 15px;background:#0b141e;line-height:1.65;font-family:var(--mono);font-size:15px}\n#output{flex:1;min-height:68px;width:100%;color:#d4edea;border-color:#2d4250;border-left:3px solid #39877f}\n#edge{padding-top:10px;font-size:13px;color:#cbdbfa}\n.actions{gap:10px;margin-top:19px}\n.actions button{min-height:46px;padding:9px 12px}\n#copy{flex:1}\nfooter{min-height:77px;gap:clamp(14px,2.4vw,40px);padding:15px 0;flex-wrap:wrap;font-size:13px}\nfooter>span{gap:7px}\nkbd{border:1px solid #354457;border-bottom-width:2px;border-radius:5px;background:#182331;line-height:23px;padding:0 7px;color:#d1dbe8;font:13px/23px var(--mono)}\n#privacy{margin-left:auto}\n#privacy svg{width:15px}\n#notice{position:fixed;z-index:10;bottom:15px;left:50%;transform:translateX(-50%);padding:13px 22px;color:#bcfff3;background:#123d3d;border:1px solid #4a9a91;border-radius:9px;box-shadow:0 7px 20px #0004}\n#notice[data-kind=error],#problem{color:#c6d7fa}\n#notice[data-kind=error]{background:#24314a;border-color:#819cd0}\ndialog{background:#15212e;color:var(--text);border:1px solid #3d536a;box-shadow:0 24px 80px #0006;border-radius:14px;width:min(580px,92vw);padding:24px 28px;font:inherit}\ndialog::backdrop{background:#050b14ad}\ndialog h2{font-size:21px}\ndialog h3{font-size:15px;margin-top:22px}\ndialog p,dialog li{margin:10px 0 18px;color:#c4d1e2;line-height:1.6;overflow-wrap:anywhere}\ndialog ol{list-style:none;padding:0}\ndialog li{display:flex;gap:13px;align-items:center}\ndialog li svg{width:42px;height:42px;flex:none;padding:10px;background:#1c4044;color:var(--accent);border-radius:9px}\n#entry{width:100%;height:32vh}\n.end{justify-content:flex-end;gap:10px}\n#app.embedded main{min-height:560px}\n.embedded .tools{min-height:68px;padding-block:12px}\n.embedded footer{min-height:60px;padding-block:11px}\n@media(max-width:1160px){.tagline{display:none}#editor{font-size:0;gap:0}.work{gap:13px}.filebar,.under{padding:0 12px;gap:9px}.strip{padding:12px 17px 17px}.under{flex-wrap:wrap}}\n@container (max-width:800px){\n  .work{grid-template-columns:100%;grid-template-rows:445px 490px;flex:none}\n  .filebar{flex-wrap:wrap;gap:8px;padding-block:6px}\n  #editor{font-size:13px;gap:5px}\n  #name{max-width:45%}\n  #dims{white-space:normal}\n  .under{flex-wrap:wrap;padding-block:7px}\n}\n@media(max-width:900px){.work{grid-template-columns:100%;grid-template-rows:450px 480px}#app{height:auto;min-height:100vh}.bar{flex-wrap:wrap;gap:3px}main,#app.embedded main{min-height:auto}.sheet,.strip{min-height:0}.langs{margin-left:0}.tagline{display:none}#dims{white-space:normal}.filebar{flex-wrap:wrap}.tools{min-height:auto}#name{max-width:42%}.under{padding-block:8px}.bar button{padding-inline:7px}footer{gap:12px}.tools .filler{flex-basis:20px}.work{flex:none}#privacy{margin-left:0}}\n@media(max-height:715px) and (min-width:901px){header{min-height:60px;padding-block:9px}.tools{min-height:63px;padding:10px 0}footer{min-height:53px;padding:10px 0}.strip{padding-block:10px}.bounds{padding:8px 0 12px}.actions{margin-top:12px}.result{padding:11px 0}}\n@media(prefers-reduced-motion:reduce){button,select{transition:none}}";
const messages={
  "en": {
    "select": "Column selector",
    "install": "Install extension",
    "help": "Help",
    "exit": "Close",
    "paste": "Paste text",
    "open": "Open file",
    "sample": "Load sample",
    "sampleTag": "Sample",
    "tab": "Tab width",
    "grid": "Text grid. Arrow keys move, Shift and arrows extend the selection.",
    "drag": "Drag across the text to select a rectangle.",
    "clip": "Selection",
    "rows": "Rows",
    "columns": "Columns",
    "startRow": "First row",
    "endRow": "Last row",
    "startCol": "First column",
    "endCol": "Last column",
    "all": "Select all",
    "preview": "Preview",
    "copy": "Copy selection",
    "save": "Save .txt",
    "move": "Move",
    "extend": "Extend",
    "copyKey": "Copy",
    "local": "Local only",
    "entry": "Paste plain text here",
    "note": "Use a single UTF-8 text file or paste aligned lines. Your text stays in this window.",
    "apply": "Use text",
    "cancel": "Cancel",
    "source": "Pasted text",
    "page": "Page text",
    "selection": "Selected text",
    "change": "Replace the current text?",
    "warn": "This will discard the current text and selection. Copy or save the columns you need first.",
    "keep": "Keep current",
    "replace": "Replace",
    "empty": "No text yet. Paste some lines to continue.",
    "fileError": "Cannot open this file. Choose a nonempty UTF-8 text file without NUL bytes.",
    "limit": "Use up to 1 MiB, 10,000 rows and 4,096 columns. Keep the grid and selection under 2 million cells.",
    "loading": "Reading text…",
    "copied": "Copied to clipboard",
    "blocked": "Copy blocked. Press Ctrl+C or ⌘C in the selected preview.",
    "saved": "Text download requested",
    "saveFail": "Download blocked. Use Copy selection instead.",
    "expanded": "A wide character crosses the edge. The whole character is included.",
    "dimensions": "{rows} rows  ·  {cols} columns",
    "size": "{rows} rows × {cols} cols",
    "scope": "Web page",
    "pick": "Click a visible text block",
    "invalid": "Choose visible text outside forms or editors.",
    "again": "Pick another block",
    "guideHead": "Select columns",
    "how": "Drag from one corner to the other. For exact bounds, enter row and column numbers or click the grid and use Shift with the arrow keys. Home and End go to the ends of a row. Ctrl or ⌘ with Home or End reaches the first or last cell.",
    "widthHead": "Display width",
    "width": "Tabs expand to 2, 4 or 8 column stops. Most CJK characters and emoji use two cells. Other grapheme clusters use one. This estimate may differ from your font or terminal. A cut through a wide character includes it in full, so a row may be wider.",
    "outputHead": "Plain text output",
    "outputInfo": "Short rows are padded with spaces. Copy and Save use the preview, including trailing spaces. The UTF-8 text file uses LF. Some clipboard apps change line endings. Your source stays unchanged.",
    "install1": "Unzip LXColumnIlex-Extension.zip and keep the folder.",
    "install2": "Open chrome://extensions or edge://extensions and turn on Developer mode.",
    "install3": "Click Load unpacked and choose the folder containing manifest.json.",
    "install4": "On an ordinary web page, click LXColumnIlex and pick a block. You can also highlight text first. Press Esc to close.",
    "stop": "Cancel",
    "editor": "Original text",
    "compare": "Inspect the source here. Changes take effect only after you choose Use text.",
    "status": "Selection coordinates",
    "lines": "Line numbers",
    "installNote": "The HTML file works on its own. Install the extension only for selecting text directly on web pages.",
    "unchanged": "Text is unchanged",
    "hint": "Use a smaller selection. The current selection exceeds 2 million cells.",
    "sourceTitle": "Text source"
  },
  "zh-CN": {
    "select": "矩形选取",
    "install": "安装扩展",
    "help": "帮助",
    "exit": "关闭",
    "paste": "粘贴文本",
    "open": "打开文件",
    "sample": "加载示例",
    "sampleTag": "示例",
    "tab": "制表宽度",
    "grid": "等宽文本区。按方向键移动，按 Shift 和方向键扩展选区。",
    "drag": "在文字上拖动，框选需要的行列。",
    "clip": "选区",
    "rows": "行范围",
    "columns": "列范围",
    "startRow": "起始行",
    "endRow": "结束行",
    "startCol": "起始列",
    "endCol": "结束列",
    "all": "全选",
    "preview": "裁切预览",
    "copy": "复制选区",
    "save": "保存 .txt",
    "move": "移动",
    "extend": "扩展选区",
    "copyKey": "复制",
    "local": "仅在本机处理",
    "entry": "在此粘贴纯文本",
    "note": "可打开单个 UTF-8 文本文件，或粘贴对齐的多行文字。原文只保留在当前窗口。",
    "apply": "使用文本",
    "cancel": "取消",
    "source": "粘贴的文本",
    "page": "网页文本",
    "selection": "选中的文字",
    "change": "替换当前文本？",
    "warn": "这会清除当前原文和选区。请先复制或保存需要的列。",
    "keep": "保留当前内容",
    "replace": "替换",
    "empty": "内容为空，请先粘贴几行文字。",
    "fileError": "无法打开文件。请选择非空、不含空字符的 UTF-8 文本。",
    "limit": "请使用不超过 1 MiB、1 万行、4096 列的文本。网格和选区各限 200 万格。",
    "loading": "正在读取文本…",
    "copied": "已复制到剪贴板",
    "blocked": "复制受限。请在已选中的预览区按 Ctrl+C 或 ⌘C。",
    "saved": "已请求下载文本",
    "saveFail": "下载受限，请使用“复制选区”。",
    "expanded": "边界经过宽字符，输出已保留整个字符。",
    "dimensions": "{rows} 行  ·  {cols} 列",
    "size": "{rows} 行 × {cols} 列",
    "scope": "当前网页",
    "pick": "点击可见的静态文本块",
    "invalid": "请选择表单和编辑区以外的可见文字。",
    "again": "重新选块",
    "guideHead": "选取文字列",
    "how": "从一个角拖到对角。精确选取时，可输入起止行列号，也可以点击文本区后按 Shift 加方向键。Home 和 End 移到行首或行尾，配合 Ctrl 或 ⌘ 可到首格或末格。",
    "widthHead": "显示宽度",
    "width": "制表符按 2、4 或 8 列的制表位展开。多数中日韩文字和 emoji 占两格，其他字素簇占一格。估算结果可能与字体或终端不同。边界处的宽字符完整保留，部分行可能更宽。",
    "outputHead": "纯文本输出",
    "outputInfo": "短行用空格补齐。复制和保存均使用预览内容，包括行尾空格。UTF-8 文本文件使用 LF 换行，剪贴板应用可能转换换行符。原文保持不变。",
    "install1": "解压 LXColumnIlex-Extension.zip，保留解压后的文件夹。",
    "install2": "在地址栏打开 chrome://extensions 或 edge://extensions，开启“开发者模式”。",
    "install3": "点击“加载已解压的扩展程序”，选择包含 manifest.json 的文件夹。",
    "install4": "在普通网页中点击 LXColumnIlex，再点选文本块。也可以先选中文字再点击扩展。按 Esc 退出。",
    "stop": "取消",
    "editor": "原文",
    "compare": "在这里检查原文。选择“使用文本”后修改才会生效。",
    "status": "选区坐标",
    "lines": "行号",
    "installNote": "HTML 文件可以独立使用。只有直接选取网页文字时才需要安装扩展。",
    "unchanged": "原文未变",
    "hint": "当前选区超过 200 万格，请缩小选区。",
    "sourceTitle": "文本来源"
  }
};
const symbols = {
  puzzle:'M4 4h5a3 3 0 1 1 6 0h5v6a3 3 0 1 0 0 6v4h-6a3 3 0 1 0-6 0H4v-6a3 3 0 1 0 0-6Z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.3Q12 12.4 12 14 M12 17v.2',
  exit:'M5 5l14 14M19 5L5 19',
  paste:'M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12h8m-8 4h5',
  folder:'M3 19V5h7l2 3h9v3M3 19l3-8h16l-3 8z',
  refresh:'M3 4v6h6M4 9a9 9 0 1 1 0 7',
  pick:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5M9 9l8 3-4 1-1 4z',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6',
  pen:'M5 15 17 3l4 4L9 19l-5 1zM14 6l4 4',
  crop:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M10 4h4v16h-4z',
  copy:'M8 8h12v13H8zM15 5V3H3v13h2',
  save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  toggle:'M7 6h10a6 6 0 1 1 0 12H7A6 6 0 1 1 7 6 M17 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6'
};
function symbol(key) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  for(const [name,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.75,
      'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) svg.setAttribute(name,value);
  path.setAttribute('d',symbols[key]);svg.append(path);
  return svg;
}

function workbench(root,initial,options) {
  const $=id=>root.getElementById(id);
  const app=$('app'), grid=$('grid'), surface=$('surface'), out=$('output');
  const cell=10, high=30, xPad=16, yPad=10;
  let language=options.lang, model, source, sel, crop, timer, pending;
  let dragging, pointerFrame, renderFrame, alive=true;
  const t=(key,fields={})=>messages[language][key].replace(/\{(\w+)\}/g,(_,field)=>fields[field]);
  const clamp=(n,max)=>Math.min(max,Math.max(1,n));
  const element=(tag,text,cls)=>{
    const el=document.createElement(tag);
    if(text!==undefined)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  };
  function notice(key,kind='ok'){
    clearTimeout(timer);
    const el=$('notice');
    el.hidden=!key;el.dataset.kind=kind;el.textContent=key?t(key):'';
    if(key && kind!=='busy')timer=setTimeout(()=>el.hidden=true,kind==='error'?6500:3000);
  }
  function translate(lang){
    if(app.lang===lang&&language===lang&&model)return;
    language=lang==='zh-CN'?'zh-CN':'en';
    app.lang=language;
    if(!options.web){
      document.documentElement.lang=language;
      document.title='LXColumnIlex · '+t('select');
    }
    for(const el of app.querySelectorAll('[data-t],[data-icon]')){
      if(el.dataset.t) el.textContent=t(el.dataset.t);
      if(el.dataset.icon) {
        el.querySelector('svg')?.remove();
        el.prepend(symbol(el.dataset.icon));
      }
    }
    for(const el of app.querySelectorAll('[data-label]'))el.setAttribute('aria-label',t(el.dataset.label));
    $('en').setAttribute('aria-pressed',language==='en');
    $('zh').setAttribute('aria-pressed',language==='zh-CN');
    $('editor').title=t('editor');
    if(model)update();
    notice();
  }
  for(const [id,lang] of [['en','en'],['zh','zh-CN']])$(id).onclick=()=>{
    translate(lang);options.remember(lang);
  };

  // Only paint the visible cells. All geometry is in CSS pixels before zoom.
  function paint(){
    if(!model||!alive)return;
    const {rows,width}=model;
    const {left,right,top,bottom}=ColumnEngine.bounds(sel);
    const sx=grid.scrollLeft, sy=grid.scrollTop;
    const first=Math.max(0,Math.floor((sy-yPad)/high));
    const last=Math.min(rows.length,first+Math.ceil(grid.clientHeight/high)+2);
    const x0=Math.max(0,Math.floor((sx-xPad)/cell));
    const x1=x0+Math.ceil(grid.clientWidth/cell)+2;
    const lines=document.createDocumentFragment(), ticks=document.createDocumentFragment(), nums=document.createDocumentFragment();
    for(let j=x0;j<x1;j++){
      const x=xPad+(j+.5)*cell-sx, active=j>=left-1&&j<right;
      const major=j===0||(j+1)%5===0;
      const tick=element('i',undefined,(major?'major ':'')+(active?'active':''));
      tick.style.left=x+'px';ticks.append(tick);
      if(major){
        const label=element('span',j+1,active?'active':'');
        label.style.left=x-18+'px';ticks.append(label);
      }
    }
    for(let i=first;i<last;i++){
      const row=rows[i], active=i>=top-1&&i<bottom;
      const num=element('div',i+1,active?'active':'');
      num.style.top=yPad+i*high-sy+'px';nums.append(num);
      const sample=source.key==='sample';
      const line=element('div',undefined,sample&&!i?'row sampleHeader':'row');
      const start=row[x0]===''?x0-1:x0;
      line.style.top=i*high+'px';line.style.left=start*cell+'px';
      for(let j=start;j<Math.min(x1,row.length);j++){
        if(row[j]==='')continue;
        const wide=row[j+1]==='';
        let cls='';
        if(sample&&i) {
          if(j<10||j>=59)cls='soft';
          if(j>=50&&j<56)cls=row[50]==='O'?'good':'warn';
        }
        if(active && j+(wide?1:0)>=left-1&&j<right)cls='inside';
        const glyph=element('span',row[j],cls);
        glyph.style.width=(wide?2:1)*cell+'px';line.append(glyph);
      }
      lines.append(line);
    }
    $('numbers').replaceChildren(nums);$('ruler').replaceChildren(ticks);$('cells').replaceChildren(lines);
    surface.style.width=width*cell+'px';surface.style.height=rows.length*high+'px';
    Object.assign($('rect').style,{left:(left-1)*cell+'px',top:(top-1)*high+'px',
      width:(right-left+1)*cell+'px',height:(bottom-top+1)*high+'px'});
  }
  function schedule(){
    cancelAnimationFrame(renderFrame);renderFrame=requestAnimationFrame(paint);
  }
  function update(){
    const {rows,width}=model;
    const {left,right,top,bottom}=ColumnEngine.bounds(sel);
    const cols=right-left+1,count=bottom-top+1;
    $('name').textContent=source.name||t(source.key);
    $('name').title=$('name').textContent;
    $('tag').hidden=source.key!=='sample';
    $('dims').textContent=t('dimensions',{rows:rows.length,cols:width});
    $('size').textContent=t('size',{rows:count,cols});
    $('pos').textContent='R '+top+'–'+bottom+'   C '+left+'–'+right;
    grid.setAttribute('aria-label',t('grid')+' '+$('pos').textContent);
    for(const [id,n] of Object.entries({x:left,u:right,y:top,v:bottom})){
      $(id).value=n;$(id).max='xu'.includes(id)?width:rows.length;
    }
    try { crop=ColumnEngine.slice(model,sel); }
    catch {crop=null;}
    out.value=crop?crop.text:'';
    $('copy').disabled=$('save').disabled=!crop;
    $('edge').hidden=!!crop&&!crop.expanded;
    $('edge').dataset.t=crop?'expanded':'hint';
    $('edge').textContent=t($('edge').dataset.t);
    schedule();
  }
  function reveal(x,y){
    const left=(x-1)*cell,top=(y-1)*high;
    if(left<grid.scrollLeft)grid.scrollLeft=left;
    if(top<grid.scrollTop)grid.scrollTop=top;
    if(left+cell+2*xPad>grid.scrollLeft+grid.clientWidth)grid.scrollLeft=left+cell+2*xPad-grid.clientWidth;
    if(top+high+2*yPad>grid.scrollTop+grid.clientHeight)grid.scrollTop=top+high+2*yPad-grid.clientHeight;
  }
  function selectAll(){
    sel={x:1,y:1,u:model.width,v:model.rows.length};update();
  }
  function use(next){
    source=next;model=next.model;
    grid.scrollTo(0,0);
    if(next.key==='sample'){
      sel={x:24,y:3,u:35,v:12};update();
    }else if(model.rows.length*model.width<=2000000)selectAll();
    else{sel={x:1,y:1,u:1,v:1};update();}
    paint();notice();
  }
  function propose(data){
    const next={...data,tab:+$('tab').value,model:ColumnEngine.layout(data.raw,+$('tab').value)};
    if(source && source.key!=='sample'&&source.raw!==next.raw){
      pending=next;$('confirm').showModal();
    }else use(next);
  }
  $('replace').onclick=()=>{use(pending);$('confirm').close();};
  $('confirm').onclose=()=>pending=null;
  $('all').onclick=()=>{selectAll();grid.focus();};
  $('tab').onchange=()=>{
    const tab=+$('tab').value;
    try{
      model=ColumnEngine.layout(source.raw,tab);
      source.model=model;sel.x=clamp(sel.x,model.width);sel.u=clamp(sel.u,model.width);
      update();notice();
    }catch{ $('tab').value=source.tab||4;notice('limit','error');return; }
    source.tab=tab;
  };
  for(const id of ['x','u','y','v'])$(id).onchange=()=>{
    const b=ColumnEngine.bounds(sel);
    sel={x:b.left,u:b.right,y:b.top,v:b.bottom};
    sel[id]=clamp(Math.trunc(+$(id).value)||1,+$(id).max);
    update();reveal(sel[id==='x'?'x':'u'],sel[id==='y'?'y':'v']);
  };
  function point(e){
    const box=surface.getBoundingClientRect();
    const zoom=box.width/surface.offsetWidth;
    return {x:clamp(Math.floor((e.clientX-box.left)/(cell*zoom))+1,model.width),
      y:clamp(Math.floor((e.clientY-box.top)/(high*zoom))+1,model.rows.length)};
  }
  function extend(e){
    const p=point(e);
    if(p.x!==sel.u||p.y!==sel.v){sel.u=p.x;sel.v=p.y;update();}
  }
  function autoScroll(){
    if(!dragging)return;
    const b=grid.getBoundingClientRect(), {clientX:x,clientY:y}=dragging;
    if(x<b.left||x>b.right||y<b.top||y>b.bottom) {
      grid.scrollBy(x<b.left?-20:x>b.right?20:0,y<b.top?-30:y>b.bottom?30:0);extend(dragging);
    }
    pointerFrame=requestAnimationFrame(autoScroll);
  }
  grid.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    grid.focus();notice();
    const {x,y}=point(e);
    if(!e.shiftKey)sel={x,y,u:x,v:y};
    else Object.assign(sel,{u:x,v:y});
    update();grid.setPointerCapture(e.pointerId);dragging=e;autoScroll();
  };
  grid.onpointermove=e=>{if(dragging&&e.pointerId===dragging.pointerId){dragging=e;extend(e);}};
  grid.onlostpointercapture=()=>{dragging=null;cancelAnimationFrame(pointerFrame);};
  grid.onscroll=schedule;
  grid.onkeydown=e=>{
    const mod=e.ctrlKey||e.metaKey;
    if(mod&&e.key.toLowerCase()==='c'){e.preventDefault();if(crop)copy();return;}
    if(mod&&e.key.toLowerCase()==='a'){e.preventDefault();selectAll();return;}
    let {u,v}=sel;
    switch(e.key){
      case 'ArrowRight':u++;break;
      case 'ArrowLeft':u--;break;
      case 'ArrowUp':v--;break;
      case 'ArrowDown':v++;break;
      case 'Home':u=1;if(mod)v=1;break;
      case 'End':u=model.width;if(mod)v=model.rows.length;break;
      default:return;
    }
    e.preventDefault();u=clamp(u,model.width);v=clamp(v,model.rows.length);
    sel=e.shiftKey?{...sel,u,v}:{x:u,y:v,u,v};update();reveal(u,v);
  };
  async function copy(){
    try{await navigator.clipboard.writeText(crop.text);notice('copied');}
    catch{out.focus();out.select();notice('blocked','error');}
  }
  $('copy').onclick=copy;
  $('save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([crop.text],{type:'text/plain;charset=utf-8'}));
    try{
      const a=element('a');a.download='columns.txt';a.href=url;a.click();notice('saved');
    }catch{notice('saveFail','error');}
    finally{setTimeout(()=>URL.revokeObjectURL(url),30000);}
  };
  for(const btn of app.querySelectorAll('[data-dismiss]'))btn.onclick=()=>btn.closest('dialog').close();
  function guide(install){
    const content=$('guideContent');content.replaceChildren();
    $('guideTitle').textContent=install?t('install'):t('guideHead');
    if(install){
      content.append(element('p',t('installNote')));
      const list=element('ol');
      ['folder','toggle','puzzle','pick'].forEach((icon,i)=>{
        const li=element('li');li.append(symbol(icon),element('span',t('install'+(i+1))));list.append(li);
      });
      content.append(list);
    }else{
      for(const key of ['how','widthHead','width','outputHead','outputInfo','limit'])
        content.append(element(key.endsWith('Head')?'h3':'p',t(key)));
    }
    $('guide').showModal();
  }
  $('install').onclick=()=>guide(true);$('help').onclick=()=>guide(false);
  $('again').onclick=options.again||null;$('exit').onclick=options.exit||null;
  const resize=new ResizeObserver(schedule);resize.observe(grid);
  translate(language);propose(initial);
  return {translate,propose,notice,t,$,raw:()=>model.raw,close:()=>{
    alive=false;resize.disconnect();clearTimeout(timer);cancelAnimationFrame(renderFrame);cancelAnimationFrame(pointerFrame);
  }};
}
if(globalThis.__lxColumnExit){globalThis.__lxColumnExit();return true;}
if(!/^https?:$/.test(location.protocol)||!['text/html','text/plain'].includes(document.contentType))throw Error('page');
const forbidden='input,textarea,select,option,button,form,fieldset,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],[hidden],[inert],[aria-hidden="true"],script,style,noscript,template,iframe,object,embed,canvas,svg,dialog:not([open]),[data-lx-column]';
function hidden(el){
  if(el.matches(forbidden)||el.isContentEditable)return true;
  const style=getComputedStyle(el);
  if(style.display==='none'||style.visibility!=='visible'||+style.opacity===0||style.contentVisibility==='hidden'||
     style.clip!=='auto'||style.clipPath!=='none'||style.webkitTextSecurity!=='none'||parseFloat(style.fontSize)===0||
     style.filter.includes('opacity(0')||style.color==='rgba(0, 0, 0, 0)'||style.webkitTextFillColor==='rgba(0, 0, 0, 0)')return true;
  if(style.display==='contents')return false;
  const box=el.getBoundingClientRect();
  return !el.getClientRects().length || box.right<=0 || box.bottom<=0 ||
    (style.position==='absolute'&&(box.width<2||box.height<2)) ||
    (['hidden','clip'].includes(style.overflow)&&(box.width<2||box.height<2));
}
function allowed(el){
  for(let p=el;p;p=p.parentElement)if(hidden(p))return false;
  return !!el && el.ownerDocument===document;
}
function extract(parent,range){
  if(!allowed(parent)||parent.getRootNode()!==document)return '';
  let raw='',br=false,visited=0;
  function walk(node) {
    if(++visited>25000||raw.length>1048576)throw Error('limit');
    if(range&&!range.intersectsNode(node))return;
    if(node.nodeType===Node.TEXT_NODE){
      const from=range?.startContainer===node?range.startOffset:0;
      const to=range?.endContainer===node?range.endOffset:node.length;
      if(from>=to)return;
      const visible=new Range();visible.setStart(node,from);visible.setEnd(node,to);
      const bounds=visible.getBoundingClientRect();
      if(!bounds.height||bounds.right<=0||bounds.bottom<=0)return;
      const part=node.substringData(from,to-from);
      if(br&&!part.startsWith('\n')&&!raw.endsWith('\n'))raw+='\n';
      raw+=part;br=false;return;
    }
    if(node.nodeType!==Node.ELEMENT_NODE||hidden(node))return;
    if(node.tagName==='BR'){raw+='\n';br=false;return;}
    const block=node!==parent&&/^(block|list-item|flex|grid|table-row)/.test(getComputedStyle(node).display);
    if(block&&raw)br=true;
    const length=raw.length;
    for(const child of node.childNodes)walk(child);
    if(block&&raw.length!==length)br=true;
  }
  walk(parent);
  if(raw.length>1048576)throw Error('limit');
  return raw;
}
const selection=getSelection();
const selected=selection?.rangeCount&&!selection.isCollapsed?selection.getRangeAt(0).cloneRange():null;
let lang='en';
try{if((await chrome.storage.local.get('lang')).lang==='zh-CN')lang='zh-CN';}catch{}
const host=document.createElement('div');
host.setAttribute('data-lx-column','');
const shadow=host.attachShadow({mode:'closed'});
const sheet=new CSSStyleSheet();
sheet.replaceSync(css+
  '#picker{background:#102233;color:#f9ffff;font:16px/1.45 system-ui,sans-serif;padding:12px 18px;border:1px solid #5ce4d2;border-radius:10px;display:flex;align-items:center;gap:12px;box-shadow:0 10px 44px #112c}#picker button{color:white}#picker svg{width:24px;color:#62f0db}');
shadow.adoptedStyleSheets=[sheet];
const oldFocus=document.activeElement;
let ui, picker, closed=false;
function box(style){
  host.style.cssText='all:initial!important;position:fixed!important;display:block!important;z-index:2147483647!important;'+style;
}
function stopPick(){
  document.removeEventListener('click',pick,true);
  document.removeEventListener('pointerdown',guard,true);
  picker=null;
}
function exit(){
  if(closed)return;
  closed=true;stopPick();ui?.close();
  window.removeEventListener('pagehide',exit);
  document.removeEventListener('keydown',keys,true);
  chrome.storage?.onChanged?.removeListener(changed);
  host.remove();delete globalThis.__lxColumnExit;
  if(oldFocus?.isConnected)oldFocus.focus({preventScroll:true});
}
function keys(e){
  if(e.key==='Escape'&&!shadow.querySelector('dialog[open]')){
    e.preventDefault();e.stopImmediatePropagation();exit();
  }
}
function changed(update,area){
  if(area==='local'&&update.lang){
    lang=update.lang.newValue==='zh-CN'?'zh-CN':'en';
    ui?.translate(lang);
    if(picker)choose();
  }
}
async function remember(value){
  lang=value;
  try{await chrome.storage.local.set({lang});}catch{}
}
function openText(raw,key){
  if(!raw.trim()){choose('invalid');return;}
  ColumnEngine.layout(raw);
  stopPick();
  box('inset:clamp(60px,9vh,95px) 3vw 3vh!important;');
  const template=document.createElement('template');
  template.innerHTML=markup;
  shadow.replaceChildren(template.content);
  shadow.getElementById('app').classList.add('embedded');
  ui=workbench(shadow,{raw,key},{web:true,lang,remember,exit,again:()=>choose()});
  shadow.getElementById('grid').focus({preventScroll:true});
}
function guard(e){
  if(e.target!==host){e.stopImmediatePropagation();e.preventDefault();}
}
function pick(e){
  if(e.target===host)return;
  guard(e);
  if(!e.isTrusted||!(e.target instanceof HTMLElement)||!allowed(e.target)){choose('invalid');return;}
  const el=e.target.closest('pre,p,li,blockquote,samp,article,h1,h2,h3,h4,h5,h6,div,section')||e.target;
  if(el===document.body||el===document.documentElement){choose('invalid');return;}
  try{openText(extract(el,null),'page');}catch{choose('limit');}
}
function choose(label='pick'){
  ui?.close();ui=null;stopPick();
  box('left:50%!important;bottom:5vh!important;transform:translateX(-50%)!important;width:max-content!important;max-width:90vw!important;');
  picker=document.createElement('div');picker.id='picker';picker.lang=lang;
  const cancel=document.createElement('button'), text=document.createElement('span');
  text.textContent=messages[lang][label];
  cancel.textContent=messages[lang].stop+' · Esc';cancel.onclick=exit;
  picker.append(symbol('pick'),text,cancel);shadow.replaceChildren(picker);
  document.addEventListener('click',pick,true);document.addEventListener('pointerdown',guard,true);
  cancel.focus({preventScroll:true});
}
globalThis.__lxColumnExit=exit;
document.addEventListener('keydown',keys,true);
window.addEventListener('pagehide',exit);
chrome.storage?.onChanged?.addListener(changed);
document.documentElement.append(host);
if(selected){
  const node=selected.commonAncestorContainer;
  try{openText(extract(node.nodeType===1?node:node.parentElement,selected),'selection');}
  catch{choose('limit');}
}else choose();
return true;
})();
