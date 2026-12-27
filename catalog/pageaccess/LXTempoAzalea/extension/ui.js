'use strict';
function AzaleaUI(dispatch) {
  const $ = id=>document.getElementById(id);
  const key = 'LXTempoAzalea.lang';
  let lang='en', state={disabled:true,reason:'loading'}, pressed=false, dirty=false;
  try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
  const t = k=>words[lang][k];
  const fmt = n=> Number.isFinite(n) ? (Number.isInteger(n*100) ? n.toFixed(2) : String(+n.toFixed(5))) : '—';
  const send=(op,value)=>dispatch(op,value);
  const ticks=[];
  const point=(i,r)=>{
    const angle=(i/80-0.5)*Math.PI;
    return [150+Math.sin(angle)*r,137-Math.cos(angle)*r];
  };
  function draw(tag,attrs) {
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    $('dial').append(el);
    return el;
  }
  for (let i=0;i<=80;i++) {
    const major=i%20===0, mid=i%5===0;
    const [x1,y1]=point(i,major?109:mid?115:121),[x2,y2]=point(i,131);
    ticks.push(draw('line',{x1,y1,x2,y2,'stroke-width':major?3:mid?2.2:1.6}));
    if (major){
      const [x,y]=point(i,94);
      draw('text',{x,y:y+4,'text-anchor':'middle'}).textContent=['.25','.5','1','2','4'][i/20];
    }
  }
  const hand=draw('circle',{r:5.5});
  const preset=[...document.querySelectorAll('[data-rate]')];
  function show(next) {
    state=next;
    const {rate,original,disabled,back,pitch,reason}=state;
    const active=back!=null;
    const level=Math.max(0,Math.min(80,40+20*Math.log2(rate||1)));
    $('actual').textContent=rate!=null?fmt(rate)+'×':'—';
    $('original').textContent=original!=null?fmt(original)+'×':'';
    $('scale').value=Math.round((rate||1)*100);
    $('scale').setAttribute('aria-valuetext',$('actual').textContent);
    if (!dirty && !active && rate!=null) $('custom').value=String(+rate.toFixed(2));
    $('pitch').checked=!!pitch;
    $('pitch').title=pitch==null?t('noPitch'):'';
    $('hold').setAttribute('aria-pressed',String(active));
    $('holdLabel').textContent=t(active?'release':'hold');
    $('readLabel').textContent=t('actual');
    $('dial').parentElement.classList.toggle('held',active);
    for(const el of document.querySelectorAll('.desk button,.desk input,.desk select')){
      el.disabled=!!disabled || (active && el.id!=='hold') || (el.id==='pitch' && pitch==null);
    }
    preset.forEach(btn=>btn.setAttribute('aria-pressed',String(+btn.dataset.rate===rate)));
    ticks.forEach((tick,i)=>tick.setAttribute('class',rate!=null&&i<=level?'lit':''));
    const [cx,cy]=point(level,131);
    hand.setAttribute('cx',cx); hand.setAttribute('cy',cy);
    $('message').classList.toggle('warn',!['applied','ready','restored','resetDone','loading','pitchDone','holding'].includes(reason));
    $('message').textContent=t(reason).replace('{rate}',fmt(back??rate));
  }
  function translate() {
    document.documentElement.lang=lang;
    for(const el of document.querySelectorAll('[data-i18n]')){
      el.textContent=t(el.dataset.i18n).replace('{n}',el.dataset.num||'');
    }
    for(const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label',t(el.dataset.label));
    $('en').setAttribute('aria-pressed',String(lang==='en'));
    $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
    show(state);
    document.dispatchEvent(new Event('azalea-language'));
  }
  for(const [id,l] of [['en','en'],['zh','zh-CN']]) $(id).onclick=()=>{
    lang=l;
    try {localStorage.setItem(key,l)} catch {}
    translate();
  };
  window.addEventListener('storage',e=>{
    if(e.key===key){lang=e.newValue==='zh-CN'?'zh-CN':'en';translate()}
  });
  const tune=(op,v)=>{dirty=false;send(op,v)};
  $('custom').oninput=()=>{dirty=true};
  $('tune').onsubmit=e=>{
    e.preventDefault();
    const value=AzaleaCore.parse($('custom').value);
    if(value===null) show({...state,reason:'invalid'});
    else tune('set',value);
  };
  $('reset').onclick=()=>tune('reset');
  $('minus').onclick=()=>tune('step',-1);
  $('plus').onclick=()=>tune('step',1);
  $('scale').oninput=e=>tune('set',Number(e.target.value)/100);
  $('pitch').onchange=e=>send('pitch',e.target.checked);
  for (const btn of preset) btn.onclick=()=>tune('set',+btn.dataset.rate);
  const hold=$('hold');
  function start(){
    if(!pressed && !state.disabled){pressed=true;send('hold',+$('boost').value)}
  }
  function end(){
    if(pressed){pressed=false;send('release')}
  }
  hold.onpointerdown=e=>{
    if(e.button!==0 || !e.isPrimary) return;
    hold.setPointerCapture(e.pointerId);
    start();
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])hold.addEventListener(event,end);
  hold.onkeydown=e=>{
    if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)start()}
    if(e.key==='Escape')end();
  };
  hold.onkeyup=e=>{if([' ','Enter'].includes(e.key))end()};
  window.addEventListener('blur',end);
  window.addEventListener('pagehide',end);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)end()});
  translate();
  return {show,translate,send,t,end};
}
