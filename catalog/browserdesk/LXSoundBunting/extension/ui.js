'use strict';
const $ = q => document.querySelector(q);
const langKey = 'LXSoundBunting.language';
let lang = 'en', notice = ['ready',{}], busy = false, rows = [], selected = new Set();
try { lang = Sound.language(localStorage.getItem(langKey)); } catch {}
function tr(key,data={}){
  const value=messages[key][lang==='en'?0:1].replace(/\{(\w+)\}/g,(_,name)=>data[name]);
  return lang==='en' && data.n===1 ? value.replace(/(track|window)s$/,'$1') : value;
}
const paths = {
  plus:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18 18 6',
  retry:'M20 10a8 8 0 1 0-1 7M20 4v6h-6', undo:'M4 11h10a6 6 0 0 1 0 12M9 6l-5 5 5 5',
  play:'M7 4 20 12 7 20Z', pause:'M7 5h3v14H7zM15 5h3v14h-3z', rewind:'M5 5v14M19 5 8 12l11 7Z',
  loop:'m16 2 4 4-4 4M4 11V9a3 3 0 0 1 3-3h13M8 22l-4-4 4-4M20 13v2a3 3 0 0 1-3 3H4',
  mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
  sound:'M2 9h4l6-5v16l-6-5H2ZM16 9q3 3 0 6M19 6q6 6 0 12',
  solo:'M3 16v-4a9 9 0 1 1 18 0v4M3 13h4v7H5a2 2 0 0 1-2-2ZM21 13h-4v7h2a2 2 0 0 0 2-2Z',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  window:'M3 5h18v15H3zM3 9h18M7 7h.05', tab:'M3 19h18V7H11L9 4H3Z',
  go:'M13 4h7v7m-10 3L20 4M9 5H4v15h15v-5',
  puzzle:'M4 9h5a3 3 0 1 1 5 0h5v5a3 3 0 1 1 0 5v2H4v-4a3 3 0 1 0 0-6Z',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17h.01',
  wave:'M3 11v2m4-6v10m5-14v18m5-14v10m4-6v2',
  file:'M5 3h10l4 4v14H5zM14 3v5h5M9 13h6m-6 4h4',
  check:'m4 13 5 5L20 6', zip:'M3 6h7l2 2h9v12H3zM12 9v2m0 3v2',
};
function icon(k) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="'+(['play','pause','rewind'].includes(k)?'currentColor':'none')+'"><path d="'+paths[k]+'"/></svg>';
}
function el(tag,cls,text) {
  const e=document.createElement(tag);
  if (cls) e.className=cls;
  if (text!==undefined) e.textContent=text;
  return e;
}
function label(e,v){ e.title=v; e.setAttribute('aria-label',v); }
function decorate(e,key,glyph='',compact=false,suffix=''){
  e.innerHTML=glyph?icon(glyph):'';
  if (!compact) e.append(tr(key));
  label(e,tr(key)+(suffix?' · '+suffix:''));
}
function btn(key,glyph,cls,fn,compact=false,suffix=''){
  const b=el('button',cls); decorate(b,key,glyph,compact,suffix); b.onclick=fn; return b;
}
function say(k,d={}){
  notice=[k,d];const s=$('#status');s.textContent=tr(k,d);
  s.classList.toggle('error',['bad','failed','denied','gone','skipped','notSaved'].includes(k));
}
function guide(){
  const target=$('#instructions');target.replaceChildren();
  $('#guide').textContent=tr(app.offline?'install':'help');
  decorate($('#close'),'close','close',true);
  const pics=app.offline?['zip','window','puzzle','wave']:['go','solo','undo','lock'];
  for(let i=0;i<4;i++){
    const n=i+(app.offline?1:5), row=el('div','step'),p=el('div','symbol');
    p.innerHTML=icon(pics[i]);const copy=el('div');
    copy.append(el('h3','',(i+1)+'. '+tr('q'+n)),el('p','',tr('a'+n)));row.append(p,copy);target.append(row);
  }
}
function checkBox(row,name){
  const input=el('input');input.type='checkbox';label(input,row?tr('select',{name}):tr('all'));
  input.checked=row?selected.has(row.id):false;
  input.disabled=!!row && !app.eligible(row);
  input.onchange=()=>{
    if(row) input.checked?selected.add(row.id):selected.delete(row.id);
    else{
      selected.clear();
      if(input.checked) for(const r of rows.filter(app.eligible)) selected.add(r.id);
      for(const box of document.querySelectorAll('#rows input[type=checkbox]')) if(!box.disabled) box.checked=input.checked;
    }
    counts();
  };
  return input;
}
function counts(){
  const can=rows.filter(app.eligible), all=$('#labels input'), n=selected.size;
  all.checked=n>0 && n===can.length;all.indeterminate=n>0 && n<can.length;all.disabled=!can.length;
  $('#count').textContent=tr('count',{n});
  $('#mute').disabled=!n;$('#restore').disabled=!rows.some(app.owned);
  app.summary();
}
function draw(){
  const focus=document.activeElement;
  const controls=()=>Array.from(document.querySelectorAll('button,input'));
  const index=controls().indexOf(focus);
  document.documentElement.lang=lang;
  document.title='LXSoundBunting · '+tr(app.offline?'tracks':'tabs');
  document.body.className=app.offline?'offline':'online';
  $('h1').id='title'; $('h1').textContent=tr(app.offline?'tracks':'tabs');
  $('#mode').textContent=tr(app.offline?'local':'browser');
  $('#subtitle').textContent=tr(app.offline?'offlineHint':'onlineHint');
  $('#privacy').innerHTML=icon('lock');$('#privacy').append(tr(app.offline?'localPrivacy':'tabPrivacy'));
  $('#tip').textContent=tr(app.offline?'tip':'tabTip');
  $('.languages').setAttribute('aria-label',tr('language'));
  $('#en').setAttribute('aria-pressed',lang==='en');$('#zh').setAttribute('aria-pressed',lang==='zh-CN');
  decorate($('#help'),app.offline?'setup':'help',app.offline?'puzzle':'help');
  decorate($('#mute'),'group','mute');decorate($('#restore'),app.offline?'restore':'undo','undo');
  $('#labels').replaceChildren(checkBox(null),...app.columns.map(k=>el('span','',k?tr(k):'')));
  $('#add').replaceChildren();$('#controls').replaceChildren();app.toolbar();
  selected=new Set(rows.filter(r=>selected.has(r.id)&&app.eligible(r)).map(t=>t.id));
  const rack=$('#rows');rack.replaceChildren(...rows.map(app.line));
  if(!rows.length){
    const empty=el('div','empty');empty.innerHTML=icon('wave');
    empty.append(el('h2','',tr(app.offline?'empty':'quiet')),el('p','',tr(app.offline?'needAudio':'needTabs')));
    rack.append(empty);
  }
  counts();say(...notice);guide();
  if(index>=0 && !focus.isConnected) controls()[index]?.focus({preventScroll:true});
}
function boot(){
  $('#en').onclick=()=>choose('en');$('#zh').onclick=()=>choose('zh-CN');
  $('#help').onclick=()=>$('dialog').showModal();$('#close').onclick=()=>$('dialog').close();
  $('#mute').onclick=()=>app.command('mute',[...selected]);$('#restore').onclick=()=>app.command('restore');
  window.addEventListener('storage',e=>{if(e.key===langKey){lang=Sound.language(e.newValue);draw()}});
  function choose(v){
    lang=v;
    try {localStorage.setItem(langKey,v)} catch {say('notSaved')}
    draw();
  }
  draw();
}
function pending(value,key){
  busy=value;
  $('#desk').setAttribute('aria-busy',String(value));
  for(const id of ['#desk','#add']) $(id).inert=value;
  if(value) say(key);
}
function pad(n){return String(n).padStart(2,'0')}
