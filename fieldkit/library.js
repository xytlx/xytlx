'use strict'
const $=id=>document.getElementById(id)
const {rows,groups,kinds}=JSON.parse($('records').textContent)
const ink={
 all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 star:'M12 2.9l2.9 5.9 6.6.9-4.8 4.7 1.1 6.5L12 18l-5.8 2.9 1.1-6.5-4.8-4.7 6.6-.9z',
 recent:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
 agentcraft:'M4 4h16v14H9l-5 3ZM8 9h8M8 13h5',
 agentops:'M3 5h18v14H3zM7 10h4l2-2m-6 6h3l3 2m3-8h2m-2 8h2',
 mcplink:'M5 3v4m5-4v4M3 7h9v2a4 4 0 01-4 4H7a4 4 0 01-4-4zM7 13v3a4 4 0 008 0V9a3 3 0 016 0v4',
 modelassist:'M18 6c0 4-15 4-15 0s15-4 15 0v3M3 6v10q0 3 6 3M3 11q1 2 6 2M19 15a4 4 0 1 1-8 0 4 4 0 1 1 8 0M18 18l4 4',
 codeaids:'M2 4h20v16H2zM2 8h20M6 12l3 2-3 2m6 0h5',
 analysiswork:'M3 3v18h18M7 18v-6m5 6V9m5 9v-5M6 7l5-3 6 4 4-3',
 browserdesk:'M3 6h18v14H3zM6 3h12M3 10h18M10 10v10',
 pageaccess:'M2 3h20v14H2zM10 7l5 3-5 3zM3 21h8m4 0h6',
 browserwrite:'M4 4h9M4 9h6M4 14h3 M10 17L20 7l3 3-10 10-4 1z M17 10l3 3',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19L19 5',out:'M6 18L18 6M7 6h11v11',
 guide:'M4 4h16v16H4z M8 4v16m4-11h4m-4 4h4',
 zoom:'M3 9V3h6m6 0h6v6m0 6v6h-6M3 15v6h6',download:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',
 help:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M9 9a3 3 0 115 2.3c-1.8 1.5-2 1.4-2 3M12 17v.2',
 hint:'M9 18c0-4-4-4-4-9a7 7 0 1114 0c0 5-4 5-4 9H9zm1 3h4',
 folder:'M3 6h7l2 2h9v12H3z M3 6V4h6l2 2',next:'M4 12h16m-6-6 6 6-6 6'
}
function icon(key){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('d',ink[key]);svg.append(path);return svg
}
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
const label=(e,s)=>{e.setAttribute('aria-label',s);e.title=s}
const button=(key,art,title)=>{const e=$(key);e.replaceChildren(icon(art));label(e,title)}
const key='xytlx.field.volume6.',get=k=>{try{return localStorage.getItem(key+k)}catch{return null}}
let timer
function status(t){clearTimeout(timer);$('status').textContent=t;timer=setTimeout(()=>$('status').textContent='',3500)}
function save(k,v){try{localStorage.setItem(key+k,v)}catch{status(t('Only this session will remember the change.','仅本次打开期间记住更改。'))}}
let zh=get('language')==='zh-CN',category='all',kind='all',selected=rows[0],shown=[],slide=0,stars=new Set()
try{const v=JSON.parse(get('stars'));if(Array.isArray(v))stars=new Set(v.filter(a=>rows.some(r=>r.id===a)))}catch{}
const t=(en,cn)=>zh?cn:en,pick=r=>r[+zh],ui=(id,en,cn)=>$(id).textContent=t(en,cn)
function lang(){
 $('page').lang=zh?'zh-CN':'en'
 document.title=t('LX Tool Library · xytlx','LX 开源工具库 · xytlx')
 ui('skip','Search tools','搜索工具');ui('brand','LX Tool Library','LX 开源工具库');ui('task','Browse by task','按用途查看')
 ui('offline','Works offline','支持离线')
 ui('pastText','Last opened on this device','本机最近打开')
 ui('forget','Clear list','清空记录')
 ui('head','Tools','工具');ui('first','Try it first','上手练习');ui('reset','Show all tools','显示全部工具')
 label($('q'),t('Search tools','搜索工具'));$('q').placeholder=t('Search by tool, task or file type','搜索名称、用途或文件类型')
 label($('languages'),t('Language','界面语言'))
 $('en').setAttribute('aria-pressed',!zh);$('zh').setAttribute('aria-pressed',zh)
 button('help','help',t('How to use this library','使用说明'));button('clear','close',t('Clear search','清空搜索'))
 button('prev','left',t('Previous screenshot','上一张截图'));button('next','right',t('Next screenshot','下一张截图'))
 for(const k of ['dismiss','close'])button(k,'close',t('Close','关闭'))
 label($('zoom'),t('Enlarge screenshot','放大截图'));$('zoomIcon').replaceChildren(icon('zoom'))
 $('hint').replaceChildren(icon('hint'));label($('menu'),t('Choose a task','选择用途'))
 label($('kind'),t('Filter by format','按形式筛选'));label($('categories'),t('Choose a task','选择用途'))
 $('kind').replaceChildren(new Option(t('All formats','全部形式'),'all'))
 for(const [k,v]of Object.entries(kinds))$('kind').add(new Option(pick(v),k))
 $('kind').value=kind
 ui('missing','Preview unavailable. If you opened the ZIP directly, use Extract All. Keep the tools folder next to Open.html, then reopen the page.','无法显示预览。如果你直接打开了压缩包，请先选择“全部解压”。将 tools 文件夹和 Open.html 保留在同一目录，再打开页面。')
}
let recent=[]
try{const a=JSON.parse(get('recent')); if(Array.isArray(a))recent=[...new Set(a.filter(k=>rows.some(r=>r.id===k)))].slice(0,10)}catch{}
function track(id){
 recent=[id,...recent.filter(v=>v!==id)].slice(0,10)
 save('recent',JSON.stringify(recent))
 menu()
}
function menu(){
 $('categories').replaceChildren()
 const keys=['all','saved','recent',...Object.keys(groups)]
 if($('groups').childElementCount!==keys.length-3){
  $('groups').replaceChildren()
  for(const id of keys.slice(3)){const e=el('button');e.dataset.group=id;e.id='group-'+id;$('groups').append(e)}
 }
 for(const id of keys){
  const title=id==='all'?t('All tools','全部工具'):id==='recent'?t('Recent','最近打开'):id==='saved'?t('Favorites','我的收藏'):pick(groups[id])
  const number=id==='all'?rows.length:id==='recent'?recent.length:id==='saved'?stars.size:rows.filter(r=>r.group===id).length
  const e=$(id==='all'||id==='saved'||id==='recent'?id:'group-'+id)
  e.replaceChildren(icon(id==='saved'?'star':id),el('span',title),el('em',String(number)))
  e.setAttribute('aria-pressed',category===id)
  e.onclick=()=>{category=id;render()}
  $('categories').add(new Option(title+' ('+number+')',id))
 }
 $('categories').value=category
}
function link(txt,p,art,cls='',download=false){
 const a=el('a',txt,cls);a.href=p
 if(download)a.setAttribute('download','')
 else{a.target='_blank';a.rel='noopener noreferrer'}
 if(art)a.prepend(icon(art));return a
}
function showPreview(ok){
 $('missing').hidden=ok
 $('zoom').hidden=!ok
}
$('screen').onload=()=>showPreview(true)
$('screen').onerror=()=>showPreview(false)
function watchIcon(img){
 img.onerror=()=>{img.style.visibility='hidden'}
 img.onload=()=>{img.style.visibility=''}
}
watchIcon($('icon'))
function shot(){
 if(!selected)return
 const a=selected,order=zh?['zh','action','preview']:['preview','action','zh']
 const caption={preview:t('English workspace','英文界面'),action:t('In use','操作示例'),zh:t('Chinese workspace','简体中文界面')}[order[slide]]
 $('screen').src=a.base+'docs/'+order[slide]+'.png'
 $('screen').alt=a.id+' · '+caption
 $('caption').textContent=caption;$('pos').textContent=(slide+1)+' / 3'
}
function inspect(animate=false){
 const a=selected
 $('detail').hidden=!a
 if(!a)return
 $('icon').src=a.base+'icon.svg'
 $('category').textContent=pick(groups[a.group])
 $('appName').textContent=a.id
 $('overview').textContent=pick(a.summary)
 $('tip').textContent=pick(a.exercise)
 button('pin','star',stars.has(a.id)?t('Remove from favorites','移出收藏'):t('Add to favorites','加入收藏'))
 $('pin').setAttribute('aria-pressed',stars.has(a.id))
 const actions=$('actions'),res=$('resources')
 actions.replaceChildren();res.replaceChildren()
 const open=link(t('Open offline','打开离线版'),a.base+a.id+'.html','out','mainAction');open.id='open';open.addEventListener('click',()=>track(a.id))
 const actionLabel=a.kind==='extension'?t('Set up extension','设置浏览器扩展'):t('Connect MCP','连接 MCP')
 const setup=el('button',actionLabel,'soft');setup.id='setup';setup.onclick=()=>help(a);actions.append(open,setup)
 const guide=link(t('Read guide','阅读说明'),a.base+(zh?'README.zh-CN.md':'README.md'),'guide')
 res.append(guide,link(t('Files','文件夹'),a.base,'folder'),link(t('Source ZIP','源码包'),a.base+a.id+'-Source.zip','download','',true),link(t('License','许可'),a.base+'LICENSE'))
 if(a.adapter)res.append(link(t('Adapter guide','适配器说明'),a.base+'adapter/README.md','guide'))
 if(a.kind==='extension')res.append(link(t('Extension folder','扩展目录'),a.base+'extension/','folder'))
 shot()
 if(animate){$('detail').scrollTop=0;$('info').classList.remove('reveal');void $('info').offsetHeight;$('info').classList.add('reveal')}
}

