(() => {
  'use strict';
  const words={
    contents:['Contents','目录'],search:['Find a heading','搜索标题'],clear:['Clear search','清除搜索'],
    all:['Collapse all','全部折叠'],expand:['Expand all','全部展开'],collapse:['Collapse','折叠'],open:['Expand','展开'],
    outline:['Show contents','显示目录'],hide:['Hide contents','收起目录'],close:['Close','关闭'],
    empty:['No visible headings. Expand the page content, then rescan.','未找到可见标题。展开页面内容后重新扫描。'],
    none:['No matching headings. Try another word.','没有匹配的标题，请换个词。'],
    prev:['Previous','上一节'],next:['Next','下一节'],export:['Export outline','导出目录'],
    keys:['With focus here, press Alt + ↑ or ↓ to move between headings.','焦点在目录内时，按 Alt + ↑ 或 ↓ 切换章节。'],
    help:['Keyboard controls','键盘操作'],dock:['Switch sides','切换停靠位置'],refresh:['Rescan headings','重新扫描标题'],
    scanned:['Outline updated.','目录已更新。'],busy:['Reading headings…','正在读取标题…'],
    limited:['Showing up to 500 headings. Very long titles or pages are limited.','最多显示 500 个标题，超长标题或页面会受限。'],
    links:['Include unique section links','附上唯一章节链接'],risk:['Check addresses before sharing. Only simple page URLs and existing, unique IDs qualify.','分享前请检查地址。仅使用简单网页地址与已有的唯一 ID。'],
    full:['Includes the full outline, even folded sections.','导出完整目录，包含已折叠的章节。'],
    local:['Local headings have no web links.','本地标题不含网页链接。'],
    txt:['Plain text','纯文本'],back:['Back to contents','返回目录'],preview:['Outline preview','目录预览'],
    copy:['Copy','复制'],save:['Save file','保存文件'],copied:['Outline copied.','目录已复制。'],
    manual:['Select the text and press Ctrl+C or ⌘C.','请选择文本，按 Ctrl+C 或 ⌘C 复制。'],
    saved:['Download requested.','已请求下载。'],changed:['The page changed. Rescan the outline.','页面已变化，请重新扫描目录。'],
    error:['Unable to read this page. Open a regular web page and try again.','无法读取此页面。请打开普通网页后重试。'],
    restricted:['This page is restricted. Open a regular HTTP or HTTPS page and click the toolbar icon again.','此页面受限。请打开普通 HTTP 或 HTTPS 网页，再次点击工具栏图标。'],
    temporary:['Language applies for this session only.','语言仅在本次使用中生效。'],
    reader:['Offline reader','离线阅读器'],install:['Install extension','安装扩展'],sample:['Sample','示例'],source:['Sample document','示例文档'],
    pasted:['Pasted text','粘贴的文本'],paste:['Paste text','粘贴文本'],file:['Open file','打开文件'],
    load:['Build outline','生成目录'],cancel:['Cancel','取消'],text:['Markdown or heading list','Markdown 或标题列表'],
    hint:['Start headings with # or ##, or use H1: and H2:. Text stays on this device.','用 #、## 或 H1:、H2: 标记标题。文本只在本机处理。'],
    invalid:['No headings yet. Try “# Title” on its own line.','未发现标题。试试单独写一行“# 标题”。'],
    limit:['Use UTF-8 text up to 1 MiB, 20,000 lines, 500 headings and 2,000 characters per heading.','请使用不超过 1 MiB、20,000 行的 UTF-8 文本。最多 500 个标题，每个 2,000 字符。'],
    reset:['Replace your document with the sample?','用示例替换当前文档？'],loss:['Your work is only in this window. Save anything you need first.','当前内容仅保留在此窗口，请先保存需要的内容。'],
    replace:['Use sample','换成示例'],reading:['Opening file…','正在打开文件…'],sampleTitle:['Field journal','野外手记'],
    leaf:['Coast & current','海岸与潮流'],figure:['Fig. 01   /   Low water at the inlet','图 01   /   湾口低潮'],
    position:['Section','章节'],lang:['Language','语言'],openFile:['Select a UTF-8 text or Markdown file','选择 UTF-8 文本或 Markdown 文件'],
    guideTitle:['Use on a web page','在网页中使用'],
    g1:['Unzip LXHeadingDunlin-Extension.zip. Keep the folder containing manifest.json.','解压 LXHeadingDunlin-Extension.zip，保留含 manifest.json 的文件夹。'],
    g2:['Open chrome://extensions or edge://extensions. Turn on Developer mode and choose Load unpacked. Select that folder.','打开 chrome://extensions 或 edge://extensions，开启开发者模式，选择“加载解压缩的扩展”并选中该文件夹。'],
    g3:['On an ordinary web page, click LXHeadingDunlin in the extensions menu. Close the outline with ×.','在普通网页中，从扩展菜单点击 LXHeadingDunlin。点击 × 移除目录。'],
    offline:['This offline reader works independently. It cannot inspect other tabs.','离线阅读器可单独使用，无法读取其他标签页。'],
    dirty:['Replace the text you are working on?','替换正在编辑的文本？'],
    filesError:['Could not read the file. Choose plain UTF-8 text.','读取失败，请选择 UTF-8 纯文本文件。']
  };
  const paths={
    lens:'M17 17l5 5 M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    x:'M5 5l14 14M5 19L19 5', up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
    left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
    list:'M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12',
    dock:'M2 4h20v16H2zM9 4v16M17 9l-3 3 3 3',
    hide:'M2 4h20v16H2zM9 4v16M17 9l-3 3 3 3',
    fold:'M7 3l5 5 5-5M7 21l5-5 5 5M4 12h16',
    unfold:'M7 8l5-5 5 5M7 16l5 5 5-5M4 12h16',
    reload:'M20 8a9 9 0 1 0 .5 8M20 3v6h-6',
    export:'M12 16V3m-5 5 5-5 5 5M4 13v8h16v-8',
    save:'M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6',
    copy:'M9 9h12v12H9zM15 6V3H3v12h3',
    folder:'M2 7V4h8l2 3h9v3M2 7v13h17l3-10H5l-3 10',
    book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    paste:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4',
    plug:'M5 4h5a3 3 0 1 1 5 0h5v6a3 3 0 1 1 0 5v5h-6a3 3 0 1 0-5 0H4v-5a3 3 0 1 0 0-6V4z',
    keyboard:'M2 5h20v14H2zM6 9h.5m3 0h.5m4 0h.5m3 0h.5M6 12h.5m3 0h.5m4 0h.5m3 0h.5M8 15h8',
    minimize:'M4 12h16', dash:'M6 12h12'
  };
  function icon(key){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:18,height:18,fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(k,v);
    const path=document.createElementNS(ns,'path');path.setAttribute('d',paths[key]);svg.append(path);
    return svg;
  }
  function element(tag,classes='',text=''){
    const e=document.createElement(tag);e.className=classes;e.textContent=text;return e;
  }
  function ui(lang){
    const t=k=>words[k][lang==='zh-CN'?1:0];
    function button(id,key,art,show,act){
      const b=element('button',show?'':'square'); b.type='button';
      if(id)b.id=id;
      if(key)b.dataset.label=key;
      if(art)b.append(icon(art));
      if(show){const s=element('span');s.dataset.t=key;b.append(s)}
      b.addEventListener('click',act);return b;
    }
    function translate(root,value){
      lang=value==='zh-CN'?value:'en';
      root.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
      root.querySelectorAll('[data-label]').forEach(el=>{
        el.title=t(el.dataset.label);el.setAttribute('aria-label',el.title);
      });
      root.querySelectorAll('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.lang===lang)));
    }
    return {t,translate,button};
  }
  globalThis.DunlinUI={words,icon,element,ui};
})();
