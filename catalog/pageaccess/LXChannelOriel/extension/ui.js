(() => {
  'use strict';
  const words = {
    languages:['Languages','语言筛选'], base:['Language','主语言'],exact:['Exact tag','完整标签'],
    all:['All single-language posts','全部单语帖子'],unknown:['Unlabelled','未标注'],mixed:['Multilingual','多语与混合'],
    review:['Keep in view','保留显示'],reviewHint:['These groups stay visible across language filters.','以下两组独立于语言筛选，可随时展开。'],
    reset:['Show all','全部恢复'],stop:['Restore & stop','恢复并停止'],fold:['Fold','折叠'],open:['Show post','展开帖子'],
    direct:['Post tag','帖子声明'],nested:['Inner tag','内部声明'],table:['Table','数据表'],none:['No post tag','无帖子声明'],
    several:['Multiple sources','多处声明'],empty:['Empty tag','空标签'],invalid:['Unclear tag','标签不明'],
    switcher:['Interface language','界面语言'],filter:['Match by','匹配方式'],
    count:['{n} visible','显示 {n} 条'],folded:['{n} folded','折叠 {n} 条'],total:['{n} posts','共 {n} 条'],
    live:['Current tab','当前标签页'],waiting:['No posts found. Waiting for articles to appear.','未找到帖子。出现文章后会自动筛选。'],
    side:['Move panel','移动面板'],min:['Minimize panel','收起面板'],max:['Open panel','展开面板'],
    unsaved:['Language changed for this session only.','仅在本次使用中切换了界面语言。'],
    explain:['Only tags inside posts count. The page language is ignored.','只统计帖子内部的声明，忽略页面默认语言。'],
    help:['How it works','使用说明'],guide:['Install extension','安装扩展'],reading:['Feed reader','信息流阅读器'],
    demo:['Sample feed','示例信息流'],own:['Imported feed','已导入信息流'],import:['Import feed','导入信息流'],
    export:['Export draft','导出筛选稿'],feed:['Reading list','阅读列表'],load:['Load sample','载入示例'],
    local:['Offline','离线运行'],desc:['Choose a language to fold other posts. Open any post to read it again.','选择语言即可折叠其他帖子。随时可以单独展开阅读。'],
    input:['Paste HTML or a table','粘贴 HTML 或数据表'],file:['Choose file','选择文件'],apply:['Read posts','读取帖子'],cancel:['Cancel','取消'],
    format:['Paste HTML articles or paragraphs, a CSV / TSV table with lang and text columns, or a JSON draft. UTF-8, up to 2 MiB and 2,000 posts.','粘贴 HTML 文章或段落、含 lang 和 text 列的 CSV / TSV 表格，或导入 JSON 筛选稿。限 UTF-8、2 MiB、2,000 条。'],
    failed:['No readable posts. Check the article tags or the lang and text columns, then try again.','没有可读帖子。请检查文章标签或 lang 和 text 列后重试。'],
    limit:['Use a smaller file or paste fewer posts.','请缩小文件或减少粘贴的帖子数量。'],
    decode:['Cannot read this file. Choose a UTF-8 text file.','无法读取此文件，请选择 UTF-8 文本文件。'],
    busy:['Reading…','正在读取…'],replacement:['Replace this feed?','要替换当前信息流吗？'],
    risk:['This replaces the imported posts and your filters. Cancel to export the visible posts first.','将替换导入的帖子和筛选条件。可以取消并先导出当前显示的帖子。'],
    replace:['Replace feed','替换信息流'],close:['Close','关闭'],done:['JSON draft prepared with {n} visible posts.','已生成含 {n} 条可见帖子的 JSON 筛选稿。'],
    noPosts:['All posts are folded. Show all or open a post below.','所有帖子均已折叠。可全部恢复，或单独展开下方帖子。'],
    how1:['A language matches its variants. Exact tag distinguishes en-US from en-GB and zh-Hans from zh-Hant.','主语言包含所有变体。完整标签区分 en-US 与 en-GB，也区分 zh-Hans 与 zh-Hant。'],
    how2:['Text inherits the nearest lang inside its post. Empty, missing and unusable tags go to Unlabelled. Multiple tags or partly labelled text go to Multilingual. Each post counts once.','正文继承帖子内最近的 lang。缺失、空值或无法使用的标签归入未标注。多个标签或仅部分有标注归入多语与混合。每条只计一次。'],
    how3:['Export saves the visible posts as JSON, including manually opened ones. It preserves text and tag values, without page markup. Changing a filter clears individual overrides.','导出为 JSON，仅保留当前可见帖子，包括手动展开的帖子。导出保留正文和标签值，去除网页标记。更改筛选条件会清除单条例外。'],
    how4:['This offline reader uses sample or imported data. Install the extension separately to filter a live tab. Only your language preference is saved.','离线阅读器仅处理示例或导入数据。筛选实际网页需单独安装扩展。仅保存界面语言偏好。'],
    step1:['Extract LXChannelOriel-Extension.zip to a folder you can keep.','将 LXChannelOriel-Extension.zip 解压到准备长期保留的文件夹。'],
    step2:['Open chrome://extensions or edge://extensions and turn on Developer mode.','打开 chrome://extensions 或 edge://extensions，启用开发者模式。'],
    step3:['Choose Load unpacked and select the folder containing manifest.json.','点击“加载已解压的扩展程序”，选择含 manifest.json 的文件夹。'],
    step4:['On an HTTP or HTTPS feed, click LXChannelOriel in Extensions. Restore & stop removes filters. A ! means the page is restricted.','在 HTTP 或 HTTPS 信息流页，从扩展菜单点击 LXChannelOriel。点击“恢复并停止”可移除筛选。感叹号表示页面受限。'],
    index:['Post {n}','第 {n} 条'],privacy:['Posts stay on this device','正文留在本机'],source:['Source','标注来源']
  };
  const paths = {
    down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    up:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
    folder:'M3 6h7l2 3h9v11H3zM3 10h18',
    plus:'M4 12h16M12 4v16',minus:'M4 12h16',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.2',
    tab:'M3 4h18v16H3zM3 9h18M7 6.5h.1M10 6.5h.1',move:'M3 12h18m-5-5 5 5-5 5M8 7l-5 5 5 5',
    check:'M4 12l5 5L20 6',close:'M5 5l14 14M19 5 5 19',
    reset:'M4 11a8 8 0 1 1 2 7M4 4v7h7',shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
    list:'M4 5h16M4 12h16M4 19h16',book:'M12 6 3 4v14l9 2 9-2V4l-9 2v14',
    archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
    cursor:'M4 3l6 17 3-7 7-3zM13 13l7 7',toggle:'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6M16 10a2 2 0 1 0 .1 0',
    globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-8 10 0 20 8-10 0-20'
  };
  const icon=(name)=>`<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const translator=lang=>(key,n)=>words[key][Number(lang==='zh-CN')].replace('{n}',n);
  function languages(lang,t){
    return `<div class="pair" role="group" aria-label="${t('switcher')}"><button id="en" lang="en" aria-pressed="${lang==='en'}">English</button><button id="zh" lang="zh-CN" aria-pressed="${lang==='zh-CN'}">简体中文</button></div>`;
  }
  function filters(items,f,lang,t){
    const {rows,mixed,unknown,single}=OrielCore.count(items,f.mode);
    const names=new Intl.DisplayNames([lang],{type:'language',fallback:'none',languageDisplay:'standard'});
    if(f.value && !rows.some(([key])=>key===f.value)) rows.push([f.value,0]);
    const line=([key,n])=>{
      let label;
      try { if(key) label=names.of(key) } catch {}
      const selected=key===f.value;
      return `<button class="choice" data-value="${key}" aria-pressed="${selected}">
        <span class="radio"></span><span class="label">${key?esc(label||key):t('all')}${label?` <code>${key}</code>`:''}</span>
        <b>${n}</b>${key?`<i style="--w:${100*n/Math.max(single,1)}%"></i>`:''}</button>`;
    };
    const toggle=(k,n)=>`<button class="choice special" data-kind="${k}" role="switch" aria-checked="${f[k]}"><span class="label">${t(k)}</span><b>${n}</b><span class="switch"></span></button>`;
    return `<div class="mode pair" role="group" aria-label="${t('filter')}">${['base','exact'].map(k=>`<button data-mode="${k}" aria-pressed="${f.mode===k}">${t(k)}</button>`).join('')}</div>
      <div class="choices">${[['',single],...rows].map(line).join('')}</div>
      <h3>${t('review')}</h3>${toggle('unknown',unknown)}${toggle('mixed',mixed)}
      <p class="tip">${t('reviewHint')}</p>`;
  }
  function change(b,f){
    const {value,mode,kind}=b.dataset;
    if(value!==undefined) f.value=value;
    else if(mode) {if(mode!==f.mode) f.value='';f.mode=mode}
    else if(kind) f[kind]=!f[kind];
    else return false;
    return true;
  }
  function label(p,t){
    if(p.kind==='single') return p.tags[0];
    if(p.kind==='unknown') return t('unknown');
    return t('mixed')+(p.tags.length?' · '+p.tags.join(' + '):'');
  }
  function source(p,t){
    return t(p.kind==='unknown' && p.raw.some(x=>x) ? 'invalid' : p.source);
  }
  const css=`
    *{box-sizing:border-box}
    button{font:inherit;color:inherit;background:white;padding:0;border:0;cursor:pointer;display:inline-flex;justify-content:center;align-items:center;gap:8px;min-height:34px;font-size:14px;font-weight:600;line-height:1.35}
    button:hover{background:#eef3fc;color:#123baf}
    button:disabled{opacity:.56;cursor:default}
    :focus-visible{outline:3px solid #1266df;outline-offset:2px}
    svg{flex:none}button,code,b{font-variant-numeric:tabular-nums}
    .pair{display:inline-flex;padding:3px;background:#eef1f6;border-radius:8px;gap:2px}
    .pair button{min-height:30px;background:none;padding:4px 12px;border-radius:6px;font-size:13px;color:#4c596e}
    .pair button:hover{color:#123baf;background:#f9fbff}
    .pair button[aria-pressed=true]{color:#153ba1;background:white;box-shadow:0 1px 4px #12245226}
    .mode{display:flex;margin:16px 0 12px}
    .mode button{flex:1}
    .choice{position:relative;width:100%;text-align:left;padding:12px 10px;gap:12px;justify-content:start;border-radius:6px;min-height:48px}
    .choice .label{flex:1;overflow-wrap:anywhere;font-weight:500}
    .choice code{font:12px Consolas,monospace;color:#59697c;margin-left:4px}
    .choice[aria-pressed=true]{background:#edf3ff;color:#133fae}
    .choice[aria-pressed=true] .label,.choice:first-child .label{font-weight:650}
    .radio{border:1.5px solid #788498;border-radius:100%;height:16px;width:16px;flex:none}
    [aria-pressed=true] .radio{border:5px solid #2051cd}
    .choice i{position:absolute;bottom:3px;left:38px;right:10px;background:#e7ecf4;height:2px}
    .choice i:before{content:"";display:block;width:var(--w);height:100%;background:#436edb}
    h3{font-size:13px;letter-spacing:.075em;text-transform:uppercase;margin:24px 0 4px;border-top:2px solid #9254da;padding-top:16px;color:#742dc5}
    .special{min-height:40px;padding:8px 6px}
    .special .switch{background:#768195;border-radius:16px;width:32px;height:18px;display:flex;padding:3px;flex:none}
    .special[aria-checked=true] .switch{background:#8746d2;justify-content:flex-end}
    .switch:before{content:"";width:12px;height:12px;background:white;border-radius:100%}
    .tip{margin:10px 4px 0;color:#526075;font-size:13px;line-height:1.55}
    .text{background:none;color:#1643b3;padding:5px 8px;border-radius:5px}
    .outline{padding:7px 13px;border:1px solid #b4bece;border-radius:7px}
    @media(forced-colors:active){[aria-pressed=true],[aria-checked=true]{outline:2px solid Highlight;outline-offset:-3px}}
  `;
  globalThis.OrielUI={words,icon,esc,translator,languages,filters,change,label,source,css};
})();