function render(){
 const s=$('q').value.trim().toLowerCase(),words=s.split(/\s+/)
 $('clear').hidden=!s;$('key').hidden=!!s
 shown=rows.filter(a=>{
  if(category==='recent'?!recent.includes(a.id):category==='saved'?!stars.has(a.id):category!=='all'&&a.group!==category)return false
  if(kind!=='all'&&kind!==a.kind)return false
  const bag=[a.id,a.title,a.label,...a.summary,...a.exercise,...groups[a.group],...kinds[a.kind],a.kind,...(a.tags||[]),...a.operations.map(operation=>operation.key)].join(' ').toLowerCase()
  return words.every(w=>bag.includes(w))
 })
 if(s&&category!=='recent'){
  const exact=a=>a.operations.some(op=>op.key===s)
  shown.sort((a,b)=>Number(exact(b))-Number(exact(a)))
 }
 if(category==='recent')shown.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id))
 $('pastActions').hidden=category!=='recent'||!recent.length
 if(!shown.includes(selected)){selected=shown[0];slide=0}
 menu()
 $('count').textContent=String(shown.length)
 $('results').hidden=!shown.length;$('empty').hidden=!!shown.length
 $('reason').textContent=category==='recent'&&!recent.length?t('Use Open offline to start a tool. The last ten tools you open will appear here.','点击“打开离线版”即可开始使用。这里会显示最近打开的十款工具。'):category==='saved'&&!stars.size?t('Select the star beside a tool to keep it here.','点击工具名称旁的星标，就能在这里找到它。'):t('No match. Try a shorter word or show all tools.','没有匹配项。请缩短关键词或显示全部工具。')
 $('results').replaceChildren()
 for(const a of shown){
  const li=el('li'),e=el('button',null,'entry'),img=el('img'),line=el('span'),top=el('span',null,'rowHead')
  e.dataset.app=a.id;e.setAttribute('aria-current',String(a===selected))
  watchIcon(img);img.src=a.base+'icon.svg';img.alt=''
  top.append(el('strong',zh?a.title:a.label))
  if(stars.has(a.id))top.append(icon('star'))
  line.append(top,el('span',a.id,'desc'),el('span',pick(kinds[a.kind]),'type'))
  e.append(img,line)
  e.onclick=()=>{
   selected=a;slide=0
   for(const k of document.querySelectorAll('[data-app]'))k.setAttribute('aria-current',String(k===e))
   inspect(true)
   if(matchMedia('(max-width:615px)').matches)$('detail').focus()
  }
  li.append(e);$('results').append(li)
 }
 $('results').scrollTop=0
 inspect()
}
function updateLanguage(v){
 zh=v;save('language',zh?'zh-CN':'en');const top=$('results').scrollTop
 lang();render();$('results').scrollTop=top
}
function localPath(relative,entry=location.href){
 try{
  const origin=new URL(entry)
  if(origin.protocol!=='file:'||origin.host||origin.pathname.startsWith('//')||/%(?:2f|5c)/i.test(origin.pathname))return null
  const value=decodeURIComponent(new URL(relative,origin).pathname)
  if(/[\u0000-\u001f\u007f\\]/.test(value))return null
  return /^\/[A-Za-z]:\//.test(value)?value.slice(1).replaceAll('/','\\'):value
 }catch{return null}
}
function setupCopy(a,body){
 const ext=a.kind==='extension',name=localPath(a.base+(ext?'extension':'adapter/main.cjs'))
 if(!name)return
 const args=[name]
 if(a.number===11)args.push('--source',localPath(a.base+'adapter/sample.json'))
 if(zh)args.push('--lang','zh-CN')
 const value=ext?name:JSON.stringify({command:'node',args},null,2)
 const title=el('h3',ext?t('Folder on this device','本机文件夹'):t('Local client settings','本机客户端参数'))
 const copy=el('button',ext?t('Copy folder path','复制文件夹路径'):t('Copy JSON','复制 JSON'),'soft')
 const preview=el('code',value),status=el('span')
 preview.id='commandPreview';copy.id='copySetup';status.setAttribute('role','status')
 const bar=el('div',null,'copyRow')
 bar.append(copy,status)
 copy.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(value)
   status.textContent=t('Copied.','已复制。')
  }catch{
   const range=document.createRange();range.selectNodeContents(preview)
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range)
   status.textContent=t('Selected. Press Ctrl+C or ⌘C.','已选中。请按 Ctrl+C 或 ⌘C。')
  }
 }
 const note=ext?t('Paste this path in the folder picker.','在文件夹选择窗口中粘贴这条路径。'):t('For a local stdio connection, set the command to node. Add the items in args in order, one per argument. Use the JSON directly only if your client accepts this format.','选择本机标准输入输出（stdio）连接，命令填 node。按顺序将 args 中的每一项分别作为一个参数。仅在客户端支持此格式时直接粘贴 JSON。')
 body.append(title,el('p',note),preview,bar,el('p',t('The path can contain your name. Keep it private. Reopen this file to update the path after moving the folder.','本机路径可能包含姓名，请勿公开。移动文件夹后，重新打开本页即可更新路径。')))
}
function help(a){
 const body=$('body');body.replaceChildren()
 const h=(en,cn)=>body.append(el('h3',t(en,cn))),p=(en,cn)=>body.append(el('p',t(en,cn)))
 $('helpTitle').textContent=a?a.id:t('Using this library','使用离线工具库')
 if(!a){
  h('Choose a task','查找工具')
  p('Extract the full collection before opening it. Search in English or Chinese or enter an MCP operation name. Choose a tool and try its example. Clear the search to see the other tools.','请先完整解压合辑。输入中英文关键词或 MCP 操作名，选择工具并试用样例。清空搜索框即可重新查看其他工具。')
  h('Your local list','本地记录')
  p('This page remembers your language, favorites and up to ten tool names you open here. Clear the recent list without changing favorites. Search terms and tool inputs are not saved by this page.','本页记住你选择的语言、收藏和最近打开的十个工具名称。清空最近记录不影响收藏。本页不保存搜索词和工具中的输入。')
  h('Explore by keyboard','键盘操作')
  p('Use Ctrl K or ⌘ K to search. Press Enter in the search box to focus the first result. Use the arrow keys in the list to preview more tools. Escape closes a dialog.','按 Ctrl K 或 ⌘ K 搜索，在搜索框按回车跳到首个结果。上下方向键切换预览，按 Esc 关闭对话框。')
  h('Open files locally','在本机打开')
  p('Open offline starts an offline page in a new tab. It works on its own. To connect an assistant or work with a live page, use the separate setup button and read the guide first.','点“打开离线版”就能在新标签页单独使用离线版。要接入助手或处理正在浏览的网页，请点旁边的设置按钮，先读说明再启用。')
  h('Privacy','隐私')
  p('This directory makes no network requests. When local storage is available, this browser keeps your language, favorites and up to ten recent tool names. Each tool has its own data settings.','本目录不发起网络请求。本地存储可用时，浏览器会保存语言偏好、收藏和最近打开的最多十个工具名称。各款工具有自己的数据设置。')
 }else{
  h('What to check','使用前请确认')
  const boundary=el('p',pick(a.scope));boundary.id='scopeNote'
  body.append(boundary)
  const steps=(list,text)=>{
   const ol=el('ol');for(const line of list)ol.append(el('li',line))
   body.append(ol);if(text)body.append(el('code',text))
  }
  if(a.kind==='extension'){
   h('Before you install','安装前先看')
   const explain={
    activeTab:t('Temporary access to the current tab when you invoke the extension.','你主动调用扩展后，临时访问当前标签页。'),
    scripting:t('Run the included script on an allowed page.','在已获准访问的页面运行扩展自带脚本。'),
    storage:t('Keep extension data in browser storage.','将扩展数据保存在浏览器存储中。'),
    tabs:t('Read details such as titles and web addresses across open tabs.','可读取已打开标签页的标题、网址等信息。'),
    alarms:t('Schedule local reminders while the browser runs. The due count also updates when you return.','浏览器运行时触发本地提醒。再次启动后会更新到期数量。'),
    clipboardWrite:t('Copy a reviewed result to the clipboard.','把核对过的结果复制到剪贴板。'),
    sidePanel:t('Show controls in a browser side panel.','在浏览器侧栏显示操作面板。'),
    contextMenus:t('Add a command to the context menu.','在右键菜单中提供入口。'),
    offscreen:t('Use a local offscreen document to support the tool.','使用本地离屏文档辅助处理。'),
    tabGroups:t('Read and change browser tab groups.','查看和更改浏览器标签组。')
   }
   const details=el('dl',null,'permissions')
   for(const key of a.permissions){
    const name=el('dt',key);name.dataset.permission=key
    details.append(name,el('dd',explain[key]))
   }
   body.append(details)
   h('Set up in Chrome or Edge','在 Chrome 或 Edge 中设置')
   steps([t('Enter chrome://extensions or edge://extensions in the address bar. Turn on Developer mode.','在地址栏输入 chrome://extensions 或 edge://extensions，开启开发者模式。'),t('Choose Load unpacked and select the folder below. Keep this folder in place.','点“加载已解压的扩展程序”，选择下面的目录。加载后请保留这个目录。'),t('Choose the extension from the toolbar. To disable or remove it later, return to the extensions page.','从浏览器工具栏选择扩展。日后可回到扩展管理页停用或移除。')],a.base+'extension/')
  }
  if(a.adapter){
   h('MCP with Node.js','用 Node.js 接入 MCP')
   p('The HTML tool works on its own. To connect the optional adapter, start with its guide. Nothing is installed or executed by this page.','单页版可独立运行。如需使用适配器，请先阅读对应指南。此页面不会自动安装或执行程序。')
   p('Open the guide for the required Node.js version and any file arguments. Use your own absolute path to main.cjs in your client. Only share data you intend the assistant to receive.','先按说明确认 Node.js 版本和文件参数。客户端应填写本机 main.cjs 的完整路径。只向助手提供你愿意分享的内容。')
   if(a.number===11)p('The example uses sample.json. For your own catalog, include only definitions the client should discover.','以下示例使用 sample.json。使用自己的清单时，请只加入愿意公开给客户端的定义。')
   if(a.number===25)p('The interactive test sends a form only to a compatible client. Use fictional preferences.','交互测试只向支持该能力的客户端发送表单。请使用虚构的偏好。')
   body.append(el('code',a.base+'adapter/main.cjs'),link(t('Adapter guide','适配器说明'),a.base+'adapter/README.md','guide','soft'))
  }
  if(a.operations.length){
   const box=el('details',null,'opguide'),list=el('dl',null,'permissions')
   const count=a.operations.filter(v=>!v.memoryOnly).length
   box.append(el('summary',t(count===1?'What this connection can do':'What this connection can do ('+count+')','这项连接能做什么（'+count+' 项）')))
   for(const op of a.operations){
    const key=el('dt',op.key)
    key.dataset.operation=op.key
    if(op.memoryOnly)key.append(el('small',t('Other setup','其他配置')))
    list.append(key,el('dd',pick(op.explain)))
   }
   if(a.number===11)box.append(el('p',t('These settings load a file in read-only mode. The third operation is for a separate in-memory setup.','这里的设置以只读方式载入文件。第三项操作仅适用于单独配置的内存模式。')))
   box.append(list)
   body.append(box)
  }
  setupCopy(a,body)
   body.append(link(t('Open folder','打开文件夹'),a.base,'folder','soft'),link(t('Read guide','阅读说明'),a.base+(zh?'README.zh-CN.md':'README.md'),'guide','soft'))
 }
 $('helpBox').showModal()
}
$('en').onclick=()=>updateLanguage(false);$('zh').onclick=()=>updateLanguage(true)
$('categories').onchange=e=>{category=e.target.value;render()}
$('kind').onchange=e=>{kind=e.target.value;render()}
$('help').onclick=()=>help()
$('forget').onclick=()=>{recent=[];save('recent','[]');render();if($('reset').getClientRects().length)$('reset').focus();status(t('Recent list cleared. Favorites are unchanged.','已清空最近记录，收藏保持不变。'))}
$('q').oninput=render
$('clear').onclick=()=>{$('q').value='';render();$('q').focus()}
$('reset').onclick=()=>{category='all';kind='all';$('q').value='';$('kind').value='all';render();$('q').focus()}
$('pin').onclick=()=>{
 const n=selected.id,top=$('results').scrollTop
 if(stars.has(n))stars.delete(n);else stars.add(n)
 status(stars.has(n)?t('Added to favorites','已加入收藏'):t('Removed from favorites','已移出收藏'))
 save('stars',JSON.stringify([...stars]));render();$('results').scrollTop=top
 if(!shown.length)$('reset').focus()
}
$('next').onclick=()=>{slide=(slide+1)%3;shot()}
$('prev').onclick=()=>{slide=(slide+2)%3;shot()}
$('zoom').onclick=()=>{
 $('photoTitle').textContent=$('screen').alt;$('large').src=$('screen').src;$('large').alt=$('screen').alt
 $('viewer').showModal()
}
$('close').onclick=()=>$('helpBox').close()
$('dismiss').onclick=()=>$('viewer').close()
document.addEventListener('keydown',e=>{
 if(e.isComposing||$('viewer').open||$('helpBox').open)return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('q').focus();$('q').select();return}
 if(e.target===$('q')&&(e.key==='Enter'||e.key==='ArrowDown')){e.preventDefault();$('results').querySelector('button')?.focus();return}
 if(!e.target.matches('[data-app]')||!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return
 e.preventDefault()
 const buttons=[...$('results').querySelectorAll('button')],i=buttons.indexOf(e.target)
 const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:i+(e.key==='ArrowUp'?-1:1)
 const b=buttons[next]
 if(b){b.click();b.focus()}
})
lang();render()
