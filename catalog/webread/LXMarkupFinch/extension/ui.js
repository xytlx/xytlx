'use strict';
const words = {
  title:['Code blocks','代码块'], offline:['Offline workspace','离线工作台'], live:['Browser extension','浏览器扩展'],
  install:['Extension setup','扩展安装'], file:['Open file','打开文件'], paste:['Paste text','粘贴文本'],
  filter:['Filter by language','按语言筛选'], all:['Select all','全选'], none:['Clear','取消选择'],
  visible:['Select visible','选中可见项'], any:['All','全部'], unnamed:['Plain text','纯文本'],
  empty:['No blocks to preview','暂无可预览的代码块'], emptyHelp:['Paste code, open a UTF-8 text file, or explore a sample page.','粘贴代码、打开 UTF-8 文本文件，或试用示例页。'],
  sample:['Try sample page','打开示例页'], reset:['Clear workspace','清空工作区'], export:['Export','导出'],
  format:['Output format','输出格式'], text:['Plain text','纯文本'], clean:['Remove line numbers','移除原文行号'],
  numbers:['Removes marked gutters or consecutive numeric prefixes. Check the preview for numeric data.','移除标注的行号或连续数字前缀。原文有数字时请核对预览。'],
  preview:['Preview','预览'], expand:['Expand','展开'], copy:['Copy','复制'], download:['Download','下载'],
  privacy:['Local only. No code is saved.','仅在本机处理，不保存代码。'],
  pasteTitle:['Paste code or Markdown','粘贴代码或 Markdown'],
  pasteHint:['Fenced blocks are extracted in order. Without fences, the entire text becomes one block. Extracting replaces this workspace.','按原顺序摘取围栏中的代码。没有围栏时整段作为一个代码块。摘取后将替换当前工作区。'],
  read:['Read as','读取方式'], auto:['Auto-detect fences','自动识别围栏'], literal:['Literal text','保留整段纯文本'], cancel:['Cancel','取消'], extract:['Extract blocks','摘取代码块'],
  guideIntro:['To collect code from web pages, use the extension in desktop Chrome or Edge. This local tool also works without it.','从网页摘取代码时，请在桌面 Chrome 或 Edge 中加载扩展。离线工具可单独使用。'],
  unzip:['Extract LXMarkupFinch-Extension.zip into a folder you can keep.','将 LXMarkupFinch-Extension.zip 解压到可长期保留的文件夹。'],
  manage:['Open chrome://extensions or edge://extensions and enable Developer mode.','打开 chrome://extensions 或 edge://extensions，开启“开发者模式”。'],
  unpacked:['Choose Load unpacked and select the folder containing manifest.json.','点击“加载已解压的扩展程序”，选择包含 manifest.json 的文件夹。'],
  click:['On a normal web page, click LXMarkupFinch in Extensions. Select blocks in the new tab and copy or download.','打开普通网页，在扩展菜单中点击 LXMarkupFinch。在新标签页选择代码块并复制或下载。'],
  guideEnd:['Use Source to return to a block. Browser pages, editors, frames and hidden text are skipped. Only take code you have permission to use.','点击“来源”回到原文。跳过浏览器内部页、编辑区、子框架和隐藏内容。请仅摘取有权使用的代码。'],
  close:['Close','关闭'], origin:['Sample page · Field guide to bird sightings','示例页 · 鸟类观测指南'],
  webpage:['Current page snapshot','当前网页快照'], pasted:['Pasted text','粘贴的文本'], noSource:['Choose a source to begin','请选择来源'],
  selected:['{0} of {1} selected','已选 {0} / {1}'], choose:['Select blocks to export in source order.','请选择代码块，将按来源顺序导出。'],
  line:['1 line','1 行'], lines:['{0} lines','{0} 行'], chars:['{0} characters','{0} 个字符'],
  remove:['Remove block {0} from selection','取消选择代码块 {0}'], source:['Source','来源'],
  jump:['Go to source of block {0}','前往代码块 {0} 的来源'], row:['Line {0}','第 {0} 行'],
  more:['Show all {0} lines','展开全部 {0} 行'], less:['Show fewer lines','收起代码'],
  bad:['Paste non-empty text or a fenced block with content.','请粘贴非空文本或包含代码的围栏。'],
  denied:['Clipboard unavailable. The result is selected. Press Ctrl+C or ⌘C, or download it.','剪贴板不可用，结果已选中。请按 Ctrl+C 或 ⌘C，或下载文件。'],
  copied:['Selection copied.','已复制所选代码。'], downloaded:['Download requested. Check your browser’s downloads.','已请求下载，请在浏览器下载列表中查看。'],
  failed:['Download failed. Use Copy or select the preview.','下载失败，请复制或选中预览内容。'],
  changed:['The source changed or closed. Click the extension again on the original page.','来源页已变化或关闭。请在原网页重新点击扩展。'],
  restricted:['This page is restricted. Try an ordinary web page or paste text here.','此页面受限。请在普通网页使用扩展，或在此粘贴文本。'],
  expired:['Snapshot cleared. Click the extension again on the source page.','快照已清除，请在来源页重新点击扩展。'],
  reading:['Reading text…','正在读取文本…'], waiting:['Collecting visible code…','正在摘取可见代码…'],
  missing:['No visible code blocks found. Try another page or paste code here.','没有找到可见的代码块。请尝试其他页面或粘贴代码。'],
  limit:['Use UTF-8 text without binary data, up to 1 MB and 300 blocks. For complex pages, paste a smaller section.','请使用不含二进制数据的 UTF-8 文本，最大 1 MB、300 块。复杂页面可分段粘贴。'],
  open:['Unclosed fence. The last block runs to the end of the text.','末尾围栏未闭合，已摘取到文本末尾。'],
  savedOff:['Language switched for this tab. Local storage is unavailable.','本标签页语言已切换。本地存储不可用。'],
  capture:['Page capture','网页摘取'], inputSource:['Source text','来源文本'],
  note1:['Count each species in a field notebook.','统计野外笔记中的各个物种。'],
  note2:['List the species seen at more than one station.','列出在多个站点出现的物种。'],
  note3:['Rank sightings from the spring survey.','按春季调查的观测次数排序。'],
  note4:['Keep the records from the lakeside route.','保留湖边路线的记录。'],
  note5:['Preview the first few observations.','预览前几条观测记录。']
};
const paths={
  folder:'M3 18V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v3M3 19l3-8h16l-3 9H3Z',
  paste:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h4',
  sample:'M4 4h16v16H4zM4 9h16M8 6.5h.1M11 6.5h.1',
  puzzle:'M4 4h6a2.6 2.6 0 1 1 5 0h5v6a2.6 2.6 0 1 0 0 5v5h-5a2.6 2.6 0 1 0-5 0H4v-5a2.6 2.6 0 1 1 0-5Z',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  stack:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  markdown:'M2 5h20v14H2zM6 15V9l3 4 3-4v6m5-6v6m-2-2 2 2 2-2',
  text:'M4 7V5h16v2m-8-2v14m-4 0h8',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  copy:'M8 8h12v13H8zM4 16V3h12',download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM8 12l3 3 5-6',
  close:'m6 6 12 12M18 6 6 18',code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  load:'M3 5h18v15H3zM3 9h18m-9 3v5m-2.5-2.5h5',cursor:'m4 3 15 9-7 1 4 7-3 1-4-7-4 5Z',
  jump:'M13 4h7v7M20 4 10 14M10 5H4v15h15v-6',
  down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6'
};
const $=id=>document.getElementById(id);
function node(name,cls='',text=''){
  const el=document.createElement(name);
  el.className=cls;
  el.textContent=text;
  return el;
}
function icon(name){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  const p=document.createElementNS(ns,'path');
  p.setAttribute('d',paths[name]);
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':'true'})) svg.setAttribute(k,v);
  svg.append(p);
  return svg;
}
function button(cls,text,act,symbol){
  const b=node('button',cls,text);
  b.onclick=act;
  if(symbol)b.prepend(icon(symbol));
  return b;
}
const key='LXMarkupFinch.lang';
let lang='en';
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
function t(k,...args){return words[k][lang==='en'?0:1].replace(/\{(\d+)\}/g,(_,i)=>args[i]);}
function langName(v){
  const names={python:'Python',javascript:'JavaScript',typescript:'TypeScript',bash:'Bash',sql:'SQL',css:'CSS',html:'HTML',json:'JSON',ruby:'Ruby',rust:'Rust'};
  return v ? Object.hasOwn(names,v)? names[v]:v : t('unnamed');
}
function dot(v){
  const el=node('span','dot');
  const colors={python:'#76b6ff',javascript:'#74e8f2',sql:'#c3a3fa',bash:'#53d7b4'};
  el.style.backgroundColor=Object.hasOwn(colors,v)?colors[v]:'#a3bef6';
  return el;
}
function tagName(v){
  const el=node('span','tag',langName(v));
  el.prepend(dot(v));
  return el;
}
function lines(n){return n===1?t('line'):t('lines',n);}
function num(i){return String(i+1).padStart(2,'0');}
// Bounded lexical accents only. User input is always added through text nodes.
function accent(parent,line,language){
  if(!language || line.length>1200){parent.append(line);return;}
  const re=/(#[^\n]*|\/\/.*|-- .*)|("[^\n"]*"|'[^\n']*')|(\b(?:from|import|def|if|else|for|in|return|as|const|let|var|new|function|of|select|sum|count|group|by|desc|order|where|limit|and|true|false)\b)|(\b\w+(?=\())|(\b\d+\b)/gi;
  let last=0;
  for(const m of line.matchAll(re)){
    parent.append(line.slice(last,m.index),node('span',['comment','literal','kw','fn','number'][m.slice(1).findIndex(Boolean)],m[0]));
    last=m.index+m[0].length;
  }
  parent.append(line.slice(last));
}
