'use strict';
(()=>{
const $=id=>document.getElementById(id);
const all=sel=>Array.from(document.querySelectorAll(sel));
const web=document.body.classList.contains('standalone');
const {clock,parseTime,validate,pack}=RoseCore;
const paths={
 search:'M16 16l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.2q-2 1-2 3 M12 17v.2',
 moon:'M20.8 14A9 9 0 0 1 10 3a9.3 9.3 0 1 0 10.8 11Z',
 sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
 film:'M3 4h18v16H3z M7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4M7 12h10',
 folder:'M3 19V5h7l2 2h8v3M3 19h16l3-9H6Z',
 refresh:'M4 12a8 8 0 0 1 14-5l2 2m0-5v5h-5M20 12a8 8 0 0 1-14 5l-2-2m0 5v-5h5',
 play:'M7 4l13 8-13 8Z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',
 back:'M5 3v5h5M5 8a9 9 0 1 1-1 7 M14.5 10h-4v3q5-1 4 2.5-1 2-4 1',
 next:'M19 3v5h-5M19 8a9 9 0 1 0 1 7 M14 10h-4v3q5-1 4 2.5-1 2-4 1',
 sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6m3-9q5 6 0 12',
 muted:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
 full:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
 pin:'M12 2v4m0 12v4M2 12h4m12 0h4M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M12 12h.1',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',
 loop:'M3 12V9q0-3 3-3h14m-4-4 4 4-4 4m5 2v3q0 3-3 3H4m4-4-4 4 4 4',
 stop:'M5 5h14v14H5z',bookmark:'M5 4q0-1 1-1h12q1 0 1 1v17l-7-5-7 5z',
 undo:'M4 6v6h6 M4 12C10 2 21 7 21 16v2',
 import:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
 export:'M4 15v5h16v-5M12 16V3m-5 5 5-5 5 5',
 close:'M6 6l12 12m0-12L6 18',
 trash:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6m0-10v.4',
 warn:'M12 3l10 17H2z M12 9v4m0 3v.3'
};
function node(tag,cls,text){
 const el=document.createElement(tag);if(cls)el.className=cls;
 if(text!==undefined)el.textContent=text;return el;
}
function icon(el,key){
 if(el.firstElementChild?.dataset?.icon===key)return;
 el.querySelector('svg')?.remove();
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24','aria-hidden':'true',fill:['play','pause','stop'].includes(key)?'currentColor':'none',stroke:'currentColor','stroke-linejoin':'round','stroke-linecap':'round','stroke-width':1.8}))svg.setAttribute(k,v);
 p.setAttribute('d',paths[key]);svg.dataset.icon=key;svg.append(p);el.prepend(svg);
}
function say(el,s){
 if(!el.querySelector('svg')){el.textContent=s;return}
 let span=el.querySelector('span');if(!span){span=node('span');el.append(span)}
 if(span.textContent!==s)span.textContent=s;
}
function label(el,s){el.title=s;el.setAttribute('aria-label',s)}
all('[data-i]').forEach(el=>icon(el,el.dataset.i));
let lang='en';
try{if(localStorage.getItem('lxRoseLanguage')==='zh-CN')lang='zh-CN'}catch{}
const t=key=>RoseLabels[lang][key]||key;
const sampleKeys=['first','second','third'];
let state={ok:false,d:0,t:0,marks:[],options:[]},code='ready',source='',sample=false,busy=false,tab,docId;
let dragging=false,fetching=false,loading=false;
const v=$('video');
const values=()=>({a:parseTime($('a').value),b:parseTime($('b').value)});
const limited=n=>Math.min(state.d,Math.max(0,n));
const pct=n=>((limited(n)||0)*100/(state.d||1))+'%';
function notice(k){
 const box=$('notice');
 if(box.dataset.code===k && box.lang===lang)return;
 box.dataset.code=k;box.lang=lang;box.textContent=t(k);
 const error=['badFile','badImport','restricted','invalid','outside','order','unavailable','unsupported','cannotPlay','limit'].includes(k);
 box.parentElement.classList.toggle('warning',error);
 icon(box.previousElementSibling,error?'warn':'info');
}
function duration(d){return clock(d).replace(/\.000$/,'')}
function options(){
 const menu=$('media');menu.replaceChildren();
 if(!state.options.length)menu.add(new Option('—',''));
 state.options.forEach((item,i)=>menu.add(new Option(t(item.kind)+' '+(i+1)+'  ·  '+duration(item.d)+(item.w?'  ·  '+item.w+' × '+item.h:''),item.id,false,state.id===item.id)));
 menu.disabled=!state.options.length;
}
function list(){
 const box=$('list'),scroll=box.scrollTop;
 box.replaceChildren();
 if(!state.marks.length)box.append(node('p','',t('noMarks')));
 $('total').textContent=state.marks.length;
 state.marks.forEach((mark,index)=>{
  const item=node('div','entry'),load=node('button','load'),del=node('button','remove');
  const name=mark.key?t(mark.key):mark.name;
  const desc=node('div'),times=clock(mark.a)+' – '+clock(mark.b);
  desc.append(node('strong','',name),node('small','',times));
  load.append(node('span','num',String(index+1).padStart(2,'0')),desc);
  label(load,t('load')+' · '+name+' · '+times);label(del,t('remove')+' · '+name);
  icon(del,'trash');load.disabled=!state.ok;
  load.onclick=()=>send('load',{index},'loaded');
  del.onclick=()=>send('delete',{index},'deleted');
  item.append(load,del);box.append(item);
 });
 box.scrollTop=scroll;
 $('undo').hidden=!state.undo;
 $('export').disabled=!state.marks.length;
}
function grid(){
 const box=$('scale');box.replaceChildren();
 const steps=state.d>=3600000?3:state.d%6000===0?6:4;
 $('ticks').style.setProperty('--tick',100/steps+'%');
 for(let i=0;i<=steps;i++){
  const ms=Math.round(i*state.d/steps);
  const el=node('span','',duration(ms));
  el.style.left=(100*i/steps)+'%';
  box.append(el);
 }
}
function paint(){
 const {a,b}=values(),error=validate(a,b,state.d);
 const can=state.ok&&!loading;
 for(const id of ['play','back','next','setA','setB','plusA','minusA','plusB','minusB','a','b','seek','import','flagA','flagB'])$(id).disabled=!can;
 $('go').disabled=!state.active&&(!can||!!error);
 $('save').disabled=!can||!!error;
 $('length').textContent=error?'—':clock(b-a);
 const ruler=$('ruler');
 ruler.style.setProperty('--a',pct(a));ruler.style.setProperty('--b',pct(b));
 ruler.classList.toggle('tight',b-a<state.d*.13);
 $('band').hidden=!!error;
 for(const id of ['a','b'])$(id).setAttribute('aria-invalid',String(!!(can&&error)));
 all('.entry').forEach((el,i)=>el.classList.toggle('match',a===state.marks[i]?.a&&b===state.marks[i]?.b));
 $('duration').textContent=clock(state.d);$('seek').max=state.d||1;
 $('mode').textContent=t(state.active?'on':'off');$('mode').classList.toggle('active',!!state.active);
 $('go').setAttribute('aria-pressed',String(!!state.active));
 icon($('go'),state.active?'stop':'loop');say($('go'),t(state.active?'stop':'go'));
 notice(loading?'loading':(state.issue||can&&error||code));
 tick();
}
function tick(){
 const at=limited(state.t);
 $('current').textContent=clock(at);$('seek').value=at;
 $('seek').setAttribute('aria-valuetext',clock(at));
 $('ruler').style.setProperty('--t',pct(at));
 $('count').dataset.n=state.loops||0;$('count').textContent=t('count')+'  '+(state.loops||0);
 icon($('play'),state.playing?'pause':'play');label($('play'),t(state.playing?'pause':'play'));
}
function language(){
 document.documentElement.lang=lang;
 $('language').value=lang;document.body.dataset.lang=lang;
 all('[data-t]').forEach(el=>say(el,t(el.dataset.t)));
 all('[data-label]').forEach(el=>label(el,t(el.dataset.label)));
 all('[data-placeholder]').forEach(el=>el.placeholder=t(el.dataset.placeholder));
 $('title').textContent=sample?t('sampleName'):source;
 $('title').title=$('title').textContent;
 const dark=document.documentElement.classList.contains('dark');
 icon($('theme'),dark?'sun':'moon');label($('theme'),t(dark?'light':'dark'));
 if(web)volume();else options();
 list();grid();paint();
}
$('language').onchange=()=>{
 lang=$('language').value==='zh-CN'?'zh-CN':'en';
 try{localStorage.setItem('lxRoseLanguage',lang)}catch{}
 language();
};
$('theme').onclick=()=>{document.documentElement.classList.toggle('dark');language()};
$('help').onclick=()=>$('guide').showModal();
all('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
function apply(snapshot,write){
 state={...state,...snapshot};
 if(write){
  $('a').value=clock(state.a||0);$('b').value=clock(state.b||0);
 }
 if(!web)options();
 list();grid();paint();
}
async function call(op,data){
 if(web)return RosePlayer.command(op,data);
 const [frame]=await chrome.scripting.executeScript({
  target:{tabId:tab,documentIds:[docId]},
  func:(name,params)=>globalThis.RosePlayer.command(name,params),
  args:[op,data]
 });
 if(!frame?.result)throw Error('unavailable');
 return frame.result;
}
async function send(op,data={},msg='ready'){
 if(busy||loading)return;
 busy=true;document.body.setAttribute('aria-busy','true');
 try{
  const result=await call(op,{id:state.id??0,...data});
  code=result.issue||msg;
  if(['select','scan'].includes(op)&&result.id!==state.id)$('name').value='';
  if(op==='save'&&!result.issue)$('name').value='';
  const write=['load','scan','select','start'].includes(op)||op==='change'&&
    (data.a!==null||data.capture==='a')&&(data.b!==null||data.capture==='b');
  apply(result,write);
  if(['save','import'].includes(op)&&!result.issue)$('list').scrollTop=$('list').scrollHeight;
 }catch{state.issue='restricted';state.ok=false;state.active=false;paint()}
 finally{busy=false;document.body.setAttribute('aria-busy','false')}
}
async function poll(){
 if(loading||busy||fetching||!state.id)return;
 fetching=true;
 try{
  const snap=await call('poll',{});
  if(busy||loading||snap.id!==state.id)return;
  const changed=state.active!==snap.active||state.ok!==snap.ok||state.d!==snap.d||state.issue!==snap.issue;
  Object.assign(state,snap);
  if(changed){grid();list();paint()}else tick();
 }catch{state.ok=false;state.issue='restricted';state.active=false;state.id=null;paint()}
 finally{fetching=false}
}
function change(k,value){
 if(value!==undefined)$(k).value=clock(limited(value));
 paint();return send('change',values(),'done');
}
for(const k of ['a','b']){
 const letter=k.toUpperCase();
 $('set'+letter).onclick=()=>send('change',{...values(),capture:k},'done');
 for(const [button,step] of [['plus',100],['minus',-100]]){
  $(button+letter).onclick=()=>change(k,(values()[k]??state.t)+step);
 }
 $(k).oninput=()=>{
   paint();
   if(state.active)void send('change',values(),'done');
 };
 $(k).onchange=()=>change(k);
 $(k).onkeydown=e=>{if(e.key==='Enter')$(k).blur()};
 const button=$('flag'+letter);
 button.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();change(k,(values()[k]||0)+(e.key==='ArrowRight'?100:-100));
  }
 };
 button.onpointerdown=e=>{
  button.setPointerCapture(e.pointerId);dragging=true;
 };
 button.onpointermove=e=>{
  if(!dragging||!button.hasPointerCapture(e.pointerId))return;
  const rect=$('rail').getBoundingClientRect();
  $(k).value=clock(limited(Math.round((e.clientX-rect.left)*state.d/rect.width)));paint();
 };
 button.onlostpointercapture=()=>{dragging=false;change(k)};
}
$('seek').oninput=()=>{const at=Number($('seek').value);state.t=at;tick();if(!busy)void send('seek',{t:at})};
$('seek').onchange=async()=>{
 const at=Number($('seek').value);
 while(busy)await new Promise(resolve=>setTimeout(resolve,20));
 await send('seek',{t:at});
};
$('play').onclick=()=>send('play');
$('back').onclick=()=>send('seek',{t:limited(state.t-5000)});
$('next').onclick=()=>send('seek',{t:limited(state.t+5000)});
$('go').onclick=()=>state.active?send('stop',{},'stopped'):send('start',values(),'looping');
$('save').onclick=()=>{
 const name=$('name').value;
 send('save',{...values(),name:name.trim()?name:clock(values().a)+' → '+clock(values().b)},'saved');
};
$('name').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('save').click()};
$('undo').onclick=()=>send('undo',{},'restored');
$('import').onclick=()=>$('json').click();
$('json').onchange=async()=>{
 const file=$('json').files[0];$('json').value='';
 if(!file)return;
 const id=state.id;
 try{
  if(file.size>131072)throw Error('size');
  const text=await file.text();
  if(state.id===id)await send('import',{text},'imported');
 }catch{code='badImport';notice(code)}
};
$('export').onclick=()=>{
 const data=pack(state.marks.map(m=>m.key?{...m,name:t(m.key)}:m));
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
 const link=node('a');link.href=url;link.download='LXLoopRosefinch-markers.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),20000);code='exported';notice(code);
};
function volume(){
 icon($('mute'),v.muted||!v.volume?'muted':'sound');
 label($('mute'),t(v.muted||!v.volume?'unmute':'mute'));$('volume').value=v.muted?0:v.volume;
}
function search(){
 const results=$('results');results.replaceChildren();
 const query=$('query').value.trim().toLowerCase();
 for(const el of all('header button,main button,main input,select')){
  if(!el.getClientRects().length||el.disabled||el.id==='find')continue;
  const name=el.getAttribute('aria-label')||el.labels?.[0]?.textContent||el.textContent;
  if(!(name+' '+el.textContent).toLowerCase().includes(query))continue;
  const btn=node('button','',name);btn.onclick=()=>{
   $('finder').close();el.focus();el.scrollIntoView({block:'nearest'});
  };results.append(btn);
 }
 if(!results.children.length)results.textContent=t('none');
}
$('find').onclick=()=>{$('query').value='';search();$('finder').showModal();$('query').focus()};
$('query').oninput=search;
$('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('results').querySelector('button')?.click()};
document.addEventListener('keydown',e=>{
 if(!web||document.querySelector('dialog[open]'))return;
 if(e.altKey&&(e.code==='Slash'||e.key==='/')){e.preventDefault();$('find').click()}
 if(e.code==='Space'&&e.target===document.body){e.preventDefault();$('play').click()}
});
function confirmSwitch(){
 if(!state.marks.some(m=>!m.key))return true;
 return window.confirm(t('replace'));
}
let localURL;
async function open(file){
 if(loading||!confirmSwitch())return;
 loading=true;paint();
 const url=file?URL.createObjectURL(file):'data:video/webm;base64,'+$('movie').textContent;
 // Validate in a separate element so a bad selection keeps the current session.
 const probe=document.createElement('video');
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('timeout')),18000);
   probe.onloadeddata=()=>{clearTimeout(timer);resolve()};
   probe.onerror=()=>{clearTimeout(timer);reject(Error('file'))};probe.src=url;
  });
  if(!Number.isFinite(probe.duration)||probe.duration<.25)throw Error('duration');
  v.pause();
  await new Promise((resolve,reject)=>{
    v.onloadeddata=resolve;v.onerror=reject;v.src=url;
  });
  if(localURL)URL.revokeObjectURL(localURL);
  localURL=file?url:null;
  sample=!file;source=file?.name||'';
  $('sample').hidden=!sample;$('demo').hidden=sample;$('sound').hidden=!!v.videoWidth;
  $('name').value='';
  const defaults=sample?[[3500,10500],[0,3500],[11500,17000]].map(([a,b],i)=>({a,b,name:sampleKeys[i],key:sampleKeys[i]})):null;
  if(sample)v.currentTime=3.5;
  code='ready';loading=false;
  apply(RosePlayer.local(v,defaults),true);
  language();
 }catch{
  if(file)URL.revokeObjectURL(url);
  code='badFile';
 }finally{
  probe.removeAttribute('src');probe.load();loading=false;paint();
 }
}
async function connect(){
 try{
  const [active]=await chrome.tabs.query({active:true,currentWindow:true});
  tab=active.id;
  const [frame]=await chrome.scripting.executeScript({target:{tabId:tab},files:['core.js','player.js']});
  docId=frame.documentId;
  await send('scan');
 }catch{code='restricted';paint()}
}
async function init(){
 language();
 if(web){
  $('open').onclick=()=>$('file').click();
  $('file').onchange=()=>{const f=$('file').files[0];$('file').value='';if(f)void open(f)};
  $('demo').onclick=()=>open();
  v.onclick=()=>$('play').click();
  $('mute').onclick=()=>{if(!v.volume){v.volume=1;v.muted=false}else v.muted=!v.muted;volume()};
  $('volume').oninput=()=>{v.volume=Number($('volume').value);v.muted=false;volume()};
  $('full').onclick=async()=>{try{await v.requestFullscreen()}catch{notice('unavailable')}};
  await open();
 }else{
  $('refresh').onclick=()=>docId?send('scan'):connect();
  $('media').onchange=()=>send('select',{id:Number($('media').value)});
  await connect();
 }
 document.body.dataset.ready='yes';
 setInterval(poll,web?65:220);
}
void init();
})();
