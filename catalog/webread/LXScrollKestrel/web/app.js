const K=ScrollKestrel,$=id=>document.getElementById(id);
const track=$('track'),motion=matchMedia('(prefers-reduced-motion: reduce)');
const choices={slow:{speed:.75,line:18,smooth:80},mid:K.defaults,fast:{speed:2.5,line:32,smooth:160}};
let lang='en',paused=false,p={...K.defaults},sample='short',last=null,own='',message='',active=track;
try{lang=K.locale(localStorage.getItem('lxsk.lang'))}catch{}
const t=key=>messages[lang][key];
const dec=n=>Number(n.toFixed(3));
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
const svgNS='http://www.w3.org/2000/svg';
function point(angle,r){
  const a=angle*Math.PI/180;
  return [180+Math.sin(a)*r,178-Math.cos(a)*r];
}
function arc(angle){
  return 'M'+point(-87,151).join(' ')+' A151 151 0 0 1 '+point(angle,151).join(' ');
}
$('arc').setAttribute('d',arc(87));
for(let i=0;i<=75;i++){
  const a=-87+174*i/75,major=i%5===0;
  const tick=document.createElementNS(svgNS,'path');
  tick.setAttribute('d','M'+point(a,139).join(' ')+'L'+point(a,major?127:133).join(' '));
  tick.setAttribute('stroke',major?'#315777':'#7097ae');
  tick.setAttribute('stroke-width',major?2:1);
  $('marks').append(tick);
  if(!i || i%20===15){
    const [x,y]=point(a,110),label=document.createElementNS(svgNS,'text');
    label.setAttribute('x',x);label.setAttribute('y',y+5);
    label.setAttribute('text-anchor','middle');label.setAttribute('fill','#365c76');
    label.setAttribute('font-size',14);label.textContent=.25+i*.05;
    $('marks').append(label);
  }
}
function position(){
  $('positionLabel').textContent=t(active===track?'position':'innerPos');
  $('position').textContent=Math.round(active.scrollTop)+' px';
  $('fill').style.width=(100*track.scrollTop/Math.max(1,track.scrollHeight-track.clientHeight))+'%';
}
function meters(){
  $('raw').textContent=last?dec(last.dy)+' '+['px',t('lineUnit'),t('pageUnit')][last.mode]:'—';
  $('distance').textContent=last?dec(last.by)+' px':'—';
  position();
}
const engine=K.scroller(track,()=>paused?null:p,e=>{
  last={dy:e.dy,mode:e.mode,by:e.by};active=e.node;meters();
});
track.addEventListener('scroll',()=>{active=track;position()});
new ResizeObserver(position).observe(track);
function tune(){
  for(const k of ['speed','line','smooth']){
    const r=$(k);
    r.value=p[k];
    r.style.setProperty('--amount',100*(p[k]-Number(r.min))/(Number(r.max)-Number(r.min))+'%');
  }
  const angle=-87+174*(p.speed-.25)/3.75;
  $('needle').setAttribute('transform','rotate('+angle+' 180 178)');
  $('sweep').setAttribute('d',arc(angle));
  $('face').textContent=p.speed.toFixed(2)+'×';
  $('speed').setAttribute('aria-valuetext',$('face').textContent);
  $('minus').disabled=p.speed===.25;$('plus').disabled=p.speed===4;
  $('lv').textContent=p.line+' px';
  $('mv').textContent=(motion.matches?0:p.smooth)+' ms';
  $('motion').textContent=t(motion.matches?'reduced':'ms');
  $('smooth').disabled=motion.matches;
  for(const key of Object.keys(choices))pressed(key,K.code(p)===K.code(choices[key]));
  pressed('pause',paused);
  $('pauseText').textContent=t(paused?'resume':'pause');
  $('picon').setAttribute('d',paused?'M6 4l13 8-13 8Z':'M8 5v14m8-14v14');
  $('step').disabled=paused;
  $('status').textContent=t(paused?'paused':'live');
  $('status').classList.toggle('paused',paused);
  $('hint').textContent=t(paused?'pausedHint':'hint');
}
function setProfile(next){
  engine.stop();p={...next};tune();
}
function add(tag,value,parent=$('copy'),cls=''){
  const el=document.createElement(tag);el.textContent=value;el.className=cls;parent.append(el);return el;
}
function article(keep=false){
  engine.stop();
  const y=track.scrollTop,inside=$('inside')?.scrollTop||0,outer=active===track;
  $('copy').replaceChildren();
  $('vista').hidden=sample==='custom'||sample==='nested';
  for(const key of ['short','long','nested','custom'])pressed(key,key===sample);
  if(sample==='custom'){
    add('div',t('sample'),$('copy'),'tag');add('h3',t('ownTitle'));add('p',own,$('copy'),'literal');
  }else{
    add('div',t('tag'),$('copy'),'tag');add('h3',t(sample+'Title'));
    if(sample==='nested'){
      add('strong',t('inner'));
      const box=add('div','');box.id='inside';box.tabIndex=0;box.role='region';box.setAttribute('aria-label',t('inner'));
      for(let i=1;i<=4;i++)add('p',t('read'+i),box);
      box.onscroll=()=>{active=box;position()};
      if(keep)box.scrollTop=inside;
    }
    const [start,end]=sample==='nested'?[5,9]:[1,sample==='short'?5:9];
    for(let i=start;i<=end;i++)add('p',t('read'+i));
  }
  track.scrollTop=keep?y:0;
  if(!keep)last=null;
  active=keep&&!outer&&$('inside')?$('inside'):track;
  meters();
}
function translate(){
  document.documentElement.lang=lang;document.title='LXScrollKestrel · '+t('title');
  document.querySelectorAll('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.lang===lang));
  pressed('en',lang==='en');pressed('zh',lang==='zh-CN');
  document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
  document.querySelectorAll('[data-a]').forEach(n=>n.setAttribute('aria-label',t(n.dataset.a)));
  $('codeError').textContent=t('bad');
  $('textError').textContent=message?t(message):'';
  article(true);tune();
}
for(const id of ['en','zh'])$(id).onclick=()=>{
  lang=id==='en'?'en':'zh-CN';
  try{localStorage.setItem('lxsk.lang',lang)}catch{}
  translate();
};
for(const dialog of document.querySelectorAll('dialog')){
  const group=document.createElement('div');group.className='langs';
  for(const id of ['en','zh']){
    const button=$(id).cloneNode(true);button.removeAttribute('id');button.dataset.lang=button.lang;
    button.onclick=()=>$(id).onclick();group.append(button);
  }
  dialog.append(group);
}
window.addEventListener('storage',e=>{
  if(e.key==='lxsk.lang'){lang=K.locale(e.newValue);translate()}
});
motion.addEventListener('change',tune);
for(const key of Object.keys(choices))$(key).onclick=()=>setProfile(choices[key]);
for(const k of ['speed','line','smooth'])$(k).oninput=()=>setProfile({...p,[k]:Number($(k).value)});
$('minus').onclick=()=>setProfile({...p,speed:p.speed-.25});
$('plus').onclick=()=>setProfile({...p,speed:p.speed+.25});
$('pause').onclick=()=>{engine.stop();paused=!paused;tune()};
$('reset').onclick=()=>{paused=false;setProfile(K.defaults);home()};
function home(){
  engine.stop();track.scrollTop=0;if($('inside'))$('inside').scrollTop=0;
  active=track;last=null;meters();
}
$('home').onclick=home;
$('step').onclick=()=>{
  const mode=Number($('unit').value);
  const n=$('inside')||track;
  if(n.scrollTop>=n.scrollHeight-n.clientHeight-1){engine.stop();n.scrollTop=0}
  engine.move(n,mode===0?80:1,mode,p);
};
for(const key of ['short','long','nested'])$(key).onclick=()=>{sample=key;article()};
$('install').onclick=()=>$('guide').showModal();
for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close();
$('share').onclick=()=>{
  $('codeError').hidden=true;$('code').value=K.code(p);$('preset').showModal();$('code').select();
};
$('selectCode').onclick=()=>{$('code').focus();$('code').select()};
$('apply').onclick=()=>{
  const value=K.parse($('code').value);
  if(!value){$('codeError').hidden=false;$('code').focus();return}
  setProfile(value);$('preset').close();
};
$('code').onkeydown=e=>{if(e.key==='Enter')$('apply').click()};
function notice(key=''){
  message=key;$('textError').textContent=key?t(key):'';$('textError').hidden=!key;
  $('browse').disabled=$('draft').disabled=$('useText').disabled=key==='reading';
}
$('custom').onclick=()=>{notice();$('text').showModal()};
$('browse').onclick=()=>$('textFile').click();
let readId=0;
$('text').onclose=()=>{readId++};
$('textFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(!/\.txt$/i.test(file.name)||file.size>100000){notice('badFile');return}
  const ticket=++readId;
  notice('reading');
  try{
    const content=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(ticket!==readId)return;
    if(content.includes('\0'))throw Error('binary');
    $('draft').value=content;notice();
  }catch{if(ticket===readId)notice('badFile')}
};
$('useText').onclick=()=>{
  const value=$('draft').value;
  if(!value.trim()){notice('empty');return}
  own=value;sample='custom';$('text').close();article();
};
translate();
