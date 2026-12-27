'use strict';
const $=id=>document.getElementById(id);
const dict=JSON.parse($('messages').textContent);
const core=LXPanelCore, pref='lxph.language';
const panes=[1,2,3].map(n=>$('pane'+n));
const heights=[842,918,1064,1210,1386,1490,1675,1792,1688,1520,1417,1260,1118,1080,978,1030,939,877,856,842];
const limit=256*1024;
let lang='en',selected=2,engaged=false,custom=false,note='',error='',request=0;
const t=key=>dict[lang][key];
const pad=n=>String(n).padStart(2,'0');
const names=()=>[t('index'),t(custom?'custom':'reader'),t('log')];
function show(key){
  note=key;
  $('note').textContent=key?t(key):'';
}
function issue(key){
  error=key;
  $('error').textContent=key?t(key):'';
}
function fillRecords(){
  heights.forEach((height,i)=>{
    const row=$('records').insertRow();
    const time=i*19+385;
    const distance=(i*.8).toFixed(1)+' km';
    const fields=[pad(i+1),distance,height+' m',pad(Math.floor(time/60))+':'+pad(time%60),
      (19-Math.round(height/190))+' °C',(5+i*3%12)+' km/h',
      (56+i*7%23)+' %',Math.round(1013*Math.exp(-height/8500))+' hPa',(13+i*2%11)+' km',(24+i*5%36)+' %'];
    fields.forEach(val=>row.insertCell().textContent=val);
    const bar=document.createElement('i');
    bar.style.setProperty('--width',Math.round((height-500)/13)+'%');
    row.cells[2].append(bar);
    const li=document.createElement('li');
    li.append(document.createElement('span'),document.createElement('small'));
    li.lastChild.textContent=distance;
    $('stops').append(li);
  });
}
function draw(){
  const last=panes[2];
  last.parentElement.classList.toggle('more',last.scrollLeft+last.clientWidth<last.scrollWidth-1);
  const label=selected?selected+'  ·  '+names()[selected-1]:t('idle');
  if($('current').textContent!==label)$('current').textContent=label;
  $('meter').hidden=!selected;
  $('leave').hidden=!selected;
  if(selected)$('meter').textContent=core.meter(panes[selected-1],lang==='zh-CN');
  panes.forEach((el,i)=>{
    el.parentElement.classList.toggle('chosen',selected===i+1);
    $('pick'+(i+1)).setAttribute('aria-pressed',selected===i+1);
  });
}
function translate(value,save=false){
  const offsets=panes.map(el=>[el.scrollLeft,el.scrollTop]);
  lang=core.language(value);
  document.documentElement.lang=lang;
  document.title='LXPanelHeather · '+t('title');
  for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);
  $('reader').textContent=t(custom?'custom':'reader');
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  t('stops').split('|').forEach((label,i)=>$('stops').children[i].firstChild.textContent=label);
  if(save)try{localStorage.setItem(pref,lang);}catch{}
  show(note);issue(error);
  panes.forEach((el,i)=>el.scrollTo(...offsets[i]));
  draw();
  if(save&&engaged&&selected)panes[selected-1].focus({preventScroll:true});
}
function select(n,focus=true){
  selected=n;
  engaged=true;
  const pane=panes[n-1];
  if(focus){
    pane.focus({preventScroll:true});
    const rect=pane.parentElement.getBoundingClientRect();
    if(rect.top<0||rect.bottom>innerHeight)pane.parentElement.scrollIntoView({block:'nearest'});
  }
  draw();
}
function leave(){
  const last=selected;
  engaged=false;selected=0;
  draw();
  if(last)$('pick'+last).focus({preventScroll:true});
}
function useText(value){
  custom=value!==null;
  $('article').hidden=custom;
  $('custom').hidden=!custom;
  $('custom').textContent=value??'';
  $('reader').textContent=t(custom?'custom':'reader');
  panes[1].scrollTo(0,0);
  select(2);
}
function reset(){
  for(const el of panes)el.scrollTo(0,0);
  $('input').value='';
  useText(null);
  show('reset');
}
function download(){
  const rows=[['1–9','select'],['Tab','next'],['Shift + Tab','prev'],['← ↑ ↓ →','move'],['PgUp / PgDn','page'],['Home / End','edges'],['R','again'],['Esc','leave']];
  const body='LXPanelHeather · '+t('keys')+'\n\n'+rows.map(([keys,k])=>keys+'    '+t(k)).join('\n')+'\n\n'+t('switch')+'\n';
  const url=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='LXPanelHeather-'+lang+'.txt';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
  show('saved');
}
panes.forEach((el,i)=>{
  $('pick'+(i+1)).addEventListener('click',()=>select(i+1));
  el.addEventListener('focus',()=>{
    if(!engaged){selected=i+1;draw();}
  });
  el.addEventListener('click',()=>select(i+1));
  el.addEventListener('scroll',draw,{passive:true});
});
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.defaultPrevented||e.target.closest('textarea,input,[contenteditable]'))return;
  const cmd=core.command(e);
  if(!cmd||cmd==='rescan')return;
  if(typeof cmd==='number'){
    if(cmd<=3){e.preventDefault();select(cmd);}
    return;
  }
  if(!selected||!panes.includes(document.activeElement)&&document.activeElement!==document.body)return;
  if(!engaged&&['next','previous'].includes(cmd))return;
  e.preventDefault();
  if(cmd==='exit'){leave();return;}
  if(cmd==='next'||cmd==='previous'){select((selected+(cmd==='next'?0:1))%3+1);return;}
  if(!engaged)select(selected);
  core.scroll(panes[selected-1],cmd);
  draw();
});
$('leave').addEventListener('click',leave);
$('en').addEventListener('click',()=>translate('en',true));
$('zh').addEventListener('click',()=>translate('zh-CN',true));
window.addEventListener('storage',e=>{if(e.key===pref)translate(e.newValue);});
$('setup').addEventListener('click',()=>$('help').showModal());
$('save').addEventListener('click',download);
$('paste').addEventListener('click',()=>{
  issue('');$('input').value=custom?$('custom').textContent:'';
  $('editor').showModal();
});
$('apply').addEventListener('click',()=>{
  const value=$('input').value;
  if(!value.trim()){issue('empty');return;}
  if(new Blob([value]).size>limit){issue('size');return;}
  $('editor').close();useText(value);show('');
});
$('choose').addEventListener('click',()=>$('file').click());
function loading(value){
  for(const id of ['input','apply','choose'])$(id).disabled=value;
}
$('editor').addEventListener('close',()=>{request++;loading(false);});
$('file').addEventListener('change',async()=>{
  const file=$('file').files[0];
  if(!file)return;
  $('file').value='';
  if(file.size>limit){issue('size');return;}
  const ticket=++request;
  loading(true);issue('busy');
  try{
    const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(ticket!==request)return;
    if(value.includes('\0')){issue('invalid');return;}
    if(!value.trim()){issue('empty');return;}
    $('input').value=value;issue('');
  }catch{if(ticket===request)issue('invalid');}
  finally{if(ticket===request)loading(false);}
});
$('sample').addEventListener('click',()=>custom?$('confirm').showModal():reset());
$('restore').addEventListener('click',()=>{$('confirm').close();reset();});
for(const button of document.querySelectorAll('[data-close]'))button.addEventListener('click',()=>button.closest('dialog').close());
fillRecords();
try{lang=core.language(localStorage.getItem(pref));}catch{}
translate(lang);
window.addEventListener('resize',draw);
