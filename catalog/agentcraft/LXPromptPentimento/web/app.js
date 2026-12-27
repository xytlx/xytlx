'use strict';
const $=sel=>document.querySelector(sel);
const key='LXPromptPentimento.language';
let lang='en',book=example(),sample=true,dirty=false,busy=false;
let left=3,right=4,current=1,mode='compare',highlights=true,diffAnswers=false,review=null,modal=null;
let notice='',failure=false,timeout;
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
const t=k=>words[lang][k];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const pad=id=>String(id).padStart(2,'0');
const ver=id=>'v'+pad(id);
const rev=id=>book.revisions[id-1];
const record=()=>book.cases[current-1];
const answer=id=>record()?.answers.find(x=>x.version===id)?.text;
const report=()=>left?Ledger.run('compare',{book,a:left,b:right}):null;
const icons={
  plus:'M12 5v14M5 12h14',open:'M3 18V5h7l2 3h9v3M3 19l3-8h16l-3 8Z',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  book:'M5 19V6q0-2 2-2h12v16H7q-4-1 0-4h12M10 4v7l2-2 2 2V4',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2',
  history:'M3 5v5h5M4 9a9 9 0 1 1 0 7m8-9v5l3 2',
  edit:'m4 16 12-12q2-2 4 0t0 4L8 20l-5 1ZM14 6l4 4',
  check:'m4 12 5 5L20 6',compare:'M3 5h7v14H3ZM14 5h7v14h-7Z',
  details:'M5 3h10l4 4v14H5Zm4 6h4m-4 4h6m-6 4h6',
  results:'M4 20V10m8 10V4m8 16v-7',
  blind:'M12 3v17m-5 1h10M3 6h18M6 6l-4 9h8ZM18 6l-4 9h8Z',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  arrow:'M4 12h16m-6-6 6 6-6 6',back:'M20 12H4m6-6-6 6 6 6'
};
const icon=k=>icons[k]?`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`:'';
const btn=(id,label,k='',cls='',attrs='')=>`<button type="button" id="${id}" class="${cls}" ${attrs}>${icon(k)}${label}</button>`;
const pressed=on=>`aria-pressed="${!!on}"`;
const langs=(dialog=false)=>`<div class="languages">${btn(dialog?'modalEn':'en','English','','',pressed(lang==='en')+' lang="en"')}${btn(dialog?'modalZh':'zh','简体中文','','',pressed(lang==='zh-CN')+' lang="zh-CN"')}</div>`;
const badge=id=>`<span class="badge ${book.kept===id?'pin':rev(id).frozen?'frozen':'draft'}">${t(book.kept===id?'pin':rev(id).frozen?'frozen':'draft')}</span>`;
const announce=(k='',bad=false)=>{
  clearTimeout(timeout);notice=k;failure=bad;
  $('#feedback').textContent=k?t(k):'';
  $('#feedback').className=bad?'error':'';
  if (k && !bad && k!=='loading') timeout=setTimeout(()=>announce(),3300);
};
const errors={empty:'blank',history:'historyError',limit:'limit',reference:'reference',text:'text'};
function render(focus='') {
  document.documentElement.lang=lang;
  $('#file').setAttribute('aria-label',t('open'));
  document.title='LXPromptPentimento — '+(lang==='en'?'Prompt notebook':'提示词版本试验簿');
  $('#files').innerHTML=`<a class="skip" href="#stage">${t('skip')}</a>`+(review?'':
    btn('fresh',t('fresh'),'plus')+btn('open',t('open'),'open')+btn('sample',t('sample'),'book')+btn('export',t('export'),'download','outline'));
  $('#prefs').innerHTML=btn('help',t('help'),'help')+langs();
  const data=report();
  $('#desk').className=review?'review':'';
  $('#desk').innerHTML=review?judge(data):sidebar()+`<main id="stage" tabindex="-1">
    <div class="row major"><div class="row title"><h1>${esc(book.title)}</h1><span class="sample">${t(sample?'demo':'own')}</span></div>
    ${btn('blind',t('blind'),'blind','primary')}</div>
    <nav>${['compare','details','results'].map(k=>btn(k,t(k),k,'',pressed(k===mode))).join('')}</nav>
    ${mode==='compare'?comparison(data):mode==='details'?details():results(data)}
    </main>`;
  if(modal) renderDialog();
  if(notice) announce(notice,failure);
  if(focus) document.getElementById(focus)?.focus({preventScroll:true});
  const active=$('.revision[aria-pressed=true]');
  if(active && $('.line').scrollHeight>$('.line').clientHeight) $('.line').scrollTop=active.offsetTop-65;
}
function engraving(){
  const petals=Array.from({length:32},(_,i)=>`<ellipse cx="0" cy="-49" rx="42" ry="103" transform="rotate(${i*11.25})"/>`).join('');
  return `<svg aria-hidden="true" class="print" viewBox="0 0 290 198" fill="none" stroke="currentColor" stroke-width=".85">
    <g transform="translate(209 166) rotate(8)">${petals}<circle r="130"/><circle r="134"/></g></svg>`;
}
function sidebar(){
  return `<aside><div class="row railHead"><h2>${t('history')}</h2><span>${pad(book.revisions.length)}</span></div>
    ${btn('add',t('add'),'plus','cream')}
    <div class="line">${[...book.revisions].reverse().map(r=>btn('r'+r.id,
      `<span class="row"><b>${ver(r.id)}</b>${badge(r.id)}</span><strong>${esc(r.title)}</strong>${r.source?`<small>${t('restored')} ${ver(r.source)}</small>`:''}`,
      '','revision',pressed(r.id===right))).join('')}</div>
    <div class="railFoot">${engraving()}<div>${icon('lock')}${t('local')}</div><p>${t('saveHint')}</p></div>
    </aside>`;
}
function select(side,id) {
  return `<label class="select"><span>${t(side)}</span><select id="${side}">
    ${book.revisions.map(r=>`<option value="${r.id}" ${r.id===id?'selected':''}>${ver(r.id)} · ${esc(r.title)}</option>`).join('')}</select></label>`;
}
function paint(parts,index,active=highlights) {
  const tag=index?'ins':'del';
  return parts.filter(p=>p[0]!== (index?'-':'+')).map(([type,text])=>
    !active || type==='='?esc(text):`<${tag}>${esc(text)}</${tag}>`).join('');
}
function comparison(data){
  const ids=left?[left,right]:[right];
  const c=data?.cases[current-1];
  return `<section>
    <div class="row sectionHead"><h2>${t('prompt')}</h2>
    ${left?`<label class="toggle"><input type="checkbox" id="highlight" ${highlights?'checked':''}>${t('changes')}</label>`:''}</div>
    <div class="paper split">${ids.map((id,i)=>`<div class="page">
      <div class="row selectRow">${select(i?'target':'base',id)}${badge(id)}</div>
      <div class="mono scroll" tabindex="0">${data?paint(data.promptDiff,i):esc(rev(id).prompt)}</div></div>`).join('')}</div>
    ${!left?`<p class="hint">${t('one')}</p>`:''}
    </section>
    <section>
      <div class="row sectionHead"><h2>${t('cases')}</h2>${data?progress(data.summary):''}${btn('addCase',t('addCase'),'plus','outline')}</div>
      ${record()?`${caseNav(data)}
      <div class="paper"><div class="input"><b>${t('input')}</b><div>${esc(record().input)}</div></div>
      <div class="split">${ids.map((id,i)=>`<div class="page answer">
       <div class="row"><strong>${ver(id)} · ${t('answer')}</strong>
       ${btn(i?'editB':'editA',t(answer(id)?'edit':'newAnswer'),'edit','minor')}</div>
       <div class="copy">${answer(id)?(c?.diff && diffAnswers?paint(c.diff,i,true):esc(answer(id))):`<em>${t('empty')}</em>`}</div>
      </div>`).join('')}</div>
      ${c?.vote?`<div class="verdict">${chosen(c.vote)} ${esc(c.vote.reason)}</div>`:''}</div>`:`<p class="hint">${t('noTest')}</p>`}
    </section>`;
}
function chosen(v){return v.winner?`${t('winner')} · ${ver(v.winner)}`:t('tie');}
function progress(s) {
  return `<div class="progress"><span>${s.paired}/${s.total} ${t('paired')}</span>
    <span>${s.judged}/${s.total} ${t('judged')}</span></div>`;
}
function caseNav(data) {
  return `<div class="track" aria-label="${t('cases')}" role="group">${book.cases.map(c=>{
    const pair=data?.cases[c.id-1],status=pair?.vote?'judged':pair?.diff?'pending':'missing';
    return btn('case'+c.id,pad(c.id),status==='judged'?'check':'',status,
      pressed(c.id===current)+` aria-label="${t('case')} ${c.id}, ${t(status)}"`);
  }).join('')}${data?.cases[current-1]?.diff?`<label class="toggle"><input type="checkbox" id="diffAnswers" ${diffAnswers?'checked':''}>${t('diffAnswers')}</label>`:''}</div>`;
}
function details(){
  const r=rev(right);
  return `<section><div class="row sectionHead"><h2>${t('version')}</h2>${btn('txt',t('txt'),'download','outline')}</div>
    <div class="paper detail"><div class="row"><h3>${ver(right)} · ${esc(r.title)}</h3>${badge(right)}</div>
    <p>${r.parent?t('from')+' '+ver(r.parent):''} ${r.source?' · '+t('restored')+' '+ver(r.source):''}</p>
    <div class="mono">${esc(r.prompt)}</div>
    <div class="row actions">${book.kept===right?'':btn('publish',t('publish'),'check','primary')}
    ${r.frozen?'':btn('freeze',t('freeze'),'lock','outline')}${btn('restore',t('restore'),'history','outline')}</div></div>
    <p class="hint">${t('publishHelp')} ${t('freezeHelp')}</p></section>`;
}
function results(data){
  if (!data) return `<p class="hint">${t('one')}</p>`;
  const s=data.summary;
  return `<section><div class="row sectionHead"><h2>${ver(left)} / ${ver(right)}</h2>${progress(s)}</div>
    <div id="scores" class="paper"><div class="row scores">
    ${[[ver(left),s.winsA],[t('ties'),s.ties],[ver(right),s.winsB]].map(([name,num],i)=>
      `<div>${name} <b>${num}</b> ${i!==1?t('wins'):''}</div>`).join('')}</div>
      <div class="bar">${[s.winsA,s.ties,s.winsB].map(n=>`<i style="flex:${n}"></i>`).join('')}</div>
      ${data.cases.map(c=>`<div class="result"><strong>${pad(c.id)}</strong>
      <div>${esc(c.input)}${c.vote?.reason?`<p>${t('why')} · ${esc(c.vote.reason)}</p>`:''}</div>
      <b>${c.vote?chosen(c.vote):t(c.diff?'pending':'missing')}</b>
      ${btn('show'+c.id,t('show'),'arrow','minor',`aria-label="${t('show')} ${pad(c.id)}"`)}</div>`).join('')}</div>
    ${s.paired?'':`<p class="hint">${t('noPair')}</p>`}</section>`;
}
function begin(id) {
  const random=crypto.getRandomValues(new Uint8Array(1))[0];
  review={ids:random%2?[left,right]:[right,left],revealed:false,reason:''};
  current=id;
}
function judge(data){
  const {ids,revealed}=review, c=data.cases[current-1],v=c.vote;
  const pending=data.cases.find(x=>x.diff&&!x.vote);
  return `<main id="stage" tabindex="-1">
    <div class="row major"><div class="row title"><h1>${t('blind')}</h1><span class="sample">${t('case')} ${pad(current)}</span></div>
    ${btn('exit',t('exit'),'back','outline')}</div>
    <div class="row trial">${progress(data.summary)}<div class="meter">${data.cases.map(x=>`<i class="${x.vote?'done':!x.diff?'absent':''} ${x.id===current?'now':''}"></i>`).join('')}</div></div>
    <div class="paper">
    <div class="input"><b>${t('input')}</b><div>${esc(c.input)}</div></div>
    <div class="split">${ids.map((id,i)=>`<div class="page blindAnswer ${revealed && id===v.winner?'picked':''}">
    <div class="row"><h2>${t('answer')} ${i?'B':'A'}</h2>${revealed?`<strong>${ver(id)} · ${esc(rev(id).title)}</strong>`:''}</div>
    <div class="copy">${esc(answer(id))}</div>
    ${revealed&&id===v.winner?`<strong>${icon('check')} ${t('winner')}</strong>`:''}</div>`).join('')}</div></div>
    ${revealed?`<section id="reveal" tabindex="-1"><div class="row"><h2>${icon('blind')} ${t('reviewed')}</h2>
       <strong>${chosen(v)}</strong></div><p>${t('why')} · ${esc(v.reason)||'—'}</p>
       <div class="row">${btn('repeat',t('repeat'),'history','outline')}
       ${pending?btn('next',t('next'),'arrow','primary'):btn('results',t('results'),'results','primary')}</div></section>`:
      `<p class="hint">${t('blindNote')}</p>
      <label>${t('reason')}<textarea id="reason" rows="2">${esc(review.reason)}</textarea></label>
      <div class="row choices">${btn('chooseA',t('choose')+' A','check','primary')}
      ${btn('tie',t('tie'),'blind','outline')}${btn('chooseB',t('choose')+' B','check','primary')}</div>`}
    </main>`;
}

