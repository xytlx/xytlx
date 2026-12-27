'use strict';
(() => {
const words={
  help:['Quick guide','使用指南'], tray:['Image tray','图片托盘'], clear:['Clear all','清空全部'],
  paste:['Paste your screenshots','粘贴你的截图'], drop:['or drop images here','或将图片拖到这里'],
  choose:['Choose images','选择图片'], add:['Add images','添加图片'],
  limits:['PNG or JPEG  ·  8 MiB each  ·  32 MiB total','PNG 或 JPEG  ·  单张 8 MiB  ·  合计 32 MiB'],
  sample:['Try 3 sample images','试用 3 张示例图片'], samples:['Sample images','示例图片'],
  safe:['Local processing only. Your originals stay intact.','仅在本机处理，保留原图。'],
  naming:['File names','图片命名'], title:['Title','标题'], date:['Date','日期'], start:['Start at','起始序号'],
  folder:['Image folder relative to the note','图片目录（相对于笔记）'],
  existing:['Check against existing names','检查已有文件名'],
  one:['Paste one name per line. Matching names are skipped. No disk scan.','每行粘贴一个已有文件名，自动跳过同名项。不会扫描硬盘。'],
  preview:['Markdown','Markdown 插图'], copy:['Copy links','复制链接'], insert:['Insert into note','插入笔记'],
  save:['Save images + Markdown (.zip)','打包图片和笔记 (.zip)'], md:['Save .md','保存 .md'],
  hint:['Unzip beside your note. Keep {dir}/ next to the note so images load.','请在笔记旁解压，确保 {dir}/ 与笔记放在一起，图片才能显示。'],
  example:['Example link','链接示例'], waiting:['Add an image to create a link.','添加图片即可生成链接。'],
  idle:['Ready for images','等待添加图片'], ready:['{n} links ready','已生成 {n} 条链接'],
  mode:['Offline edition','离线版'], extension:['Browser extension','浏览器扩展'],
  how:['Paste, drop or choose your own PNG or JPEG files. Edit the title or each image description. Check the numbered links, then save a ZIP with links.md and the PNG copies. Extract into an empty folder first to avoid overwriting files.','粘贴、拖入或选择自有 PNG 或 JPEG。可改标题和每张图片的说明。核对编号和链接后，保存包含 links.md 和 PNG 副本的 ZIP。请先解压到空目录，避免覆盖已有文件。'],
  install:['Optional browser extension','安装浏览器扩展（可选）'],
  unpack:['Extract LXCaptionIngot-Extension.zip. Keep the folder.','解压 LXCaptionIngot-Extension.zip，保留解压目录。'],
  manage:['Open chrome://extensions or edge://extensions and turn on Developer mode.','打开 chrome://extensions 或 edge://extensions，启用开发者模式。'],
  load:['Choose Load unpacked and select the folder containing manifest.json.','选择“加载解压缩的扩展”，选中含 manifest.json 的文件夹。'],
  use:['Place the caret in a plain multiline web note, click the extension icon, then add your images. Check the site before inserting. Only the Markdown goes into the note. Other editors can use Copy links.','将光标放在网页的普通多行笔记框中，点击扩展图标，再添加图片。插入前核对网站，仅写入 Markdown。其他编辑器请用“复制链接”。'],
  website:['A site may save edits itself. Relative links need files in the matching folder. A web service may not support local images.','网站可能自行保存编辑内容。相对链接需要对应目录里的图片。部分网站不支持本地图片。'],
  close:['Close guide','关闭指南'], alt:['Image description','图片说明'], remove:['Remove image','移除图片'],
  busy:['Checking images…','正在检查图片…'], packing:['Preparing ZIP…','正在生成 ZIP…'],
  image:['Use a valid, still PNG or JPEG up to 8 MiB, 16 MP and 8192 px per side.','请选择有效的静态 PNG 或 JPEG，单张不超过 8 MiB、1600 万像素、单边 8192 像素。'],
  limit:['Use up to 12 images, 32 MiB total and 64 MiB after PNG conversion.','最多 12 张，合计不超过 32 MiB，转成 PNG 后不超过 64 MiB。'],
  none:['No image found. Paste a screenshot or choose an image file.','未找到图片，请粘贴截图或选择图片文件。'],
  badtitle:['Use a title with letters or numbers, up to 60 characters.','请输入含文字或数字的标题，最多 60 个字符。'],
  baddate:['Choose a valid date from 1000 to 9999.','请选择有效日期，年份为 1000 至 9999。'],
  badstart:['Choose a start number that keeps every image within 1–9999.','请调整起始序号，确保全部编号在 1–9999 之间。'],
  badfolder:['Use a short relative folder like images or notes/pics. Avoid URLs, reserved names and dot segments.','请用 images 或 notes/pics 这样的短相对目录，避开网址、保留名和点路径。'],
  badused:['The existing list is limited to 16,000 characters.','已有文件名清单上限为 16000 个字符。'],
  badcaption:['Use up to 120 characters without control marks.','说明限 120 个字符，请去掉控制符。'],
  skipped:['Skipped {n} existing names','已跳过 {n} 个同名项'],
  discard:['Remove these images from the tray? Unsaved edits will be lost.','从托盘移除这些图片？未保存的编辑将丢失。'],
  replace:['Replace the sample set with your images?','用你的图片替换示例图片？'],
  copied:['Markdown copied','已复制 Markdown'], manual:['Copy the selected Markdown manually.','请手动复制已选中的 Markdown。'],
  saved:['ZIP download requested. Unzip before using the links.','已发起 ZIP 下载，使用链接前请先解压。'],
  mdSaved:['Markdown download requested. Save the images separately.','已发起 Markdown 下载，请另存图片。'],
  error:['Could not finish. Try fewer files or copy the links.','操作未完成，请减少图片数量或复制链接。'],
  restricted:['Protected page. Copy links manually.','此页面受限，请手动复制链接。'],
  noTarget:['To insert, focus a plain multiline note before opening the extension. You can still copy links.','如需插入，请先点击普通多行笔记框，再打开扩展。仍可复制链接。'],
  selection:['Selected text is protected. Place a caret and reopen or copy links.','已保护选中文字。放置光标后重新打开扩展，或复制链接。'],
  connected:['Target · {site} · This site may autosave.','目标网页 · {site} · 网站可能自动保存。'],
  stale:['The page or caret changed. Copy the links or reopen the extension.','页面或光标已改变，请复制链接或重新打开扩展。'],
  full:['Not enough space in this note. Copy links manually.','笔记框剩余容量不足，请手动复制链接。'],
  inserted:['Inserted {n} links at the caret on {site}. Images stay local.','已在 {site} 光标处插入 {n} 条链接。图片仍保留在本机。']
};
const paths={
  help:'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  plus:'M12 4v16M4 12h16', cross:'M6 6l12 12M18 6 6 18',
  stack:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  copy:'M9 9h12v12H9zM5 15H3V3h12v2',
  insert:'M3 12h14m-5-5 5 5-5 5M20 4v16',
  down:'M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5',
  image:'M2 4h20v16H2zM3 17l6-7 5 6 3-4 5 6M16 8h.5',
  note:'M5 2h9l5 5v15H5zM14 2v6h5M9 13h6m-6 4h5',
  settings:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zm6 10h4v6h-4z',
  folder:'M2 5h8l2 3h10v12H2z'
};
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox','0 0 24 24');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[name]);svg.append(path);
  return svg;
}
const $=id=>document.getElementById(id);
function tag(type,css='',text=''){
  const el=document.createElement(type);el.className=css;el.textContent=text;return el;
}
const key='LXCaptionIngot.language';
const isExtension=location.protocol==='chrome-extension:';
let lang='en', target={}, targetState='noTarget', done=0;
try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN';} catch {}
if(isExtension){
  try { target=JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch {}
  targetState=target.error || (target.ticket?'connected':'noTarget');
  $('target').hidden=false;
}
function t(name,params={}){
  return (words[name]||words.error)[lang==='en'?0:1].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
}
let items=[], model=null, busy=false, notice='', invalid='';
const rules=['title','date','start','folder','used'];
const date=new Date();
$('date').value=new Date(date-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
if(/Mac/.test(navigator.platform)) $('keys').textContent='⌘ + V';
const art=[1,0,2].map(landscape);
$('art').append(...art);
function status(code=''){
  notice=code;
  const state=notice || invalid || (items.length?'ready':'idle');
  $('feedback').hidden=!['busy','image','limit','none','error'].includes(state);
  $('feedback').textContent=$('feedback').hidden?'':t(state);
  $('status').textContent=t(state,{n:items.length});
  $('status').classList.toggle('warn',Boolean(invalid)||['error','none','limit','manual','image'].includes(state));
}
function controls(){
  for(const id of ['save','md','copy','insert']) $(id).disabled=busy || !model || !items.length;
  for(const id of [...rules,'clear','sample','choose']) $(id).disabled=busy;
  for(const el of $('cards').querySelectorAll('button,input')) el.disabled=busy;
  $('insert').hidden=targetState!=='connected';
  $('where').textContent=t(targetState,{site:target.origin,n:done});
  $('target').classList.toggle('success',targetState==='inserted');
  document.querySelector('.tray').setAttribute('aria-busy',String(busy));
}
function localize(){
  document.documentElement.lang=lang;
  document.title='LXCaptionIngot · '+t(isExtension?'extension':'mode');
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  $('close').setAttribute('aria-label',t('close'));
  $('manual').setAttribute('aria-label',t('manual'));
  $('mode').textContent=t(isExtension?'extension':'mode')+'  /  0.1.0';
  drawCards();update(notice);
}
function drawCards(){
  const some=items.length>0;
  $('cards').replaceChildren();
  $('count').textContent=items.length+' / 12';
  $('drop').classList.toggle('compact',some);
  $('clear').hidden=!some;
  $('sampleBox').hidden=some;
  $('choose').querySelector('span').textContent=t(some?'add':'choose');
  items.forEach((item,i)=>{
    const card=tag('article','frame');
    const stamp=tag('span','number');
    const photo=tag('img');photo.src=item.url;photo.alt='';
    const info=tag('div','info');
    const name=tag('strong','filename');
    const detail=tag('div','details',(item.sample?t('samples'):item.source)+'   ·   '+item.width+' × '+item.height);
    const input=tag('input');
    input.maxLength=120;input.placeholder=t('alt');input.value=item.caption;
    input.setAttribute('aria-label',t('alt')+' '+(i+1));
    input.addEventListener('input',()=>{item.caption=input.value;update();});
    info.append(name,detail,input);
    const remove=tag('button','remove');
    remove.setAttribute('aria-label',t('remove')+' '+(i+1));remove.title=t('remove');
    remove.append(icon('cross'));
    remove.onclick=()=>{
      if(!item.sample && !confirm(t('discard'))) return;
      URL.revokeObjectURL(item.url);items.splice(i,1);drawCards();update();
      ($('cards').querySelectorAll('input')[Math.min(i,items.length-1)]||$('choose')).focus();
    };
    card.append(stamp,photo,info,remove);
    $('cards').append(card);
  });
}
function update(code=''){
  const opts=Object.fromEntries(rules.map(id=>[id,$(id).value]));
  const empty=!items.length;
  $('links').replaceChildren();$('skip').hidden=true;$('manual').hidden=true;
  for(const id of rules) $(id).removeAttribute('aria-invalid');
  invalid='';model=null;
  try {
    model=Ingot.plan(opts,empty?['']:items.map(i=>i.caption));
  } catch(e) {
    invalid='bad'+e.message;
    if(rules.includes(e.message)) $(e.message).setAttribute('aria-invalid','true');
  }
  [...$('cards').children].forEach((card,i)=>{
    const row=model?.rows[i];
    card.querySelector('.filename').textContent=row?.name||'—';
    card.querySelector('.number').textContent=row?.number||'—';
    card.querySelector('img').alt=row?.alt||t('alt');
  });
  $('hint').textContent=model?t('hint',{dir:opts.folder}):t(invalid);
  $('hint').classList.toggle('alert',!model);
  if(model){
    if(model.skipped.length){
      $('skip').hidden=false;
      const detail=tag('details');
      detail.append(tag('summary','',t('skipped',{n:model.skipped.length})),tag('code','',model.skipped.join('\n')));
      $('skip').replaceChildren(detail);
    }
    if(empty) $('links').append(tag('div','example',t('example')));
    for(const row of model.rows){
      const line=tag('div','link');
      line.append(tag('span','number',row.number),tag('code','',row.link));$('links').append(line);
    }
    if(empty) $('links').append(tag('p','empty',t('waiting')));
  }
  status(code);controls();
}
for(const id of rules) $(id).addEventListener('input',()=>update());
for(const [id,value] of [['en','en'],['zh','zh-CN']]) $(id).onclick=()=>{
  lang=value;
  try{localStorage.setItem(key,value);}catch{}
  localize();
};
window.addEventListener('storage',e=>{
  if(e.key===key){lang=e.newValue==='zh-CN'?'zh-CN':'en';localize();}
});
document.querySelectorAll('[data-icon]').forEach(el=>el.prepend(icon(el.dataset.icon)));
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('clear').onclick=()=>{
  if(!confirm(t('discard'))) return;
  items.forEach(i=>URL.revokeObjectURL(i.url));items=[];drawCards();update();$('choose').focus();
};
function blobFrom(canvas){
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('image')),'image/png'));
}
async function convert(file,sample){
  if(sample) return {blob:await blobFrom(file),width:file.width,height:file.height,bytes:0,sample:true,caption:''};
  const bytes=new Uint8Array(await file.arrayBuffer());
  const size=Ingot.inspect(bytes,file.name,file.type);
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement('canvas');
  try{
    if(bitmap.width*bitmap.height!==size.width*size.height) throw new Error('image');
    canvas.width=bitmap.width;canvas.height=bitmap.height;
    canvas.getContext('2d').drawImage(bitmap,0,0);
    return {blob:await blobFrom(canvas),width:canvas.width,height:canvas.height,
      bytes:file.size,source:file.name.slice(0,200),sample:false,caption:''};
  }finally{bitmap.close();canvas.width=canvas.height=1;}
}
async function accept(inputs,sample=false){
  if(busy) return;
  if(!inputs.length) return status('none');
  const replace=items.some(i=>i.sample) && !sample;
  const keep=replace?[]:items;
  const {limits}=Ingot;
  if(keep.length+inputs.length>limits.count) return status('limit');
  if(!sample && inputs.some(f=>!f.size||f.size>limits.file)) return status('image');
  if(!sample && [...keep.map(i=>i.bytes),...inputs.map(i=>i.size)].reduce((n,v)=>n+v,0)>limits.total) return status('limit');
  busy=true;status('busy');controls();
  const added=[];
  let message='';
  try{
    let total=keep.reduce((n,i)=>n+i.blob.size,0);
    for(const file of inputs){
      const frame=await convert(file,sample);
      total+=frame.blob.size;
      if(total>limits.encoded) throw new Error('limit');
      added.push(frame);
    }
    if(replace && !confirm(t('replace'))) return;
    for(const item of added) item.url=URL.createObjectURL(item.blob);
    if(replace) items.forEach(i=>URL.revokeObjectURL(i.url));
    items=[...keep,...added];drawCards();
  }catch(e){message=e.message==='limit'?'limit':'image';}
  finally{busy=false;update(message);}
}
$('choose').onclick=()=>$('files').click();
$('files').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';accept(files);};
$('sample').onclick=()=>accept(art,true);
document.addEventListener('paste',e=>{
  if($('guide').open || !e.clipboardData) return;
  const files=Array.from(e.clipboardData.files);
  if(!files.length && e.target.matches?.('input,textarea')) return;
  e.preventDefault();accept(files);
});
document.addEventListener('dragover',e=>{e.preventDefault();$('drop').classList.add('over');});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget) $('drop').classList.remove('over');});
document.addEventListener('drop',e=>{
  e.preventDefault();$('drop').classList.remove('over');
  if(!$('guide').open) accept(Array.from(e.dataTransfer.files));
});
function download(data,name){
  const a=tag('a');a.href=URL.createObjectURL(data);a.download=name;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
const utf8=text=>new TextEncoder().encode(text+'\n');
$('md').onclick=()=>{download(new Blob([utf8(model.markdown)],{type:'text/markdown'}),'links.md');status('mdSaved');};
$('save').onclick=async()=>{
  busy=true;status('packing');controls();
  const batch=model;
  try{
    const entries=[['links.md',utf8(batch.markdown)]];
    for(const [i,item] of items.entries()) entries.push([batch.rows[i].path,new Uint8Array(await item.blob.arrayBuffer())]);
    download(new Blob([Ingot.zip(entries)],{type:'application/zip'}),batch.stem+'-'+$('date').value+'.zip');
    status('saved');
  }catch{status('error');}finally{busy=false;controls();}
};
$('copy').onclick=async()=>{
  const text=model.markdown;
  try{await navigator.clipboard.writeText(text);status('copied');}
  catch{$('manual').hidden=false;$('manual').value=text;$('manual').focus();$('manual').select();status('manual');}
};
$('insert').onclick=async()=>{
  if(!isExtension || targetState!=='connected' || !model || !items.length || busy) return;
  busy=true;controls();
  try{
    const tab=await chrome.tabs.get(target.tabId);
    if(!tab.active || tab.windowId!==target.windowId) throw new Error();
    const [answer]=await chrome.scripting.executeScript({
      target:{tabId:target.tabId,documentIds:[target.doc]},
      func:(ticket,md)=>globalThis.ingotCaret?.(ticket,md)||'stale',
      args:[target.ticket,model.markdown]
    });
    targetState=answer.result || 'stale';done=items.length;
  }catch{targetState='stale';}
  finally{busy=false;controls();$('where').focus();}
};
$('where').tabIndex=-1;
$('where').setAttribute('role','status');
localize();
})();
