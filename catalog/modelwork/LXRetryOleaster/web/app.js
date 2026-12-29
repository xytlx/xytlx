const $=id=>document.getElementById(id);
const dialog=document.querySelector('dialog'), storageKey='LXRetryOleaster.language';
const keys=['A','B'];
let lang='en',data=sample(),isSample=true,tab='events',selected='A';
let result,problem,step=Infinity,timer,noticeTimer,lastFocus;
try{if(localStorage.getItem(storageKey)==='zh-CN')lang='zh-CN'}catch{}
function sample(){
  const A={timeoutMs:1200,retries:2,mode:'exponential',backoffMs:300,rateLimitMs:800,budgetMs:9000,
    rules:{timeout:'retry',rate_limit:'retry',server:'retry',network:'retry',auth:'stop',invalid:'switch'}};
  const B=structuredClone(A);
  B.retries=0;B.mode='fixed';B.rules.rate_limit='switch';B.rules.network='switch';
  return {models:[
    {name:'Orion Pro',events:[{outcome:'rate_limit',ms:420,retryAfterMs:900},
      {outcome:'server',ms:560},{outcome:'ok',ms:2200}]},
    {name:'Lyra Mini',events:[{outcome:'network',ms:360},{outcome:'ok',ms:690}]},
    {name:'Vega Core',events:[{outcome:'ok',ms:1080}]}
  ],A,B};
}
const t=(key,args={})=>messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>args[k]);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v.toLocaleString('en-US');
const icons={
  search:'M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17h.1',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  open:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
  example:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  events:'M4 5h16v5H4zM4 14h16v5H4zM7 7.5h.3M7 16.5h.3',
  policies:'M4 7h4m4 0h8M4 17h9m4 0h3M8 4h4v6H8zM13 14h4v6h-4z',
  step:'M5 5l10 7-10 7zM19 5v14',back:'M19 5 9 12l10 7zM5 5v14',
  finish:'M2 6l8 6-8 6zM11 6l7 6-7 6zM22 5v14',
  run:'M6 4l13 8-13 8z',pause:'M8 5v14M16 5v14',
  next:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',
  delete:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7',
  close:'M6 6l12 12m0-12L6 18',plus:'M12 4v16M4 12h16',
  success:'M4 12l5 5 11-11',alert:'M12 3 2 21h20zM12 9v5m0 3h.1',
  timeline:'M2 12h5l3-9 4 18 3-9h5',log:'M4 4h16v16H4zM4 9h16M9 9v11M4 14h16',
  retry:'M5 8a8 8 0 1 1-1 7m1-12v6h6',switch:'M3 7h16l-4-4m4 14H3l4 4',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  offline:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h5'
};
const ico=k=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
const btn=(id,content,cls='',attr='')=>`<button type="button" id="${id}" class="${cls}" ${attr}>${content}</button>`;
const small=(id,k,title,disabled=false)=>btn(id,ico(k),'mini',`title="${title}" aria-label="${title}" ${disabled?'disabled':''}`);
const tool=(id,k=id,cls='')=>btn(id,ico(k)+t(id),cls);
const option=(list,value)=>list.map(v=>`<option value="${v}" ${v===value?'selected':''}>${t(v)}</option>`).join('');
const field=(id,path,label)=>`id="${id}" data-path="${path}" aria-label="${label}"`;
const number=(id,path,value,label)=>`<input ${field(id,path,label)} type="text" inputmode="numeric" maxlength="12" autocomplete="off" value="${esc(value)}">`;
const select=(id,path,list,value,label)=>`<select ${field(id,path,label)}>${option(list,value)}</select>`;
function render(){
  document.documentElement.lang=lang;
  document.title='LXRetryOleaster · '+t('page');
  document.querySelector('header').innerHTML=`<a class="skip" href="#results">${t('go')}</a><div class="wrap top">
    <div class="brand"><span aria-hidden="true">${logo}</span>LXRetryOleaster</div>
    <span class="offline">${ico('offline')}${t('offline')}</span><span class="spacer"></span>
    ${btn('search',ico('search')+t('search')+'<kbd>Alt /</kbd>','quiet')}
    ${tool('help','help','quiet')}
    <div class="seg" role="group" aria-label="${t('language')}">
      ${btn('en','English','',`aria-pressed="${lang==='en'}"`)}
      ${btn('zh','简体中文','',`aria-pressed="${lang!=='en'}"`)}
    </div>${tool('export')}</div>`;
  document.querySelector('main').innerHTML=`<div class="wrap">
    <div class="bar"><h1>${t('page')}</h1><span id="sample"></span><div class="spacer"></div>
    <div id="controls"></div></div>
    <div class="work">
      <section class="editor">
        <div class="tabs">${['events','policies'].map(k=>btn(k,ico(k)+t(k),'',`aria-pressed="${tab===k}"`)).join('')}</div>
        <div id="inputs"></div>
        <div class="foot">${tool('open','open','quiet')}${tool('example','example','quiet')}</div>
      </section>
      <section id="results" tabindex="-1"></section>
    </div><div class="privacy">${ico('offline')}${t('privacy')}</div>
  </div>`;
  editor();paint();
}
function editor(){
  $('inputs').innerHTML=tab==='events'?`<p class="hint">${t('intro')}</p>
    ${data.models.map((m,i)=>`<section class="model">
      <div class="modelHead"><b>${String(i+1).padStart(2,'0')}</b>
        <input ${field('name'+i,`models.${i}.name`,t('name')+' '+(i+1))} autocomplete="off" value="${esc(m.name)}">
        ${small('up'+i,'up',t('up')+' '+(i+1),!i)}
        ${small('down'+i,'down',t('down')+' '+(i+1),i===data.models.length-1)}
        ${small('delete'+i,'delete',t('delete')+' '+(i+1))}
      </div>
      <div class="eventRow labels"><span>${t('outcome')}</span><span>${t('ms')}</span><span>${t('retryAfter')}</span></div>
      ${m.events.map((e,j)=>{
        const path=`models.${i}.events.${j}.`,id=i+'-'+j,label=' '+(i+1)+' / '+(j+1);
        return `<div class="eventRow">
          ${select('event'+id,path+'outcome',Engine.outcomes,e.outcome,t('outcome')+label)}
          ${number('ms'+id,path+'ms',e.ms,t('ms')+label)}
          ${e.outcome==='rate_limit'?number('after'+id,path+'retryAfterMs',e.retryAfterMs??0,t('retryAfter')+label):'<span class="na" aria-hidden="true">—</span>'}
          ${small('remove'+id,'close',t('remove')+label,m.events.length===1)}</div>`;
      }).join('')}
      ${m.events.length<21?btn('addEvent'+i,ico('plus')+t('addEvent'),'link'):''}
    </section>`).join('')}
    ${data.models.length<12?btn('addModel',ico('plus')+t('addModel'),'add'):''}`:
    `<p class="hint">${t('policyHelp')}</p><div class="policies">
    <div class="pair titles"><span></span>${keys.map(k=>`<b>${t('policy')} ${k}</b>`).join('')}</div>
    ${['timeoutMs','retries','mode','backoffMs','rateLimitMs','budgetMs','rules',...Engine.errors].map(prop=>{
      if(prop==='rules')return `<h3>${t('rules')}</h3>`;
      const rule=Engine.errors.includes(prop);
      return `<div class="pair"><span>${t(prop)}</span>`+keys.map(k=>{
        const id=k+'-'+prop,path=k+'.'+(rule?'rules.':'')+prop,label=t(prop)+' '+k;
        return rule?select(id,path,Engine.actions,data[k].rules[prop],label):
          prop==='mode'?select(id,path,['fixed','exponential'],data[k].mode,label):
          number(id,path,data[k][prop],label);
      }).join('')+'</div>';
    }).join('')}</div><p class="hint">${t('ruleHelp')}</p>`;
}
const maxSteps=()=>Math.max(result.A.attempts,result.B.attempts);
const done=()=>step>=maxSteps();
function slice(k){
  const r=result[k];
  if(step>=r.attempts)return r;
  const timeline=r.timeline.slice(0,step);
  return {status:'running',attempts:step,elapsedMs:timeline.at(-1).endMs,timeline,
    waitMs:timeline.reduce((v,row)=>v+row.waitMs,0)};
}
function tickScale(end){
  const unit=10**Math.floor(Math.log10(Math.max(1,end)/5));
  const tick=[1,1.2,1.5,2,2.5,3,4,5,6,8,10].map(m=>Math.max(1,Math.round(unit*m))).find(n=>n*5>=end);
  return tick||Math.ceil(end/5);
}
const badge=status=>`<span class="status ${status}">${ico(status==='success'?'success':status==='running'?'clock':'alert')}${t(status)}</span>`;
function lane(k,r,scale){
  const width=v=>v/scale*100+'%';
  const code=lang==='zh-CN'?{rate_limit:'限流',server:'5xx',ok:'成功',network:'网络',auth:'鉴权',invalid:'4xx',cutoff:'截止',timeout:'超时'}:{rate_limit:'429',server:'5xx',ok:'OK',network:'NET',auth:'AUTH',invalid:'4xx',cutoff:'…',timeout:'T/O'};
  const title=row=>esc(`${row.model} · ${t(row.outcome)} · ${row.durationMs} ms · ${t('waiting')} ${row.waitMs} ms`);
  return `<div class="lane"><div class="laneTitle">
    <span class="letter ${k}">${k}</span><b>${t('policy')} ${k}</b>${badge(r.status)}
    <span class="spacer"></span><span class="meta">${r.attempts} ${t(r.attempts===1?'attempt':'attempts')}<i></i>${fmt(r.waitMs)} ms ${t('wait')}</span>
    <strong>${fmt(r.elapsedMs)} <small>ms</small></strong>
    </div><div class="track" aria-hidden="true">${r.timeline.map((row,i)=>{
      const wait=fmt(row.waitMs);
      return `<span title="${title(row)}" data-index="${k}${i}" class="block ${row.outcome==='ok'?'good':'request'}" style="left:${width(row.startMs)};width:${width(row.durationMs)}"><span class="barText">${code[row.outcome]}</span></span>
        ${row.waitMs?`<span title="${title(row)}" data-index="${k}${i}" class="block wait" style="left:${width(row.startMs+row.durationMs)};width:${width(row.waitMs)}"><span class="barText ${wait.length>6?'long':wait.length>4?'medium':''}">${wait}</span></span>`:''}`;
    }).join('')}<span class="endLine" style="left:${width(r.elapsedMs)}"></span></div>
    ${r.status==='incomplete'?`<p>${esc(t('missing',{name:r.model,i:r.missingAttempt}))}</p>`:''}</div>`;
}
function summary(A,B){
  if(!done())return t('partial',{i:step,total:maxSteps()});
  const ms=fmt(Math.abs(A.elapsedMs-B.elapsedMs));
  if(A.status!=='success'||B.status!=='success')return t('gap',{ms});
  if(A.elapsedMs===B.elapsedMs)return t('equals');
  const key=B.elapsedMs<A.elapsedMs?'B':'A';
  const diff=key==='B'?B.attempts-A.attempts:A.attempts-B.attempts;
  return t('faster',{key,ms})+'<i></i>'+t(diff===0?'same':diff===-1?'oneLess':diff===1?'oneMore':diff<0?'fewer':'more',{i:Math.abs(diff)});
}
function chart(){
  const A=slice('A'),B=slice('B');
  const tick=tickScale(Math.max(result.A.elapsedMs,result.B.elapsedMs));
  return `<section class="chart">
    <div class="chartHead"><h2>${ico('timeline')}${t('timeline')}</h2><div class="legend">
      ${['request','waiting','success'].map((k,i)=>`<span><b class="${['request','wait','good'][i]}"></b>${t(k)}</span>`).join('')}
    </div></div>
    <div class="plot"><div class="ruler">${Array.from({length:6},(_,i)=>`<span>${fmt(i*tick)}${i===5?' ms':''}</span>`).join('')}</div>
      ${lane('A',A,tick*5)}${lane('B',B,tick*5)}
    </div>
    <div class="summary" role="status">${ico(done()?'clock':'step')}${summary(A,B)}</div>
    </section>`;
}
function log(){
  const r=slice(selected);
  return `<section class="ledger"><div class="logHead"><h2>${ico('log')}${t('log')}</h2>
    <div class="seg">${keys.map(k=>btn('show'+k,t('policy')+' '+k,'',`aria-pressed="${selected===k}"`)).join('')}</div></div>
    <div class="scroll"><table id="log" aria-label="${t('policy')} ${selected} · ${t('timeUnit')}"><thead><tr><th>#</th>${['model','outcome','start','duration','delay','end','action'].map(k=>`<th>${t(k)}</th>`).join('')}</tr></thead>
    <tbody>${r.timeline.map((row,i)=>`<tr data-index="${selected}${i}">
      <td>${btn('row'+i,String(i+1).padStart(2,'0'),'row',`aria-label="${t('details')} ${i+1}"`)}</td>
      <td><bdi>${esc(row.model)}</bdi></td><td><span class="out ${row.outcome}">${t(row.outcome)}</span></td>
      ${[row.startMs,row.durationMs,row.waitMs,row.endMs].map(n=>`<td>${fmt(n)}</td>`).join('')}
      <td><span class="decision ${row.action}">${ico(icons[row.action]?row.action:'alert')}${t(row.action)}</span></td></tr>`).join('')}</tbody></table></div>
      <div class="logFoot">${t('timeUnit')}<span class="spacer"></span>${r.attempts} ${t(r.attempts===1?'attempt':'attempts')}</div>
    </section>`;
}
function locate(){
  return problem?.field.replace(/^\$\./,'').replace(/\[(\d+)\]/g,'.$1');
}
function paint(){
  problem=null;result=null;
  document.querySelectorAll('[aria-invalid]').forEach(e=>e.removeAttribute('aria-invalid'));
  if(data.models.length){
    try{result=Engine.compare(data)}catch(e){
      if(!(e instanceof Engine.InputError))throw e;
      problem=e;document.querySelector(`[data-path="${locate()}"]`)?.setAttribute('aria-invalid','true');
    }
  }
  $('sample').textContent=t(isSample?'sample':'custom');
  $('export').disabled=!result;
  $('controls').innerHTML=small('back','back',t('back'),!result||step<=1||maxSteps()<2)+
    tool('step')+small('finish','finish',t('finish'),!result||done())+
    (timer?tool('pause','pause','primary'):!result||done()?tool('run','run','primary'):tool('resume','run','primary'));
  $('step').disabled=!result;
  if($('run'))$('run').disabled=!result;
  $('results').innerHTML=result?chart()+log():problem?`<div id="problem" role="alert" class="message">
    ${ico('alert')}<h2>${t('fix')}</h2><p>${esc(lang==='en'?problem.message:problem.zh)}</p>
    <p>${t('recover')}</p>${btn('locate',t('path'))}</div>`:
    `<div id="empty" class="message">${ico('events')}<p>${t('empty')}</p></div>`;
  if(result&&!done()){
    const el=document.querySelector('.scroll');el.scrollTop=el.scrollHeight;
  }
}
function stop(){
  clearInterval(timer);timer=null;
}
function start(restart){
  stop();
  if(restart)step=1;
  if(!done())timer=setInterval(()=>{
    step++;
    if(done())stop();
    const focus=document.activeElement.id;
    paint();
    if(focus==='pause')$(timer?'pause':'run').focus({preventScroll:true});
  },950);
  paint();$(timer?'pause':'run').focus({preventScroll:true});
}
function change(rebuild=true,example=false){
  stop();step=Infinity;isSample=example;
  if(rebuild)editor();
  paint();
}
function notice(message){
  clearTimeout(noticeTimer);$('note').textContent=message;
  noticeTimer=setTimeout(()=>$('note').textContent='',3500);
}
function language(value){
  lang=value;$('note').textContent='';
  try{localStorage.setItem(storageKey,lang)}catch{notice(t('session'))}
  const x=scrollX,y=scrollY,scroll=document.querySelector('.scroll')?.scrollTop||0;
  render();window.scrollTo(x,y);
  if(document.querySelector('.scroll'))document.querySelector('.scroll').scrollTop=scroll;
  $(lang==='en'?'en':'zh').focus({preventScroll:true});
}
function switchTab(k){
  tab=k;
  for(const id of ['events','policies'])$(id).setAttribute('aria-pressed',String(id===k));
  editor();paint();
}
function show(title,content){
  if(timer){stop();paint()}
  lastFocus=document.activeElement;
  dialog.innerHTML=`<div class="dialogHead"><h2 id="dialogTitle">${title}</h2>${small('close','close',t('close'))}</div>${content}`;
  dialog.showModal();
}
function confirmChange(text,onConfirm){
  show(t('confirm'),`<p>${text}</p><div class="actions">${btn('cancel',t('cancel'))}${btn('confirm',t('confirm'),'primary')}</div>`);
  $('confirm').onclick=()=>{dialog.close();onConfirm()};
}
function inspect(k,i){
  const row=result[k].timeline[i];
  const fields=[['source',t(row.source)+' · '+fmt(row.sourceMs)+' ms'],
    ['observed',t(row.outcome)+' · '+fmt(row.durationMs)+' ms'],
    ['planned',fmt(row.plannedWaitMs)+' ms'],['waiting',fmt(row.waitMs)+' ms'],
    ['action',t(row.action)],['end',fmt(row.endMs)+' ms']];
  show(`${t('policy')} ${k} · ${t('log')} ${i+1}`,`<p><b>${esc(row.model)}</b> · ${t('substep',{i:row.attempt})}</p>
    <dl>${fields.map(([name,v])=>`<dt>${t(name)}</dt><dd>${v}</dd>`).join('')}</dl>`);
}
function csv(){
  const quote=v=>'"'+String(v).replace(/"/g,'""')+'"';
  const columns=Object.keys(result.A.timeline[0]);
  const lines=[['policy',...columns].join(',')];
  for(const k of keys)for(const row of result[k].timeline){
    const cells=columns.map(c=>c==='model'&&/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(row[c])?"'"+row[c]:row[c]);
    lines.push([k,...cells.map(quote)].join(','));
  }
  return '\uFEFF'+lines.join('\r\n')+'\r\n';
}
function save(id){
  const ext=id==='saveCsv'?'csv':'json';
  const name=id==='savePlan'?'scenario':id==='saveResult'?'results':'schedule';
  const body=ext==='csv'?csv():JSON.stringify(id==='savePlan'?data:result,null,2)+'\n';
  const url=URL.createObjectURL(new Blob([body],{type:ext==='csv'?'text/csv;charset=utf-8':'application/json'}));
  const a=document.createElement('a');
  a.href=url;a.download=`LXRetryOleaster-${name}.${ext}`;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);dialog.close();
}
function openImport(){
  show(t('open'),`<p>${t('importInfo')}</p>
    ${btn('choose',ico('open')+t('choose'))}<input id="upload" hidden type="file" accept=".json,application/json">
    <textarea id="json" spellcheck="false" aria-label="JSON" maxlength="262144"></textarea>
    <p id="importError" role="alert"></p><div class="actions">${btn('cancel',t('cancel'))}${btn('apply',t('apply'),'primary')}</div>`);
  $('choose').onclick=()=>$('upload').click();
  $('upload').onchange=async e=>{
    const f=e.target.files[0];
    if(!f)return;
    const text=$('json'),error=$('importError'),apply=$('apply'),choose=$('choose');
    if(f.size>262144){error.textContent=t('big');return}
    apply.disabled=choose.disabled=text.disabled=true;
    error.textContent=t('loading');
    try{
      text.value=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      error.textContent='';
    }catch{error.textContent=t('readFail')}
    apply.disabled=choose.disabled=text.disabled=false;
  };
  $('apply').onclick=()=>{
    try{
      const raw=$('json').value;
      if(new TextEncoder().encode(raw).length>262144){$('importError').textContent=t('big');return}
      const parsed=JSON.parse(raw);
      Engine.check(parsed);
      data=parsed;dialog.close();tab='events';selected='A';step=Infinity;isSample=false;render();
    }catch(e){
      $('importError').textContent=e instanceof Engine.InputError?(lang==='en'?e.message:e.zh):t('bad');
    }
  };
}
function find(){
  show(t('search'),`<input id="find" aria-label="${t('search')}" autocomplete="off">
    <p>${t('focus')}</p><div id="matches"></div>`);
  const list=[...document.querySelectorAll('header button,main button')].filter(b=>!b.disabled&&b.id!=='search');
  function refresh(){
    const term=$('find').value.trim().toLowerCase();
    const matches=list.map(b=>[b,b.getAttribute('aria-label')||b.textContent]).filter(([,v])=>v.toLowerCase().includes(term));
    $('matches').innerHTML=matches.map(([,v],i)=>btn('match'+i,esc(v),'found')).join('')||t('noMatch');
    matches.forEach(([b],i)=>$('match'+i).onclick=()=>{dialog.close();b.focus()});
  }
  $('find').oninput=refresh;
  $('find').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('match0')?.click()}};
  refresh();$('find').focus();
}
dialog.addEventListener('cancel',()=>{const el=lastFocus;requestAnimationFrame(()=>el?.focus())});
document.addEventListener('keydown',e=>{
  if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!dialog.open){
    e.preventDefault();find();
  }
});
document.addEventListener('input',e=>{
  const el=e.target,path=el.dataset.path;
  if(!path)return;
  const parts=path.split('.'),key=parts.pop(),obj=parts.reduce((v,k)=>v[k],data);
  obj[key]=el.inputMode==='numeric'&&/^\d+$/.test(el.value)?Number(el.value):el.value;
  if(key==='outcome'){
    if(el.value==='rate_limit')obj.retryAfterMs=0;else delete obj.retryAfterMs;
    change();$(el.id).focus();
  }else change(false);
});
document.addEventListener('click',e=>{
  const hit=e.target.closest('[data-index]');
  if(hit&&result){
    const value=hit.dataset.index;inspect(value[0],Number(value.slice(1)));return;
  }
  const id=e.target.closest('button')?.id;
  if(!id)return;
  if(id==='en'||id==='zh'){language(id==='zh'?'zh-CN':'en');return}
  if(id==='events'||id==='policies'){switchTab(id);return}
  if(id==='close'||id==='cancel'){dialog.close();return}
  if(id==='search'){find();return}
  if(id==='open'){openImport();return}
  if(id==='help'){
    show(t('help'),['guide1','guide2','guide3','guide4','privacy'].map(k=>`<p>${t(k)}</p>`).join(''));return;
  }
  if(id==='export'){
    show(t('export'),`<p>${t('saveInfo')}</p>`+['savePlan','saveResult','saveCsv'].map((k,i)=>
      btn(k,ico('file')+t(k)+`<b>${i===2?'CSV':'JSON'}</b>`,'found')).join(''));return;
  }
  if(id.startsWith('save')){save(id);return}
  if(id==='example'){
    confirmChange(t('replace'),()=>{data=sample();isSample=true;tab='events';selected='A';step=Infinity;render()});return;
  }
  if(id==='locate'){
    switchTab(locate().startsWith('models')?'events':'policies');
    document.querySelector('[aria-invalid]')?.focus();return;
  }
  if(id==='run'||id==='resume'){start(id==='run');return}
  if(['back','pause','step','finish'].includes(id)){
    stop();
    if(id==='step')step=done()?1:step+1;
    if(id==='back')step=Math.min(step,maxSteps())-1;
    if(id==='finish')step=Infinity;
    paint();
    ($(id)&&!$(id).disabled?$(id):$('resume')||$('step')).focus({preventScroll:true});
    return;
  }
  if(id==='showA'||id==='showB'){
    selected=id.slice(-1);paint();$(id).focus({preventScroll:true});return;
  }
  const models=data.models;
  const fresh=()=>({ms:500,outcome:'ok'});
  if(id==='addModel'){
    let i=models.length+1;
    while(models.some(m=>m.name==='Model '+i))i++;
    models.push({name:'Model '+i,events:[fresh()]});change();const input=$('name'+(models.length-1));input.focus();input.select();return;
  }
  const match=id.match(/^(remove|delete|up|down|addEvent)(\d+)(?:-(\d+))?$/);
  if(!match)return;
  const action=match[1],i=Number(match[2]),j=Number(match[3]),events=models[i].events;
  if(action==='delete'||action==='remove'){
    confirmChange(t(action==='delete'?'removeModel':'removeEvent'),()=>{
      if(action==='delete')models.splice(i,1);else events.splice(j,1);
      change();($('name'+Math.min(i,models.length-1))||$('addModel')).focus({preventScroll:true});
    });
  }else if(action==='addEvent'){
    events.push(fresh());change();$('event'+i+'-'+(events.length-1)).focus();
  }else{
    const to=i+(action==='up'?-1:1);
    [models[i],models[to]]=[models[to],models[i]];change();$('name'+to).focus();
  }
});
render();