function openForm(kind,version) {
  modal={kind,version,values:{},error:''};
  if (kind==='add') modal.values.prompt=rev(right).prompt;
  if (kind==='answer') modal.values.answer=answer(version)??'';
  renderDialog();
  $('dialog').showModal();
  $('dialog input,dialog textarea,#cancel')?.focus();
}
function renderDialog(){
  const {kind,values,version,error}=modal;
  const field=(name,rows)=>`<label>${t(name)}${rows?
    `<textarea id="${name}" rows="${rows}" required></textarea>`:`<input id="${name}" required>`}</label>`;
  let content='';
  if (kind==='help') content=['help1','help2','help3','limits','note'].map(k=>`<p>${t(k)}</p>`).join('');
  if (kind==='fresh') content=field('title');
  if (kind==='add') content=`<p>${t('from')} ${ver(right)} · ${t('newHint')}</p>`;
  if (kind==='restore') content=`<p>${ver(right)} · ${t('restoreHelp')}</p>`;
  if (['fresh','add','restore'].includes(kind)) content+=field('titleVersion');
  if (['fresh','add'].includes(kind)) content+=field('prompt',6);
  if (kind==='addCase') content=field('input',5);
  if (kind==='answer') content=`<p>${esc(record().input)}</p>${field('answer',5)}
    ${answer(version)?`<p>${t('replaceHint')}</p>`:''}`;
  $('form').innerHTML=`<div class="row"><h2 id="modalTitle">${t(kind)} ${version?ver(version):''}</h2>${langs(true)}</div>
    ${content}<div id="formError" role="alert">${error?t(error):''}</div>
    <div class="row actions">${btn('cancel',t(kind==='help'?'close':'cancel'),'','outline')}
    ${kind==='help'?'':`<button id="save" class="primary" type="submit">${t('save')}</button>`}</div>`;
  for(const el of document.querySelectorAll('dialog input,dialog textarea')) el.value=values[el.id]??'';
}
function reset(data,isSample){
  book=data;sample=isSample;dirty=false;
  right=book.revisions.length;left=rev(right).parent;current=1;mode='compare';review=null;
}
function edit(op,fields){
  book=Ledger.run(op,{book,...fields}).book;
  dirty=true;
  announce('saved');
}
const replaceOK=()=>!dirty || confirm(t('discard'));
$('form').addEventListener('submit',e=>{
  e.preventDefault();
  if(modal.kind==='help') return;
  const {kind,version,values}=modal;
  const {title,titleVersion,prompt,input}=values;
  try {
    for(const el of document.querySelectorAll('dialog input,dialog textarea')){
      if(!el.value.trim()){el.focus();throw Error('empty');}
    }
    if(kind==='fresh'){
      const data=Ledger.run('create',{title,titleVersion,prompt}).book;
      if(!replaceOK()) return;
      reset(data,false);dirty=true;announce('saved');
    } else if(kind==='add' || kind==='restore'){
      const copy=kind==='restore';
      edit(copy?'restore':'revise',copy?{version:right,titleVersion}:{parent:right,titleVersion,prompt});
      left=right;right=book.revisions.length;mode='compare';
    } else if(kind==='addCase'){
      edit('add_case',{input});current=book.cases.length;
    } else if(kind==='answer'){
      if(answer(version) && answer(version)!==values.answer && !confirm(t('changed'))) return;
      edit('answer',{version,caseId:current,text:values.answer,replace:true});
    }
    $('dialog').close();modal=null;
    render(kind==='answer'||kind==='addCase'?'case'+current:'stage');
  } catch(err){
    modal.error=errors[err.message]||'invalid';
    $('#formError').textContent=t(modal.error);
  }
});
$('dialog').addEventListener('cancel',()=>{modal=null;});
document.addEventListener('input',e=>{
  if(modal) modal.values[e.target.id]=e.target.value;
  if(review && e.target.id==='reason') review.reason=e.target.value;
});
function download(data,name,type){
  const a=document.createElement('a');
  const url=URL.createObjectURL(new Blob([data],{type}));
  a.href=url;a.download='LXPromptPentimento-'+name;
  a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  announce('sent');
}
$('#file').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file || busy) return;
  busy=true;announce('loading');
  try {
    if(file.size>2*Ledger.limit) throw Error('limit');
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
    const validated=Ledger.run('validate',{book:data}).book;
    if(!replaceOK()){announce();return;}
    reset(validated,validated.sample===true);render('stage');announce('opened');
  } catch(err) {announce(errors[err.message]||'invalid',true);}
  finally {busy=false;}
});
document.addEventListener('change',e=>{
  const {id,value,checked}=e.target;
  if(id==='highlight') highlights=checked;
  else if(id==='diffAnswers') diffAnswers=checked;
  else if(id==='base' || id==='target') {
    const v=Number(value);
    if(id==='base'){ if(v===right) right=left;left=v; }
    else { if(v===left) left=right;right=v; }
  } else return;
  render(id);
});
window.addEventListener('beforeunload',e=>{
  if(dirty || modal && Object.keys(modal.values).length || review?.reason && !review.revealed) {
    e.preventDefault();e.returnValue=true;
  }
});
document.addEventListener('click',e=>{
  const id=e.target.closest('button')?.id;
  if(!id || id==='save') return;
  if(busy) return announce('busy');
  announce();
  try {
    if(['en','zh','modalZh','modalEn'].includes(id)){
      lang=id==='zh'||id==='modalZh'?'zh-CN':'en';
      try{localStorage.setItem(key,lang);}catch{announce('session');}
      render(id);return;
    }
    if(id==='cancel'){$('dialog').close();modal=null;return;}
    if(['fresh','add','addCase','restore','help'].includes(id)) return openForm(id);
    if(id==='editA' || id==='editB') return openForm('answer',id==='editA'?left||right:right);
    if(id==='open') return $('#file').click();
    if(id==='export'){download(JSON.stringify(book),'book.json','application/json');dirty=false;return;}
    if(id==='txt') return download(rev(right).prompt,ver(right)+'.txt','text/plain;charset=utf-8');
    if(id==='sample'){
      if(!replaceOK()) return;
      reset(example(),true);
    }
    if(id==='publish' || id==='freeze') edit(id,{version:right});
    if(/^r\d+$/.test(id)){right=Number(id.slice(1));left=rev(right).parent || (right===1&&book.revisions.length>1?2:null);}
    if(['compare','details','results'].includes(id)){mode=id;review=null;}
    if(/^(case|show)\d+$/.test(id)){mode='compare';current=Number(id.slice(4));}
    if(id==='blind' || id==='next' || id==='repeat'){
      const data=report();
      if(!data?.summary.paired) return announce(left?'noPair':'one',true);
      const c=data.cases[current-1];
      const next=id!=='next' && c?.diff?c:data.cases.find(x=>x.diff&&!x.vote) || data.cases.find(x=>x.diff);
      begin(next.id);
    }
    if(id==='chooseA' || id==='chooseB' || id==='tie'){
      if(report().cases[current-1].vote && !confirm(t('revote'))) return;
      edit('vote',{a:left,b:right,caseId:current,winner:id==='tie'?0:review.ids[id==='chooseA'?0:1],
        reason:review.reason,replace:true});
      review.revealed=true;announce();
    }
    if(id==='exit') {review=null;mode='compare';}
    render(review?(review.revealed?'reveal':'stage'):/^(case|r)\d+$/.test(id)||mode===id?id:'stage');
    if(['next','repeat','blind','exit','results','sample'].includes(id)) window.scrollTo(0,0);
  } catch(err){announce(errors[err.message]||'invalid',true);}
});
render();
