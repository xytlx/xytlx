'use strict';
const core=loomCore(),words=lexicon();
const $=id=>document.getElementById(id);
const desktop=document.body.classList.contains('desktop');
const langKey='LXPointerLoomer.language',cfgKey='LXPointerLoomer.settings';
let blocked=false, lang='en', config=core.defaults(), active=false, tabId;
let selected='end', guide=true, current='', trace='', own='', timer, notice='', editing, draft, transfer;
let run, queue=Promise.resolve();
const t=k=>words[lang][k];
function load(key){
  try{return localStorage.getItem(key)}catch{blocked=true;return null}
}
function keep(key,value){
  try{localStorage.setItem(key,value)}catch{blocked=true;$('storage').textContent=t('store')}
}
function tell(key,ok=false){
  notice=key;
  $('notice').textContent=key?t(key):'';
  $('notice').classList.toggle('ok',ok);
  clearTimeout(timer);
  if(ok) timer=setTimeout(()=>tell(''),3500);
}
function label(node,text){node.setAttribute('aria-label',text);node.title=text}
function pressed(node,value){node.setAttribute('aria-pressed',String(value))}
function decorate(node,key){
  node.textContent=t(key);
  if(node.dataset.icon) node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon,19));
}
function localize(){
  document.documentElement.lang=lang;
  document.title='LXPointerLoomer · '+t(desktop?'studio':'map');
  for(const node of document.querySelectorAll('[data-t]')) decorate(node,node.dataset.t);
  for(const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label',t(node.dataset.label));
  pressed($('en'),lang==='en');pressed($('zh'),lang==='zh-CN');
  $('storage').textContent=blocked?t('store'):'';
  $('notice').textContent=t(notice)||'';
  if(desktop){
    $('instructions').innerHTML=['one','two','three','four'].map((k,i)=>
      '<li>'+icon(['folder','window','puzzle','mouse'][i])+'<div><strong>'+(i+1)+'. '+t(k)+'</strong><p>'+t(k+'Text')+'</p></div></li>').join('');
    article(false);
  }
  paint();
}
function paint(){
  for(const k of core.actions){
    const seq=config.map[k], row=$('row-'+k), button=$('run-'+k);
    button.innerHTML='<span class="tile">'+icon(k)+'</span><span>'+t(k)+'</span>'+chips(seq);
    label(button,t(k)+' · '+Array.from(seq,t).join(', '));
    label($('edit-'+k),t('edit')+' · '+t(k));
    if(desktop) {
      pressed(button,selected===k);
      row.classList.toggle('current',selected===k);
    } else button.disabled=!active;
  }
  pressed($('alt'),config.modifier==='Alt');pressed($('shift'),config.modifier==='Shift');
  $('threshold').value=config.threshold;
  $('pixels').textContent=config.threshold+' px';
  $('export').href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(config,null,2));
  if(desktop){
    $('mod').textContent=config.modifier;
    $('guide').setAttribute('aria-checked',String(guide));
    $('demo').innerHTML=guide?lesson(config.map[selected],t('start')):'';
    label($('run'),t('run')+' · '+t(selected));
    feedback();
  } else {
    $('toggle').textContent=t(active?'disable':'enable');
    $('toggle').classList.toggle('active',active);
    $('toggle').title=active?t('enabled')+' · '+config.modifier+t('hold'):t('disabled');
  }
}
function feedback(){
  const key=current||selected;
  const seq=current?trace:config.map[selected];
  $('feedback').innerHTML=(seq && seq!=='!'?chips(seq):'')+'<span>'+t(key)+'</span>';
}
function meter(){
  const el=$('reader'),max=el.scrollHeight-el.clientHeight;
  const pct=(max>0?Math.round(el.scrollTop/max*100):0)+'%';
  $('percent').textContent=pct;$('position').style.width=pct;
}
function article(reset){
  const el=$('reader'),y=el.scrollTop;
  $('sample').hidden=!own;
  if(own) el.textContent=own;
  else {
    const i=lang==='en'?0:2;
    el.innerHTML=notes.map((note,j)=>'<article>'+ridge(j)+'<div><h3>'+note[i]+'</h3><p>'+note[i+1]+'</p></div></article>').join('');
  }
  if(reset || !run){
    run=core.navigator(()=>el.scrollTop,()=>el.scrollHeight-el.clientHeight,()=>el.clientHeight,
      top=>el.scrollTo({top,behavior:'instant'}));
    current='';
  }
  el.scrollTop=reset?0:y;
  meter();
}
async function send(data){
  try{return await chrome.tabs.sendMessage(tabId,data,{frameId:0})}catch{return null}
}
function sync(){
  if(desktop || !active) return;
  const msg={kind:'update',config,lang};
  queue=queue.then(async()=>{
    const reply=await send(msg);
    if(!reply?.active){active=false;tell('missing');paint()}
  });
}
function apply(next){
  config=core.check(next);
  keep(cfgKey,JSON.stringify(config));current='';
  paint();sync();
}
function language(value,remember){
  lang=value==='zh-CN'?'zh-CN':'en';
  if(remember) keep(langKey,lang);
  localize();sync();
}
function showDraft(){
  $('draft').textContent=core.arrows(draft)||'—';
  $('conflict').textContent='';
  for(const d of 'UDLR') {
    label($('dir-'+d),t(d));
    $('dir-'+d).disabled=draft.length>=4 || draft.endsWith(d);
  }
  $('save').disabled=!draft;$('clear').disabled=!draft;$('undo').disabled=!draft;
}
function edit(k){
  editing=k;draft=config.map[k];
  $('editTitle').textContent=t('edit')+' · '+t(k);
  showDraft();$('editor').showModal();
}
function openTransfer(kind){
  transfer=kind;
  const text=kind==='paste';
  $('transferTitle').textContent=t(text?'paste':'importTitle');
  $('hint').textContent=t(text?'pasteHint':'importHint');
  $('pick').hidden=$('file').hidden=text;
  $('file').value='';
  $('payload').value=text?own:'';
  $('payload').maxLength=text?50000:16384;
  $('problem').textContent='';
  $('transfer').showModal();$('payload').focus();
}
function connect(){
  for(const k of core.actions){
    $('rows').insertAdjacentHTML('beforeend','<div id="row-'+k+'" class="maprow"><button class="action" id="run-'+k+'"></button><button class="quiet pen" id="edit-'+k+'">'+icon('edit',18)+'</button></div>');
    $('edit-'+k).onclick=()=>edit(k);
    $('run-'+k).onclick=async()=>{
      if(desktop) {
        selected=k;guide=true;current='';paint();
      } else {
        await queue;
        const reply=await send({kind:'run',key:k});
        if(reply?.active) tell(reply.outcome,true);
        else {active=false;tell('missing');paint()}
      }
    };
  }
  for(const d of 'LURD'){
    $('directions').insertAdjacentHTML('beforeend','<button id="dir-'+d+'">'+icon(d)+'</button>');
    $('dir-'+d).onclick=()=>{draft+=d;showDraft()};
  }
  $('clear').onclick=()=>{draft='';showDraft()};
  $('undo').onclick=()=>{draft=draft.slice(0,-1);showDraft()};
  $('save').onclick=()=>{
    const collision=core.actions.find(k=>k!==editing && config.map[k]===draft);
    if(collision){$('conflict').textContent=t('duplicate')+' · '+t(collision);return}
    if(desktop){selected=editing;guide=true}
    apply({...config,map:{...config.map,[editing]:draft}});
    $('editor').close();tell('saved',true);
  };
  for(const el of document.querySelectorAll('[data-close]')) el.onclick=()=>el.closest('dialog').close();
  $('en').onclick=()=>language('en',true);
  $('zh').onclick=()=>language('zh-CN',true);
  window.addEventListener('storage',e=>{if(e.key===langKey) language(e.newValue,false)});
  $('alt').onclick=()=>apply({...config,modifier:'Alt'});
  $('shift').onclick=()=>apply({...config,modifier:'Shift'});
  $('threshold').oninput=()=>apply({...config,threshold:Number($('threshold').value)});
  $('reset').onclick=()=>$('restore').showModal();
  $('confirm').onclick=()=>{apply(core.defaults());$('restore').close();tell('restored',true)};
  $('export').onclick=()=>tell('exportOk',true);
  $('import').onclick=()=>openTransfer('import');
  $('file').onchange=async()=>{
    const file=$('file').files[0];if(!file) return;
    $('payload').value='';
    $('problem').textContent=t('loading');$('apply').disabled=true;
    try {
      if(file.size>=16384) throw Error();
      const raw=await file.text();
      if(transfer==='import' && $('file').files[0]===file){
        $('payload').value=raw;$('problem').textContent='';
      }
    } catch {$('problem').textContent=t('invalidFile')}
    finally {$('apply').disabled=false}
  };
  $('apply').onclick=()=>{
    const raw=$('payload').value;
    if(transfer==='paste') {
      if(!raw.trim()){$('problem').textContent=t('blank');return}
      own=raw;article(true);paint();
    } else {
      try{
        if(raw.length>=16384) throw Error();
        const next=core.check(JSON.parse(raw));
        apply(next);tell('importOk',true);
      }catch{$('problem').textContent=t('invalidFile');return}
    }
    $('transfer').close();
  };
}
function practice(){
  $('paste').onclick=()=>openTransfer('paste');
  $('sample').onclick=()=>{own='';article(true);paint();$('paste').focus()};
  $('reader').onscroll=meter;
  window.addEventListener('resize',meter);
  $('install').onclick=()=>$('steps').showModal();
  $('guide').onclick=()=>{guide=!guide;current='';paint()};
  $('replay').onclick=()=>{
    guide=true;current='';paint();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for(const line of $('demo').querySelectorAll('.stroke')){
      const len=line.getTotalLength();
      line.animate([{strokeDasharray:String(len),strokeDashoffset:String(len)},
        {strokeDasharray:String(len),strokeDashoffset:'0'}],{duration:1150,easing:'ease-in-out'});
    }
  };
  $('run').onclick=()=>{trace=config.map[selected];current=run(selected);feedback()};
  bindMotion(core,$('board'),document.body,()=>config,seq=>{
    $('demo').hidden=true;
    trace=seq;current=core.match(config,seq)||'drawing';feedback();
  },(key,seq)=>{
    $('demo').hidden=false;
    if(core.actions.includes(key)){selected=key;current=run(key)}
    else current=key;
    trace=seq;paint();
  });
}
async function popup(){
  const [tab]=await chrome.tabs.query({currentWindow:true,active:true});
  tabId=tab.id;
  const saved=await send({kind:'status'});
  active=!!saved?.active;
  if(active){config=core.check(saved.config);if(saved.lang!==lang) sync()}
  $('toggle').disabled=false;
  $('toggle').onclick=async()=>{
    $('toggle').disabled=true;$('toggle').textContent=t('loading');
    tell('');
    try{
      await queue;
      if(active){
        await send({kind:'off'});active=false;
      } else {
        const [target]=await chrome.tabs.query({currentWindow:true,active:true});
        if(target.id!==tabId) throw Error();
        const exists=await send({kind:'status'});
        if(!exists?.active){
          const [result]=await chrome.scripting.executeScript({target:{tabId},func:installLoom,args:[config,lang,words]});
          if(!result?.result) throw Error();
        }
        active=true;sync();
      }
    } catch{tell('restricted')}
    finally{paint();$('toggle').disabled=false}
  };
}
async function start(){
  lang=load(langKey)==='zh-CN'?'zh-CN':'en';
  try{config=core.check(JSON.parse(load(cfgKey)))}catch{config=core.defaults()}
  connect();
  if(desktop) practice();
  else {
    try{await popup()}catch{tell('restricted')}
  }
  localize();document.body.dataset.ready='true';
}
start();
