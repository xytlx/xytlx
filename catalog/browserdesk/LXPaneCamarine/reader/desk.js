'use strict';
const messages={
  offline:['Offline reader','离线对读'],sample:['Load sample','载入示例'],guide:['Browser extension','浏览器扩展'],
  demo:['Sample','示例'],edit:['Add text','放入文本'],modify:['Edit text','编辑文本'],save:['Save as a text file','保存为文本文件'],
  sync:['Sync scroll','同步滚动'],swap:['Swap sides','左右互换'],reset:['Reset layout','复原布局'],
  smaller:['Decrease text size','缩小文字'],larger:['Increase text size','放大文字'],
  divider:['Left page width. Drag or use arrow keys.','左页宽度。可拖动或使用方向键。'],
  advice:['Paste text or open a UTF-8 .txt or .md file up to 1 MiB. Text stays in this tab. Save a copy before closing.','粘贴文本，或打开不超过 1 MiB 的 UTF-8 编码 .txt 或 .md 文件。内容仅保留在此标签页，关闭前请保存。'],
  draft:['Text to read','要阅读的文本'],file:['Open file','打开文件'],apply:['Use text','放入此页'],cancel:['Cancel','取消'],
  empty:['Add some text first.','请先输入文本。'],big:['Choose a file up to 1 MiB or paste up to 500,000 characters.','请选择不超过 1 MiB 的文件，或粘贴不超过 50 万个字符。'],
  invalid:['Choose a UTF-8 text file (.txt or .md).','请选择 UTF-8 编码的文本文件（.txt 或 .md）。'],
  reading:['Reading file…','正在读取文件…'],discard:['Discard your unsaved edits?','放弃尚未保存的修改？'],
  replace:['Replace your text with the sample pair? Save a copy first if you need it.','确定用两篇示例替换当前文本？如需保留，请先保存。'],
  replaceDraft:['Replace the draft with this file?','用文件内容替换当前草稿？'],
  label:['Pasted text','粘贴的文本'],count:['{n} characters','{n} 个字符'],
  intro:['Use the extension for live sites. This offline reader only compares text.','阅读真实网页请使用扩展。离线对读页只处理文本。'],
  unpack:['Extract the extension ZIP and keep the folder.','解压扩展压缩包，并保留解压后的文件夹。'],
  extensions:['Open the extensions page in Chrome or Edge.','在 Chrome 或 Edge 中打开扩展管理页。'],
  developer:['Turn on Developer mode and choose Load unpacked.','打开开发者模式，选择“加载已解压的扩展程序”。'],
  manifest:['Select the folder containing manifest.json.','选择包含 manifest.json 的文件夹。'],
  activate:['Open a regular web page and click LXPaneCamarine.','在普通网页上点击 LXPaneCamarine 图标。'],
  pair:['Paste an HTTP(S) link, check its domain and choose a split. Open both windows.','粘贴 HTTP(S) 链接，核对域名，选择比例后并排打开。'],
  session:['These are independent windows. Use the extension again before restarting the browser to restore the first window. The second stays open.','两窗相互独立。请在重启浏览器前再次打开扩展，复原第一个窗口。第二个窗口会保留。'],
  done:['Got it','知道了'],loaded:['Text ready','文本已载入'],layout:['Layout reset','布局已复原'],swapped:['Pages swapped','左右页已互换']
};
const $=id=>document.getElementById(id);
const key='LXPaneCamarine.language';
let lang='en', documents=[{sample:0},{sample:1}], font=19, width=50, linked=true, last=0;
let editing, original, pendingName, ticket=0;
try{lang=Pane.language(localStorage.getItem(key));}catch{}
const t=k=>messages[k][lang==='en'?0:1];
const reader=i=>$('read'+i);
const side=i=>i?'B':'A';
const content=d=>stories[d.sample][lang==='en'?0:1];
const title=d=>d.sample!=null?content(d)[0]:d.name||t('label');
const textOf=d=>d.sample!=null?content(d).slice(1).join('\n\n'):d.text;
const pc=i=>{const e=reader(i);return Pane.progress(e.scrollTop,e.scrollHeight,e.clientHeight);};
const skip=[null,null];
function stats(i){
  const n=Math.round(pc(i)*100)+'%';
  $('percent'+i).textContent=n;
  $('progress'+i).style.width=n;
}
function position(i,fraction){
  const e=reader(i);
  e.scrollTop=fraction*Math.max(0,e.scrollHeight-e.clientHeight);
  skip[i]=e.scrollTop;
  stats(i);
}
function preserve(action){
  const progress=[pc(0),pc(1)];
  action();
  progress.forEach((v,i)=>position(i,v));
}
function paint(i){
  const d=documents[i],sample=d.sample!=null,e=reader(i);
  $('title'+i).textContent=title(d);
  $('title'+i).title=title(d);
  $('sample'+i).hidden=!sample;
  $('edit'+i).querySelector('span').textContent=t(sample?'edit':'modify');
  for(const id of ['edit','save']){
    const label=(id==='save'?t('save'):t(sample?'edit':'modify'))+' · '+side(i);
    $(id+i).setAttribute('aria-label',label);
    $(id+i).title=label;
  }
  e.replaceChildren();
  if(sample){
    // Only internally generated scenery is parsed as markup.
    e.insertAdjacentHTML('beforeend',seascape(d.sample===1));
    const article=document.createElement('div');
    article.className='prose';
    content(d).slice(1).forEach((line,index)=>{
      const tag=document.createElement(index===0?'h3':index%3===2?'h4':'p');
      tag.textContent=line;
      article.append(tag);
    });
    e.append(article);
  }else{
    const body=document.createElement('div');
    body.className='plain';
    body.dir='auto';
    body.textContent=d.text;
    e.append(body);
  }
  $('count'+i).textContent=t('count').replace('{n}',Array.from(textOf(d)).length.toLocaleString(lang));
  stats(i);
}
function locale(value,persist){
  preserve(()=>{
    lang=Pane.language(value);
    document.documentElement.lang=lang;
    document.title='LXPaneCamarine · '+t('offline');
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    document.querySelectorAll('[data-t]').forEach(b=>b.textContent=t(b.dataset.t));
    document.querySelectorAll('[data-label]').forEach(b=>{
      b.title=t(b.dataset.label);
      b.setAttribute('aria-label',b.title);
    });
    paint(0);paint(1);
  });
  if(persist)try{localStorage.setItem(key,lang);}catch{}
}
function setWidth(n){
  width=Math.max(32,Math.min(68,Math.round(n)));
  document.documentElement.style.setProperty('--ratio',width+'%');
  $('divider').setAttribute('aria-valuenow',width);
  $('divider').setAttribute('aria-valuetext',width+'% / '+(100-width)+'%');
}
function setFont(n){
  font=Math.max(15,Math.min(n,29));
  document.documentElement.style.setProperty('--type',font+'px');
  $('size').textContent=font+' px';
  $('smaller').disabled=font===15;
  $('larger').disabled=font===29;
}
const divider=$('divider');
divider.onpointerdown=e=>{if(e.button===0)divider.setPointerCapture(e.pointerId);};
divider.onpointermove=e=>{
  if(!divider.hasPointerCapture(e.pointerId))return;
  const box=divider.parentElement.getBoundingClientRect();
  preserve(()=>setWidth(100*(e.clientX-box.x)/box.width));
};
divider.onkeydown=e=>{
  const n={ArrowLeft:width-2,ArrowRight:width+2,Home:32,End:68,Enter:50}[e.key];
  if(n!==undefined){e.preventDefault();preserve(()=>setWidth(n));}
};
divider.ondblclick=()=>preserve(()=>setWidth(50));
$('en').onclick=()=>locale('en',true);
$('zh').onclick=()=>locale('zh-CN',true);
window.addEventListener('storage',e=>{if(e.key===key)locale(e.newValue,false);});
$('smaller').onclick=()=>preserve(()=>setFont(font-2));
$('larger').onclick=()=>preserve(()=>setFont(font+2));
$('reset').onclick=()=>{
  preserve(()=>{setWidth(50);setFont(19);});
  $('notice').textContent=t('layout');
};
$('sync').onclick=()=>{
  linked=!linked;
  $('sync').setAttribute('aria-pressed',linked);
  if(linked)position(1-last,pc(last));
};
$('swap').onclick=()=>{
  const positions=[pc(1),pc(0)];
  documents.reverse();last=1-last;
  paint(0);paint(1);
  positions.forEach((v,i)=>position(i,v));
  $('notice').textContent=t('swapped');
};
$('sample').onclick=()=>{
  if(documents.some(d=>d.sample==null) && !confirm(t('replace')))return;
  documents=[{sample:0},{sample:1}];
  for(const i of [0,1]){paint(i);position(i,0);}
};
$('guide').onclick=()=>$('install').showModal();
$('done').onclick=()=>$('install').close();
const draft=$('draft'),editor=$('editor');
function finished(){
  ticket++;
  editor.close();
  draft.value='';
  $('file').value='';
}
function cancel(){
  if(draft.value===original || confirm(t('discard')))finished();
}
editor.oncancel=e=>{e.preventDefault();cancel();};
$('cancel').onclick=cancel;
$('apply').onclick=()=>{
  if(!draft.value.trim()){$('issue').textContent=t('empty');return;}
  if(draft.value.length>500000){$('issue').textContent=t('big');return;}
  documents[editing]={text:draft.value,name:pendingName};
  finished();
  paint(editing);position(editing,0);
  last=editing;
  if(linked)position(1-editing,0);
  $('notice').textContent=t('loaded');
};
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  $('file').value='';
  if(!file)return;
  if(file.size>1048576){$('issue').textContent=t('big');return;}
  if(!/\.(md|txt)$/i.test(file.name)){$('issue').textContent=t('invalid');return;}
  if(draft.value.trim() && !confirm(t('replaceDraft')))return;
  const current=++ticket;
  $('issue').textContent=t('reading');
  $('load').disabled=$('apply').disabled=draft.disabled=true;
  try{
    const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(current!==ticket)return;
    if(value.includes('\0'))throw Error();
    if(value.length>500000){$('issue').textContent=t('big');return;}
    draft.value=value;
    pendingName=file.name;
    $('issue').textContent=t('loaded');
  }catch{if(current===ticket)$('issue').textContent=t('invalid');}
  finally{if(current===ticket)$('load').disabled=$('apply').disabled=draft.disabled=false;}
};
draft.oninput=()=>{$('issue').textContent='';};
for(const i of [0,1]){
  const e=reader(i);
  e.onscroll=()=>{
    stats(i);
    if(skip[i]===e.scrollTop){skip[i]=null;return;}
    skip[i]=null;
    last=i;
    if(linked)position(1-i,pc(i));
  };
  $('edit'+i).onclick=()=>{
    editing=i;
    const d=documents[i];
    pendingName=d.name;
    original=draft.value=d.text||'';
    $('editTitle').textContent=side(i)+' · '+t(d.sample!=null?'edit':'modify');
    $('issue').textContent='';
    $('load').disabled=$('apply').disabled=draft.disabled=false;
    editor.showModal();draft.focus();
  };
  $('save'+i).onclick=()=>{
    const url=URL.createObjectURL(new Blob([textOf(documents[i])],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;a.download='LXPaneCamarine-'+side(i)+'.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
}
window.onbeforeunload=e=>{
  if(documents.some(d=>d.sample==null) || (editor.open && draft.value!==original)){
    e.preventDefault();e.returnValue=true;
  }
};
window.addEventListener('resize',()=>{
  stats(0);stats(1);
  if(linked)position(1-last,pc(last));
});
setFont(font);setWidth(width);locale(lang,false);
