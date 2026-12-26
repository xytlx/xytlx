'use strict';
const $ = id => document.getElementById(id);
const {rows,groups} = JSON.parse($('records').textContent);
const query=$('search'), grid=$('items'), nav=$('groups'), dlg=$('details');
const key='xytlx.tools.library.1';
let cached;
try { cached=JSON.parse(localStorage.getItem(key)) } catch {}
let zh=cached?.lang==='zh-CN', category='all', platform='all';
const stars=new Set(Array.isArray(cached?.stars) ? cached.stars.filter(id=>rows.some(t=>t.id===id)) : []);
const lang=()=>zh?'zh-CN':'en';
const l=(en,ch)=>zh?ch:en;
function remember(){
 try { localStorage.setItem(key,JSON.stringify({lang:lang(),stars:[...stars]})) }
 catch { $('privacy').textContent=l('Storage is off. Preferences last until you close this tab.','本地存储不可用。偏好仅在当前页面有效。') }
}
function node(tag,p,cls='',text=''){
 const n=document.createElement(tag);n.className=cls;n.textContent=text;p.append(n);return n
}
function link(p,label,href,cls=''){
 const a=node('a',p,cls,label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a
}
const paths={
 all:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 favorites:'m12 2 3.1 6.5 7.1.9-5.2 5 .9 7.2L12 18.2l-6.2 3.4 1.2-7.2-5.2-5 7.1-.9z',
 text:'M4 6V4h16v2M12 4v16M8 20h8',tables:'M3 4h18v16H3z M3 9h18 M3 14.5h18 M9 9v11',
 files:'M2 6Q2 4 4 4h5l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2z M2 10h20',
 photos:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2z M3 16l5-5 5 5 3-3 5 5 M14 8a1 1 0 1 1 .01 0',
 work:'M4 5h16v16H4z M8 3h8v5H8z M8 14l3 3 5-6',dev:'M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
 books:'M12 6c-3-2-6-2-10-2v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v15M6 9l3 .7M6 13l3 .7',
 media:'M2 10v4M6 5v14M10 8v8M14 3v18M18 7v10M22 10v4',
 web:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
 daily:'M2 11L12 3l10 8M5 9v11h5v-6h4v6h5V9',
 desktop:'M3 4h18v13H3zM8 21h8M12 17v4M9 4v13M9 10h12',
 github:'M6 8v8 M18 8v2q0 4-6 4H6 M3 5a3 3 0 1 1 6 0 3 3 0 1 1-6 0 M15 5a3 3 0 1 1 6 0 3 3 0 1 1-6 0 M3 19a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
 close:'M5 5l14 14M19 5 5 19',go:'M6 18 18 6M7 6h11v11'
};
function icon(key,size=18){
 const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [k,v]of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))s.setAttribute(k,v);
 path.setAttribute('d',paths[key]||paths.all);s.append(path);return s
}
function press(b,v){b.setAttribute('aria-pressed',String(v))}
function label(b,v){b.setAttribute('aria-label',v);b.title=v}
function group(k){return k==='all'?l('All tools','全部工具'):k==='favorites'?l('Favorites','我的收藏'):l(...groups[k])}
function folder(t){return './'+t.group+'/'+t.id+'/'}
function target(t){return folder(t)+(t.win?'':t.target)}
function guide(t,start=false){
 dlg.replaceChildren();
 const line=node('div',dlg,'line');
 node('h2',line,'',t.id).id='product';
 const close=node('button',line,'close');close.autofocus=true;close.append(icon('close',22));label(close,l('Close','关闭'));close.onclick=()=>dlg.close();
 const panel=node('div',dlg,'layout'),left=node('div',panel);
 const shot=link(left,'',folder(t)+'Preview.png','shot');
 const pic=node('img',shot,'preview');pic.src=shot.href;pic.alt=t.id+l(' screenshot. Open full size.',' 截图，点击查看大图。');
 node('p',left,'caption',group(t.group)+' · v'+t.version+' · '+l('Select the image to enlarge.','点击截图放大。'));
 const right=node('div',panel,'textarea');
 node('h3',right,'',l(t.en,t.name));
 if(zh)node('p',right,'',t.zh);
 const place=new URL(folder(t),location.href);
 const localFolder=start&&t.win&&place.protocol==='file:'&&!place.hostname&&/^\/[a-z]:\//i.test(place.pathname);
 if(localFolder){
  node('p',right,'',l('1. Click this folder path, then press Ctrl+C.','1. 点击下面的文件夹路径，按 Ctrl+C 复制。'));
  const field=node('input',right,'filepath');field.readOnly=true;
  field.value=decodeURIComponent(place.pathname.slice(1,-1)).replaceAll('/','\\');
  label(field,l('Folder path on this device','本机文件夹路径'));field.onfocus=field.onclick=()=>field.select();
  node('p',right,'',l('2. Open File Explorer with Windows+E. Press Ctrl+L, paste with Ctrl+V and press Enter.','2. 按 Windows+E 打开文件资源管理器，再按 Ctrl+L 选中地址栏，按 Ctrl+V 粘贴后回车。'));
  node('p',right,'',l('3. Double-click '+t.target+'. This unsigned app requires 64-bit Windows. Check that you trust the download first.','3. 双击 '+t.target+'。适用于 64 位 Windows，程序未签名，请先确认来源可信。'));
 }else{
  node('p',right,'',l(t.tip,t.first+' '+t.note));
  if(t.win)node('p',right,'',l('In File Explorer, open the extracted folder below and double-click the EXE. This unsigned app requires 64-bit Windows. The button shows the folder contents in your browser.','请在文件资源管理器里进入已解压的下列文件夹，双击 EXE。适用于 64 位 Windows，程序未签名。下方按钮会在浏览器中列出文件。'));
 }
 if(t.extension)node('p',right,'',l('The HTML file works on its own. For the optional browser extension, unzip the Extension ZIP and follow the included guide.','HTML 可独立使用。如需浏览器扩展，解压同目录的 Extension 压缩包，按说明手动加载。'));
 if(!localFolder)node('p',right,'path',folder(t).slice(2)+t.target);
 link(right,t.win?l('View files in browser','在浏览器中查看文件'):l('Open tool','打开工具'),target(t),'launch').append(icon('go',15));
 link(right,l('Read instructions','阅读使用说明'),folder(t)+(zh?'Guide.zh-CN.txt':'Guide.txt'),'extra').append(icon('go',15));
 dlg.showModal();dlg.scrollTop=0
}
function drawNav(){
 nav.replaceChildren();label(nav,l('Tool categories','按用途分类'));
 for(const k of ['all','favorites',...Object.keys(groups)]){
  if(k===Object.keys(groups)[0])node('h2',nav,'',l('By task','按用途'));
  const b=node('button',nav);b.dataset.group=k;b.append(icon(k));node('span',b,'',group(k));
  node('span',b,'badge');b.onclick=()=>{category=k;draw();window.scrollTo(0,0)}
 }
}
function pin(b,t){
 press(b,stars.has(t.id));
 label(b, l('Favorite ','收藏 ')+t.id)
}
function card(t){
 const tile=node('article',grid);tile.id=t.id;
 const head=node('div',tile,'name');
 const pic=node('img',head);pic.alt='';pic.src=folder(t)+'icon.svg';
 const name=node('div',head);node('h3',name,'',t.id);node('small',name,'',l(group(t.group),t.name)+' · '+(t.win?'Windows x64':t.extension?l('HTML + add-on','HTML 与扩展'):l('Browser','浏览器')));
 const star=node('button',head,'pin');star.append(icon('favorites',19));pin(star,t);
 star.onclick=()=>{
  if(stars.has(t.id))stars.delete(t.id);else stars.add(t.id);
  remember();
  if(category==='favorites'){draw();(grid.querySelector('.pin')||$('reset')).focus()}
  else {pin(star,t);counts()}
 };
 node('p',tile,'',l(t.en,t.zh));
 const line=node('div',tile,'actions'),d=node('button',line,'detail',l('Preview & guide','截图与说明'));
 d.onclick=()=>guide(t);d.setAttribute('aria-haspopup','dialog');d.setAttribute('aria-label',d.textContent+' · '+t.id);
 if(t.win){
  const b=node('button',line,'open win',l('How to start','启动方法'));b.onclick=()=>guide(t,true);b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label',b.textContent+' · '+t.id)
 }else{
  const a=link(line,l('Open','打开'),target(t),'open');a.setAttribute('aria-label',a.textContent+' · '+t.id);a.append(icon('go',15))
 }
}
const belongs=(k,t)=>k==='all'||(k==='favorites'?stars.has(t.id):k===t.group);
const osFits=t=>platform==='all'||(t.win?platform==='windows':platform==='browser');
function matches(t){
 const words=query.value.trim().toLowerCase().split(/\s+/);
 const data=[t.id,t.name,t.en,t.zh,t.first,t.tip,...groups[t.group],t.win?'windows x64':'browser 浏览器 html'].join(' ').toLowerCase();
 return osFits(t)&&words.every(w=>data.includes(w))
}
function counts(){
 const visible=rows.filter(matches);
 for(const b of nav.querySelectorAll('button')){
  const k=b.dataset.group;press(b,category===k);b.querySelector('.badge').textContent=visible.filter(t=>belongs(k,t)).length
 }
 return visible.filter(t=>belongs(category,t))
}
function draw(){
 const list=counts();
 for(const b of document.querySelectorAll('[data-os]'))press(b,platform===b.dataset.os);
 $('section').textContent=group(category);
 $('count').textContent=l(list.length+' of '+rows.length,list.length+' / '+rows.length+' 款');
 grid.replaceChildren();list.forEach(card);
 $('empty').hidden=list.length!==0;
 $('none').textContent=category==='favorites'&&!stars.size?l('Select a star on a tool to save it here.','点击工具旁边的星标即可收藏。'):l('No matching tools. Try a shorter search or clear the filters.','没有匹配的工具。请缩短关键词或清除筛选。')
}
function translate(){
 document.documentElement.lang=lang();document.title=$('brand').textContent=l('Tools by xytlx','xytlx 工具箱');
 press($('zh'),zh);press($('en'),!zh);
 query.placeholder=l('Find a tool or task, like CSV or photos','搜索工具或用途，例如 CSV、照片');query.setAttribute('aria-label',query.placeholder);
 $('privacy').textContent=l('Language and favorites are stored in this browser.','语言和收藏偏好保存在本地浏览器。');
 $('cap').textContent=l('Offline collection','离线合辑');
 $('title').textContent=l(rows.length+' tools for everyday tasks',rows.length+' 款日常实用工具');
 $('sub').textContent=l('Extract the whole ZIP first. Open a browser tool here or check the start guide for a Windows app.','请先完整解压。浏览器工具可以直接打开，Windows 程序请查看启动方法。');
 $('reset').textContent=l('Show all tools','查看全部工具');
 document.querySelector('[data-os="all"]').textContent=l('All','全部');
 document.querySelector('[data-os="browser"]').textContent=l('Browser','浏览器');
 drawNav();draw()
}
$('en').onclick=()=>{zh=false;translate();remember()};
$('zh').onclick=()=>{zh=true;translate();remember()};
$('reset').onclick=()=>{query.value='';platform=category='all';draw();query.focus();window.scrollTo(0,0)};
query.oninput=()=>{draw();window.scrollTo(0,0)};
for(const b of document.querySelectorAll('[data-os]'))b.onclick=()=>{platform=b.dataset.os;draw()};
document.addEventListener('keydown',event=>{
 if(event.key==='/'&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!dlg.open&&event.target!==query){event.preventDefault();query.focus();query.select()}
});
translate();
