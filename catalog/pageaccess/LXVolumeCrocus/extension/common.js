'use strict';
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
const popup=document.body.classList.contains('popup');
const paths={
 play:'M7 4L20 12 7 20Z',pause:'M8 5v14M16 5v14',search:'M16 16l5 5M18 10A8 8 0 1 1 2 10a8 8 0 0 1 16 0',
 add:'M12 4v16M4 12h16',close:'M5 5l14 14M19 5L5 19',help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1M12 17h.01',
 reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6',folder:'M3 6v13h18V8H11L9 5H3z',
 upload:'M12 16V3M7 8l5-5 5 5M3 15v5h18v-5',download:'M12 3v13M7 11l5 5 5-5M3 15v5h18v-5',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
 volume:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
 wave:'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
 globe:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
 sliders:'M4 7h7m5 0h4M4 17h3m5 0h8M11 4h5v6h-5zm-4 10h5v6H7z',save:'M5 3h14v18l-7-5-7 5z',
 list:'M3 6h2m4 0h12M3 12h2m4 0h12M3 18h2m4 0h12',video:'M3 5h13v14H3zM16 10l5-3v10l-5-3',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3'
};
function icon(key){
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');
 const path=document.createElementNS(s.namespaceURI,'path');path.setAttribute('d',paths[key]);s.append(path);
 return s;
}
function make(tag,cls,text){
 const el=document.createElement(tag);el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
}
const key='crocus.rules', langKey='crocus.lang';
let messageTimer;
let broken=false, damaged=false, rules=[], lastRaw, lang, notice='',kind='', onLanguage=()=>{}, onRules=()=>{};
function read(k){
 try{return localStorage.getItem(k)}catch{broken=true;return null}
}
function store(k,v){
 try{localStorage.setItem(k,v)}catch{broken=true}
 storageInfo();
}
function storageInfo(){
 $('storage').textContent=broken?t('session'):damaged?t('damaged'):'';
}
lang=Core.locale(read(langKey));
const t=k=>words[lang][k], pct=v=>Number((100*v).toFixed(3))+'%';
function readRules(){
 lastRaw=read(key);
 try{rules=lastRaw===null?[]:Core.parse(lastRaw);damaged=false}
 catch{damaged=true;rules=[]}
}
readRules();
function label(el,name){el.title=name;el.setAttribute('aria-label',name)}
function status(k='',type='ok'){
 clearTimeout(messageTimer);notice=k;kind=type;
 if(!popup && k && type==='ok')messageTimer=setTimeout(()=>status(),4300);
 $('status').textContent=(type==='error'?'!  ':'')+(k?t(k):'');
 $('status').dataset.kind=type;
}
function language(value,persist=false){
 lang=Core.locale(value);document.documentElement.lang=lang;
 if(persist)store(langKey,lang);
 for(const el of all('[data-t]'))el.textContent=t(el.dataset.t);
 for(const el of all('[data-label]'))label(el,t(el.dataset.label));
 for(const id of ['en','zh'])$(id).setAttribute('aria-pressed',String((id==='en')===(lang==='en')));
 storageInfo();status(notice,kind);renderRules();onLanguage();
}
function paint(el){
 el.style.setProperty('--fill',el.value+'%');el.setAttribute('aria-valuetext',el.value+'%');
 if(el.id&&$(el.id+'Value'))$(el.id+'Value').textContent=el.value+'%';
}
function level(value){$('level').value=value;paint($('level'))}
function confirmAction(title,description,lines=[]){
 if(!popup)status();
 const d=$('confirm');
 $('question').textContent=title;$('explain').textContent=description;
 $('changes').replaceChildren(...lines.map(s=>make('li','',s)));
 d.returnValue='';d.showModal();$('cancel').focus();
 return new Promise(done=>d.addEventListener('close',()=>done(d.returnValue==='yes'),{once:true}));
}
async function approve(changes,describe){
 const raises=changes.filter(c=>c.raise);
 if(!raises.length)return true;
 return confirmAction(t('raise'),t('care'),raises.map(c=>describe(c)+'   '+pct(c.from)+' → '+pct(c.target)));
}
async function commit(next,message='updated'){
 const snapshot=lastRaw;
 if(damaged&&!await confirmAction(t('replace'),t('privacy')))return;
 const stored=broken?null:read(key);
 if(!broken && snapshot!==stored){readRules();renderRules();return status('conflict','error')}
 let json;
 try{json=Core.pack(next)}catch{return status('limit','error')}
 rules=next;damaged=false;lastRaw=json;store(key,json);renderRules();onRules();status(broken?'session':message);
}
function edit(r){
 if(!popup)$('site').value=r.site;
 level(r.volume);$('level').focus();status('fill');
}
function renderRules(){
 const list=$('list');list.replaceChildren();
 $('count').textContent=rules.length;
 $('clear').disabled=!rules.length;$('export').disabled=!rules.length;
 if(popup&&!rules.length&&$('json').value===exported){$('json').value='';exported=''}
 if(!rules.length && popup)list.append(make('p','hint',t('blank')));
 const examples=!popup&&!rules.length;
 if(!popup){
  $('exampleLabel').hidden=!examples;
  $('example').disabled=demos.every(d=>rules.some(r=>r.site===d.site));
 }
 for(const r of examples?demos:rules){
  const row=make('div',examples?'ruleLine example':'ruleLine rule'), use=make('button','ruleUse');
  const mark=make('span','badge',new URL(r.site).hostname[0].toUpperCase());
  const title=make('span','ruleName',r.site);
  const bar=make('span','meter'),fill=make('i','');
  fill.style.width=r.volume+'%';bar.append(fill);
  use.append(mark,title,bar,make('b','digits',r.volume+'%'));
  if(popup&&r.site!==$('site').value){use.disabled=true;use.style.opacity='1'}
  label(use,t('choose')+' · '+r.site+' '+r.volume+'%');
  use.onclick=()=>edit(r);row.append(use);
  if(!examples){
   const del=make('button','quiet');label(del,t('delete')+' '+r.site);del.append(icon('close'));
   del.onclick=async()=>{if(await confirmAction(t('forget'),r.site))await commit(rules.filter(item=>item.site!==r.site))};
   row.append(del);
  }
  list.append(row);
 }
}
const demos=['radio','cinema','lessons'].map((name,i)=>({site:'https://'+name+'.example',volume:[28,46,65][i]}));
$('save').onclick=async()=>{
 let site;
 try{site=Core.site($('site').value)}catch{$('site').focus();return status('invalid','error')}
 const volume=+$('level').value, prior=rules.find(r=>r.site===site);
 if(prior&&prior.volume!==volume&&!await confirmAction(t('over'),site+' · '+prior.volume+'% → '+volume+'%'))return;
 $('site').value=site;
 await commit([{site,volume},...rules.filter(r=>r.site!==site)],'saved');
};
$('clear').onclick=async()=>{if(await confirmAction(t('wipe'),t('privacy')))await commit([])};
async function review(raw){
 let added,next;
 try{added=Core.parse(raw);if(!added.length)throw Error()}catch{return status('bad','error')}
 try{next=Core.merge(rules,added)}catch{return status('limit','error')}
 if(await confirmAction(t('review').replace('{n}',added.length),t('privacy'),added.map(r=>r.site+'   '+r.volume+'%')))await commit(next);
}
let exported='';
$('export').onclick=async()=>{
 const data=Core.pack(rules);
 if(popup){
  const raw=$('json').value;
  if(raw&&raw!==data&&raw!==exported&&!await confirmAction(t('overwriteText'),t('privacy')))return;
  exported=data;$('json').value=data;$('json').select();
 }
 else{
  const a=make('a','');a.download='LXVolumeCrocus.json';
  a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),15000);
 }
 status('privacy');
};
$('import').onclick=()=>popup?review($('json').value):$('ruleFile').click();
$('en').onclick=()=>language('en',true);$('zh').onclick=()=>language('zh-CN',true);
for(const el of all('[data-icon]'))el.prepend(icon(el.dataset.icon));
document.addEventListener('input',e=>{if(e.target.type==='range')paint(e.target)});
window.addEventListener('storage',e=>{
 if(e.key===langKey||!e.key)language(read(langKey));
 if(e.key===key||!e.key){
  if($('confirm').open)$('confirm').close();
  readRules();renderRules();storageInfo();onRules();
 }
});
$('level').oninput=()=>status();
level(35);
