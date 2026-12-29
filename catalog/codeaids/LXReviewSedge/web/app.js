'use strict';
(() => {
const $ = id=>document.getElementById(id);
const esc = v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const paths={
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17h.01',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',import:'M12 15V3M7 8l5-5 5 5M4 14v6h16v-6',
  sample:'M3 10a9 9 0 1 1 1 7M3 4v6h6',append:'M4 12h16M12 4v16',
  rules:'M3 7h4m5 0h9M3 17h9m5 0h4M7 5h5v4H7ZM12 15h5v4h-5Z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  rounds:'M4 5h16v4H4Zm0 10h16v4H4Zm4-6v6',coverage:'M4 3h10l5 5v13H4ZM14 3v6h5M8 15l2 2 5-5',
  plan:'M4 12h15M14 6l6 6-6 6',split:'M3 12h4c5 0 4-6 8-6h6m-4-4 4 4-4 4M7 12c5 0 4 6 8 6h6m-4-4 4 4-4 4',
  merge:'M3 5h3c4 0 5 7 10 7h5M3 19h3c4 0 5-7 10-7m1-4 4 4-4 4',
  keep:'M4 12l5 5L20 6',exclude:'M5 5l14 14M5 19 19 5',reset:'M5 12h14',
  pending:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 8v4l3 2',
  undo:'M4 10h10a6 6 0 0 1 0 12M9 5l-5 5 5 5',
  proof:'M5 3h14v18H5ZM9 8h6m-6 4h6m-6 4h3',
  overlap:'M3 4h11v11H3Zm7 6h11v11H10Z',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-5 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 12 22 2',
  arrow:'M6 18 18 6M7 6h11v11',right:'M9 6l6 6-6 6'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const pad=n=>String(n).padStart(2,'0');
const pref='LXReviewSedge.lang';
let lang='en';
try {if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN';}catch{}
const t=k=>messages[lang][k], term=k=>Sedge.term(k,lang);
const btn=(key,cls='',symbol=key,label=t(key),extra='')=>
  `<button type="button" class="${cls}" data-do="${key}" ${extra}>${symbol?icon(symbol):''}${label}</button>`;
const langs=(a,b)=>`<div class="language" role="group" aria-label="${t('chooseLang')}"><button id="${a}" lang="en" data-do="en" aria-pressed="${lang==='en'}">English</button><button id="${b}" lang="zh-CN" data-do="zh-CN" aria-pressed="${lang==='zh-CN'}">简体中文</button></div>`;
const initial=()=>({session:structuredClone(sample),demo:true,edited:false});
const blank=()=>({filter:'all',query:'',round:0,file:-1,selection:''});
let state=initial(), ui=blank(), report, history=[], dirty=false, timer, modal='', draft={}, token=0;
const current=()=>report.groups.find(g=>g.id===ui.selection);
const rank=k=>['low','medium','high','critical'].indexOf(k)+1;
const severity=k=>`<span class="severity ${k}"><i aria-hidden="true">${[1,2,3,4].map(v=>`<b class="${rank(k)>=v?'lit':''}"></b>`).join('')}</i>${term(k)}</span>`;
const tag=(k,extra='')=>`<span class="decision ${k} ${extra}">${icon(k)}${term(k)}</span>`;
const first=g=>g.occurrences[0];
const rounds=g=>[...new Set(g.occurrences.map(x=>x.round))];
const active=x=>`aria-pressed="${x}"`;
function notify(text){
  clearTimeout(timer);$('toast').textContent=text;
  timer=setTimeout(()=>$('toast').textContent='',2600);
}
function render(){
  report=Sedge.review(state.session,lang);
  document.documentElement.lang=lang;
  document.title='LXReviewSedge · '+t('ledger');
  $('local').innerHTML=`<span></span>${t('offline')}`;
  $('commands').innerHTML=btn('help','plain')+langs('en','zh')+`<span class="divider"></span>`+btn('new','plain','append')+btn('import')+btn('export','primary');
  $('titlebar').innerHTML=`<div><h1>${t('ledger')}</h1>${btn('sample','source','sample',
    state.demo?t(state.edited?'mixed':'sampleTag'):t('sample'),`title="${t('sample')}"`)}${state.demo?'':`<span class="note">${t('userTag')}</span>`}</div>
    <div class="actions">${history.length?btn('undo','plain'):''}${btn('rules')}${btn('append','dark')}</div>`;
  renderRail();
  const {next,gaps}=report;
  $('plan').className=next.reason==='goals'?'done':'';
  $('plan').innerHTML=`<div class="plantext"><span class="planSymbol">${icon(next.reason==='goals'?'keep':'target')}</span>
    <strong>${next.stop?term(next.reason):t('next')+' '+pad(next.round)}</strong>
    <span>${t('missing')} <b>${gaps.coverage}</b></span><span>${t('short')} <b>${gaps.distinct}</b></span></div>
    ${btn('plan','plain forward',null,t('view')+icon('plan'))}`;
  $('toolbar').innerHTML=`<div class="tabs"><h2>${t('report')} <span id="total"></span></h2>${['all','overlap','excluded'].map(key=>
    btn(key,'tab',null,t(key),active(ui.filter===key))).join('')}</div>
    <label class="search">${icon('search')}<input type="search" maxlength="300" id="search" aria-label="${t('search')}" placeholder="${t('search')}"></label>`;
  $('search').value=ui.query;
  $('search').oninput=e=>{ui.query=e.target.value;renderRows();};
  renderRows();
}
function renderRail(){
  const {timeline,visits,next,goals,covered}=report;
  $('rail').innerHTML=`<div class="railhead"><h2>${t('rounds')}</h2><b>${timeline.length} / ${goals.maxRounds}</b></div>
    <div class="track">${timeline.map((r,i)=>btn('round','round',null,
      `<span class="num">${pad(i+1)}</span><span><strong>${esc(r.name)}</strong><small>${r.reviewed} ${t('files')}<em>·</em>${r.added} ${t('added')}</small></span>`,
      `data-i="${i+1}" ${active(ui.round===i+1)}`)).join('')||`<p>${t('emptyRounds')}</p>`}
      ${next.stop?'':btn('route','route',null,`<span class="num">${pad(next.round)}</span><strong>${t('next')}</strong>${icon('arrow')}`)}</div>
    <div class="railhead lower"><h2>${t('coverage')}</h2><b>${covered} / ${visits.length}</b></div>
    <div class="heat" aria-hidden="true">${visits.map(v=>`<i class="hits${Math.min(v.rounds.length,2)}"></i>`).join('')}</div>
    <div class="filelist">${visits.map((v,i)=>btn('file','file',null,`<span>${esc(v.file)}</span>${v.rounds.length?
      `<span class="dots" aria-hidden="true">${timeline.slice(-6).map((_,j)=>`<i class="${v.rounds.includes(Math.max(0,timeline.length-6)+j+1)?'hit':''}"></i>`).join('')}</span>`:
      `<small>${t('remaining')}</small>`}`,`data-i="${i}" ${active(ui.file===i)} title="${esc(v.file)} · ${t('round')} ${v.rounds.join(', ')||'—'}" aria-label="${esc(v.file)} · ${v.rounds.length?t('round')+' '+v.rounds.join(', '):t('remaining')}"`)).join('')}</div>`;
}
function renderRows(){
  const q=ui.query.toLowerCase().trim();
  const shown=report.groups.filter(g=>(ui.filter==='all'||(ui.filter==='overlap'?g.overlap:g.status==='exclude'))&&
    g.occurrences.some(f=>(!ui.round||f.round===ui.round)&&(ui.file<0||f.file===state.session.files[ui.file])&&
    (!q||[f.summary,f.rule,f.evidence,f.file,f.id].some(v=>v.toLowerCase().includes(q)))));
  if(!shown.some(g=>g.id===ui.selection))ui.selection=shown[0]?.id||'';
  $('total').textContent=shown.length;
  $('records').innerHTML=`${ui.round||ui.file>=0?btn('clear','clear','exclude',t('showAll')+' · '+esc(ui.round?report.timeline[ui.round-1].name:state.session.files[ui.file])):''}
    <div class="colnames columns">${['summary','severity','round','status'].map(k=>`<span>${t(k)}</span>`).join('')}</div>
    <div class="rows">${shown.map(g=>{
      const f=first(g);
      return btn('select','record columns'+(g.id===ui.selection?' selected':''),null,
      `<span class="subject"><strong>${esc(f.summary)}${g.overlap?`<span class="warn" title="${t('overlap')}">${icon('overlap')}</span>`:''}</strong>
      <code>${esc(Sedge.location(f))}</code></span>${severity(g.severity)}
      <span class="badges">${rounds(g).map(n=>`<span>R${n}</span>`).join('')}</span>${tag(g.status)}`,
      `data-id="${g.id}" ${active(g.id===ui.selection)}`);
    }).join('')||`<div class="empty">${t(report.groups.length?'empty':'noData')}${report.groups.length?btn('clear','','',t('showAll')):''}</div>`}</div>`;
  const g=current();
  $('evidence').innerHTML=!g?'':`<div class="bar"><h2>${t('proof')} <span>${g.occurrences.length}</span></h2>
    <div class="actions">${report.groups.length>1?btn('merge','plain'):''}
    ${g.status!=='pending'?btn('reset','plain'):''}${g.status!=='exclude'?btn('exclude'):''}${g.status!=='keep'?btn('keep','accent'):''}</div></div>
    <div class="proofs">${g.occurrences.map(f=>`<article class="proof"><div class="proofhead"><strong>${t('round')} ${pad(f.round)}</strong>${severity(f.severity)}
      ${g.occurrences.length>1?btn('split','plain','split',t('split'),`data-id="${f.id}"`):''}</div>
      <code>${esc(Sedge.location(f))} <em>·</em> ${esc(f.rule)} <em>·</em> ${esc(f.id)}</code>
      ${f.summary!==first(g).summary?`<strong>${esc(f.summary)}</strong>`:''}<p>${esc(f.evidence)}</p></article>`).join('')}</div>`;
}

function planContent(){
  const {goals,covered,distinct,timeline,quiet,next,uncovered}=report;
  const stats=[['goalC',covered,goals.coverage],['goalD',distinct,goals.distinct],
    ['goalR',timeline.length,goals.maxRounds],['goalQ',quiet,goals.quiet]];
  return `<div class="callout"><b>${term(next.reason)}${next.stop?'':' · '+t('round')+' '+pad(next.round)}</b>
    <p>${t(next.stop?'stopped':uncovered.length?'more':'second')}</p></div>
    ${stats.map(([k,v,max])=>`<div class="stat"><span>${t(k)}</span><b>${v} / ${max||t('off')}</b></div>`).join('')}
    <h3>${t(next.stop?'uncovered':'nextFiles')}</h3><div class="filebox">${(next.stop?uncovered:next.files).map(f=>`<code>${esc(f)}</code>`).join('')||t('noGap')}</div>
    <p>${t('howCount')}</p>`;
}
const ruleKeys=['coverage','distinct','maxRounds','quiet'];
function rememberForm(){
  if($('inventory'))draft.inventory=$('inventory').value;
  if(!$('roundName'))return;
  draft.name=$('roundName').value;
  draft.checked=Array.from(document.querySelectorAll('input[name=reviewed]:checked'),x=>x.value);
  draft.entries=Array.from(document.querySelectorAll('.entry'),entry=>
    Object.fromEntries(Array.from(entry.querySelectorAll('[name]'),x=>[x.name,x.value])));
  draft.scroll=$('modal').scrollTop;
}
function manualForm(){
  const files=state.session.files;
  draft.entries??=[];
  const entry=(f,i)=>{
    const pick=(k,items,display)=>`<select name="${k}">${items.map((v,j)=>`<option value="${j}" ${String(j)===f[k]?'selected':''}>${esc(display(v))}</option>`).join('')}</select>`;
    const field=(k,label,kType,max)=>`<label>${t(label)}<input name="${k}" type="${kType}" ${kType==='number'?'min="1" max="10000000"':'maxlength="'+max+'"'} value="${esc(f[k]??(kType==='number'?'1':''))}"></label>`;
    return `<div class="entry"><div class="stat"><b>${t('report')} ${i+1}</b>${btn('removeFinding','plain','exclude',t('removeFinding'),`data-i="${i}"`)}</div>
    <label>${t('path')}${pick('file',files,x=>x)}</label>
    <div class="fields">${field('start','start','number')}${field('end','end','number')}
    ${field('rule','rule','text',80)}<label>${t('severity')}<select name="severity">${['low','medium','high','critical'].map(k=>
      `<option value="${k}" ${f.severity===k?'selected':''}>${term(k)}</option>`).join('')}</select></label></div>
    ${field('summary','title','text',300)}
    <label>${t('detail')}<textarea name="evidence" maxlength="2000" rows="3">${esc(f.evidence||'')}</textarea></label></div>`;
  };
  return `<p>${t('manualHint')}</p><label>${t('roundName')}<input id="roundName" type="text" maxlength="80" value="${esc(draft.name??(t('round')+' '+pad(report.timeline.length+1)))}"></label>
    <fieldset><legend>${t('reviewed')}</legend><div class="checks">${files.map((v,i)=>
    `<label><input type="checkbox" name="reviewed" value="${i}" ${draft.checked?.includes(String(i))?'checked':''}>${esc(v)}</label>`).join('')}</div></fieldset>
    ${draft.entries.map(entry).join('')}${btn('moreFinding','','append')}`;
}
function enterRound(){
  rememberForm();
  const {files,rounds}=state.session;
  const used=new Set(rounds.flatMap(r=>r.findings.map(f=>f.id)));
  let seq=0;
  const included=new Set(draft.checked.map(i=>files[+i]));
  const findings=draft.entries.map(f=>{
    let id;
    do{id='item'+(++seq);}while(used.has(id));
    const file=files[+f.file];
    included.add(file);
    return {...f,file,id,start:Number(f.start),end:Number(f.end)};
  });
  if(!included.size||findings.some(f=>!f.summary.trim()||!f.rule.trim()||!f.evidence.trim()||f.end<f.start||f.start<1))throw new Error(t('checkForm'));
  const round={name:draft.name,reviewed:files.filter(f=>included.has(f)),findings};
  change({...state.session,rounds:[...rounds,round]},'appended',blank());
}
function contents(){
  if(modal==='new')return `<p>${t('newHint')}</p><label>${t('inventory')}<textarea rows="7" id="inventory" spellcheck="false" placeholder="src/editor.ts&#10;src/summary.ts">${esc(draft.inventory||'')}</textarea></label>`;
  if(modal==='manual')return manualForm();
  if(modal==='plan')return planContent();
  if(modal==='rules')return `<p>${t('howStop')}</p><div class="fields">${ruleKeys.map((k,i)=>
    `<label>${t(k+'Input')}<input type="number" id="${k}" min="${i%2?0:1}" max="${[state.session.files.length,600,50,50][i]}" value="${esc(draft[k]??report.goals[k])}"></label>`).join('')}</div><p>${t('howCount')}</p>`;
  if(modal==='merge'){
    const g=current();
    const related=h=>h.occurrences.some(x=>g.occurrences.some(y=>x.file===y.file&&x.start<=y.end&&y.start<=x.end));
    const others=report.groups.filter(x=>x!==g).map(h=>({h,near:related(h)})).sort((a,b)=>b.near-a.near);
    return `<div class="callout">${t('current')}<br><b>${esc(first(g).summary)}</b></div><p>${t('mergeHint')}</p>${others.map(({h,near})=>
      `<label class="option"><input type="radio" name="target" value="${h.id}" ${draft.id===h.id?'checked':''}><span><b>${esc(first(h).summary)}</b>
      <code>${esc(Sedge.location(first(h)))} · ${term(h.status)} ${near?' · '+t('overlap'):''}</code></span></label>`).join('')}`;
  }
  if(modal==='export')return `<p>${t('exportHint')}</p>${['json','md','raw'].map(k=>
    btn(k,'download',null,`<span><b>${t(k)}</b><small>${t(k+'Help')}</small></span>${icon('export')}`)).join('')}`;
  if(modal==='sample'||modal==='replace')return `<p>${t('replaceHint')}</p>`;
  if(modal==='help')return ['guideOne','guideTwo','guideThree','guideFour'].map((k,i)=>`<p><b>${pad(i+1)} · </b>${t(k)}</p>`).join('')+`<p>LXReviewSedge 0.1.1 · MIT</p>`;
  return `<p>${t(modal==='import'?'loadHint':'addHint')}</p>
    ${modal==='append'?`${state.demo?`<p class="callout">${t('sampleWarning')}</p>`:''}<details><summary>${t('inventory')}</summary><div class="filebox">${state.session.files.map(f=>`<code>${esc(f)}</code>`).join('')}</div></details>`:''}
    <div class="inputtools">${modal==='append'?btn('manual','dark','proof'):''}${btn('choose','','import')}${btn('template','plain','proof')}</div>
    <input type="file" id="picker" accept=".json,application/json" hidden>
    <label>${t('paste')}<textarea spellcheck="false" id="payload" rows="10"></textarea></label>`;
}
function show(kind,keep=false){
  modal=kind;
  if(!keep){draft={};$('modal').scrollTop=0;}
  token++;notify('');
  const label={new:'create',manual:'append',rules:'save',append:'append',merge:'merge',import:'open',replace:'replaceNow',sample:'replaceNow'}[kind];
  const title={merge:'mergeTitle',sample:'restoreSample'}[kind]||kind;
  $('dialogBody').innerHTML=`<div class="dlghead"><h2 id="dlgTitle">${t(title)}</h2>
    ${langs('dlgEn','dlgZh')}${btn('cancel','plain close','exclude','',`aria-label="${t('close')}"`)}</div>
    <div class="dlgcontent">${contents()}</div>
    <div id="problem" role="alert"></div>
    ${label?`<div class="foot">${btn('back','plain',null,t('cancel'))}${btn('apply','primary',null,t(label))}</div>`:''}`;
  if($('payload')){
    $('payload').value=draft.text||'';
    $('picker').onchange=readFile;
  }
  if(!$('modal').open)$('modal').showModal();
  else $('dialogBody').querySelector('button').focus({preventScroll:true});
  $('modal').scrollTop=draft.scroll||0;
}
function close(){
  token++;modal='';draft={};
  $('modal').close();$('dialogBody').textContent='';
}
$('modal').oncancel=e=>{e.preventDefault();close();};
function switchLang(value,save){
  const focused=document.activeElement.id;
  const pos=window.scrollY;
  const scrolls=['.rows','.filelist','.track'].map(selector=>[selector,document.querySelector(selector)?.scrollTop]);
  if(modal){
    rememberForm();
    if($('payload'))draft.text=$('payload').value;
    if(modal==='rules')for(const k of ruleKeys)draft[k]=$(k).value;
    if(modal==='merge')draft.id=document.querySelector('input[name=target]:checked')?.value;
  }
  lang=value;
  if(save)try{localStorage.setItem(pref,value);}catch{}
  notify('');render();
  for(const [selector,y] of scrolls)if(y)document.querySelector(selector).scrollTop=y;
  if(modal)show(modal,true);
  $(focused)?.focus({preventScroll:true});window.scrollTo(0,pos);
}
window.addEventListener('storage',e=>{
  if(e.key===pref)switchLang(e.newValue==='zh-CN'?'zh-CN':'en',false);
});
const mb=1024*1024;
const bytes=s=>new TextEncoder().encode(s).length;
function validateSize(s){
  if(bytes(JSON.stringify(s))>mb)throw new Error(t('oversize'));
  return Sedge.review(s,lang);
}
function parse(){
  const raw=$('payload').value;
  if(bytes(raw)>8*mb)throw new Error(t('oversize'));
  let data;
  try{data=JSON.parse(raw);}catch{throw new Error(t('invalid'));}
  const wrapped=modal==='import'&&data?.format==='LXReviewSedge/1';
  if(!wrapped&&bytes(raw)>mb)throw new Error(t('oversize'));
  const value=modal==='append'?{...state.session,rounds:[...state.session.rounds,data]}:wrapped?data.session:data;
  validateSize(value);
  return {session:value,demo:wrapped&&data.sample===true,edited:false};
}
async function readFile(e){
  const file=e.target.files[0];
  if(!file)return;
  const event=++token;
  const apply=document.querySelector('[data-do=apply]');
  apply.disabled=true;$('problem').textContent=t('busy');
  try{
    if(file.size>8*mb)throw new Error();
    const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(event===token){$('payload').value=value;$('problem').textContent='';}
  }catch{if(event===token)$('problem').textContent=t(file.size>8*mb?'oversize':'readError');}
  finally{if(event===token){apply.disabled=false;e.target.value='';}}
}
function template(){
  const file=state.session.files[0];
  const v=modal==='import'?{files:['view.js','notes.md'],rounds:[
    {name:'Layout',reviewed:['view.js'],findings:[{id:'f1',file:'view.js',start:5,end:7,rule:'LABEL',summary:'Label clipped',severity:'low',evidence:'The final word is missing.'}]}]}:
    {name:t('newRound')+' '+(report.timeline.length+1),reviewed:[report.next.files[0]||file],findings:[]};
  if(!$('payload').value.trim()||window.confirm(t('replaceDraft')))$('payload').value=JSON.stringify(v,null,2);
}
function apply(){
  if(modal==='manual')return enterRound();
  if(modal==='new'){
    rememberForm();
    const files=draft.inventory.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
    const next={session:{files,rounds:[]},demo:false,edited:false};
    validateSize(next.session);
    if(dirty){draft.next=next;draft.from='new';show('replace',true);}
    else load(next);
  }else if(modal==='rules'){
    const goals=Object.fromEntries(ruleKeys.map(k=>[k,$(k).valueAsNumber]));
    change({...state.session,goals},'saved');
  }else if(modal==='import'){
    const next=parse();
    if(dirty){draft.next=next;draft.text=$('payload').value;show('replace',true);}
    else load(next);
  }else if(modal==='append'){
    const next=parse();
    change(next.session,'appended',blank());
  }else if(modal==='merge'){
    const other=report.groups.find(g=>g.id===document.querySelector('input[name=target]:checked')?.value);
    if(!other)throw new Error(t('chooseTarget'));
    decide('merge',other);
  }else if(modal==='replace')load(draft.next);
  else if(modal==='sample')load(initial());
}
function load(next){
  close();state=next;ui=blank();history=[];dirty=!next.demo;render();notify(t('loaded'));
}
function change(session,message,view=ui){
  validateSize(session);
  history.push({state,ui:{...ui}});if(history.length>20)history.shift();
  state={...state,session,edited:true};ui={...view};dirty=true;
  close();render();notify(t(message));
}
function decide(action,other){
  const g=current(),ids=group=>group.occurrences.map(x=>x.id);
  const affected=action==='merge'?[...ids(g),...ids(other)]:ids(g);
  const lookup=new Set(affected);
  const decisions=(state.session.decisions||[]).filter(d=>!d.ids.some(id=>lookup.has(id)));
  if(action==='split'){
    decisions.push({ids:affected.filter(id=>id!==other),status:g.status},{ids:[other],status:'pending'});
  }else decisions.push({ids:affected,status:action==='merge'||action==='reset'?'pending':action});
  const message=action==='merge'?'merged':action==='split'?'separated':'changed';
  const selection=action==='merge'?report.groups.find(x=>lookup.has(x.id)).id:action==='split'?other:g.id;
  change({...state.session,decisions},message,{...(action==='split'||action==='merge'?blank():ui),selection});
}
function download(kind){
  const json=kind!=='md';
  const data=kind==='raw'?JSON.stringify(state.session):json?JSON.stringify({format:'LXReviewSedge/1',sample:state.demo,session:state.session,report},null,2):Sedge.markdown(report,lang);
  const url=URL.createObjectURL(new Blob([data],{type:json?'application/json':'text/markdown;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=kind==='raw'?'LXReviewSedge-input.json':'LXReviewSedge.'+kind;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  if(kind==='json')dirty=false;
  close();notify(t('downloaded'));
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(!b)return;
  const {do:key,id,i}=b.dataset;
  try{
    if(['en','zh-CN'].includes(key))return switchLang(key,true);
    if(['back','cancel'].includes(key)){
      if(modal==='replace')return show(draft.from||'import',true);
      return close();
    }
    if(key==='apply')return apply();
    if(key==='route')return show('plan');
    if(key==='manual'){
      draft.text=$('payload').value;
      return show('manual',true);
    }
    if(key==='moreFinding'||key==='removeFinding'){
      rememberForm();
      if(key==='moreFinding'){
        if(draft.entries.length>=600)throw new Error(t('oversize'));
        draft.entries.push({file:draft.checked[0]||'0'});
      }else draft.entries.splice(+i,1);
      show('manual',true);
      if(key==='moreFinding')Array.from(document.querySelectorAll('.entry select[name=file]')).at(-1).focus();
      return;
    }
    if(['new','sample','import','export','help','rules','merge','plan','append'].includes(key))return show(key);
    if(key==='choose')return $('picker').click();
    if(key==='template')return template();
    if(['json','md','raw'].includes(key))return download(key);
    if(['keep','reset','exclude','split'].includes(key))return decide(key,id);
    if(key==='undo'){
      ({state,ui}=history.pop());dirty=true;notify(t('undone'));
    }
    if(['all','overlap','excluded'].includes(key))ui.filter=key;
    if(key==='clear')ui=blank();
    if(key==='round'){ui.round=ui.round===+i?0:+i;ui.file=-1;}
    if(key==='file'){ui.file=ui.file===+i?-1:+i;ui.round=0;}
    if(key==='select')ui.selection=id;
    const rows=document.querySelector('.rows'),saved=rows.scrollTop;
    const list=document.querySelector('.filelist'),track=document.querySelector('.track');
    const railPos=[list.scrollTop,track.scrollTop];
    if(key==='select'){
      renderRows();document.querySelector('.rows').scrollTop=saved;
    }else{
      render();document.querySelector('.filelist').scrollTop=railPos[0];
      document.querySelector('.track').scrollTop=railPos[1];
    }
    const selector='[data-do="'+key+'"]'+(id?'[data-id="'+id+'"]':i?'[data-i="'+i+'"]':'');
    document.querySelector(selector)?.focus({preventScroll:true});
  }catch(err){
    const message=err instanceof RangeError?t('invalid'):err.message;
    if($('problem')){$('problem').textContent=message;$('problem').scrollIntoView({block:'nearest'});}else notify(message);
  }
});
window.addEventListener('beforeunload',e=>{
  if(dirty||$('payload')?.value.trim()||$('inventory')?.value.trim()||modal==='manual'){e.preventDefault();e.returnValue=true;}
});
render();
})();
