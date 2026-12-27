'use strict';
const $=s=>document.querySelector(s);
const all=s=>Array.from(document.querySelectorAll(s));
const escapeText=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const esc=escapeText;
const json=o=>{
  const pretty=JSON.stringify(o,null,2);
  return new TextEncoder().encode(pretty).length<Sprig.limit?pretty:JSON.stringify(o);
};
const pref='LXEvalSprig.lang';
let language='en';
try{if(localStorage.getItem(pref)==='zh-CN')language='zh-CN';}catch{}
const t=key=>messages[language][key];
const drawing={
  plus:'M12 5v14M5 12h14', close:'M6 6l12 12M6 18L18 6', arrow:'M5 12h14m-6-6 6 6-6 6',
  play:'M6 4v16l14-8Z', upload:'M4 14v5h16v-5M12 15V4m-5 5 5-5 5 5',
  download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  sample:'M8 3h8M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
  guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  pass:'M5 12l4 4L19 6',fail:'M6 6l12 12M6 18L18 6',invalid:'M12 6v7m0 4v.1',
  regression:'M3 6l7 7 4-4 7 9m-7 0h7v-7',improved:'M3 18l7-7 4 4 7-9m-7 0h7v7',
  stable:'M4 9h16M4 15h16',persistent:'M3 12h18',missing:'M5 12h14',
  chevron:'M9 5l7 7-7 7',edit:'M4 16L16 4a3 3 0 0 1 4 4L8 20l-5 1zM14 6l4 4',
  bin:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  nodes:'M3 6h4v4H3zM17 6h4v4h-4zM10 15h4v4h-4zM7 8h10M12 8v7',
  lock:'M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v2',
  rows:'M4 5h16v14H4zM4 10h16M4 14h16M9 5v14',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v6h4'
};
const icon=(key,size=17)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+drawing[key]+'"/></svg>';
const marker=state=>'<span class="dot '+state+'">'+icon(state,13)+'</span>';
const btn=(id,key,symbol='',style='')=>'<button id="'+id+'" class="'+style+'">'+(symbol?icon(symbol):'')+t(key)+'</button>';
const one=(id,key,symbol)=>'<button id="'+id+'" class="quiet square" aria-label="'+t(key)+'" title="'+t(key)+'">'+icon(symbol)+'</button>';
const option=(key,label,selected)=>'<option value="'+key+'" '+(selected===key?'selected':'')+'>'+esc(label)+'</option>';
const listen=(s,fn)=>{const el=$(s);if(el)el.onclick=fn;};
const own=(obj,k)=>Object.hasOwn(obj,k);
const labelText=(s,value)=>{s.textContent=value;s.setAttribute('title',value);};
let data=structuredClone(sample),report=Sprig.evaluate(data),source='demo',dirty=false;
let index=0,side='candidate',tab='evidence',filter='all',query='',editing=false,draft=[],toastTimer;
const current=()=>report.cases[index];
const caseTitle=row=>source!=='local' && sample.cases.some(c=>c.id===row.id && c.title===row.title)?
  t('s'+(sample.cases.findIndex(c=>c.id===row.id)+1)):row.title;
function notice(msg){
  clearTimeout(toastTimer);
  $('#notice').textContent=msg;
  toastTimer=setTimeout(()=>$('#notice').textContent='',3400);
}
const message=e=>t(['limit','syntax','event','duplicate','number','shape','ruleError'].includes(e.message)?e.message:'shape');
function free(){
  if(!editing)return true;
  notice(t('pending'));
  $('#apply')?.focus();
  return false;
}
function render(){
  document.documentElement.lang=language;
  document.title='LXEvalSprig · '+t('lab');
  for(const [id,sym] of Object.entries({new:'plus',example:'sample',import:'upload',export:'download',run:'play',add:'plus',guide:'guide'}))
    $('#'+id).innerHTML=icon(sym)+t(id);
  for(const id of ['en','zh'])$('#'+id).setAttribute('aria-pressed',String((id==='zh')===(language==='zh-CN')));
  $('#lab').textContent=t('lab');
  $('#offline').innerHTML=icon('lock',15)+t('offline');
  $('#identity').innerHTML='<h1></h1>'+one('rename','rename','edit')+'<span class="source '+source+'">'+t(source)+'</span>';
  labelText($('h1'),source!=='local' && data.name===sample.name?t('orderSuite'):data.name||t('untitled'));
  listen('#rename',()=>{if(free())openDialog('rename');});
  $('#summary').setAttribute('aria-label',t('change'));
  const sm=report.summary;
  const strips=['baseline','candidate'].map((v,i)=>{
    const nodes=report.cases.map((row,n)=>{
      const label=esc(row.id+' · '+caseTitle(row)+' · '+t(v)+' · '+t(row[v].state));
      return '<button data-i="'+n+'" data-side="'+v+'" title="'+label+'" aria-label="'+label+'">'+marker(row[v].state)+'</button>';
    }).join('');
    return '<div class="strip"><strong><b class="letter '+v+'">'+(i?'B':'A')+'</b>'+t(i?'next':'base')+'</strong><div class="nodes">'+nodes+'</div><span class="sum"><b>'+sm[v]+'</b> / '+sm.total+' '+t('passed')+'</span></div>';
  }).join('');
  $('#summary').innerHTML='<div class="strips">'+strips+'</div><div class="metrics">'+
    [['regression','regressions'],['improved','improvements'],['missing','missingCases']].map(([key,label])=>
      '<button data-filter="'+key+'" aria-pressed="'+(filter===key)+'"><span class="metric '+key+'">'+icon(key==='missing'?'clock':key,21)+'</span><span><b>'+sm[key]+'</b>'+t(label)+'</span></button>').join('')+'</div>';
  all('[data-i]').forEach(b=>b.onclick=()=>selectCase(+b.dataset.i,b.dataset.side,true));
  all('[data-filter]').forEach(b=>b.onclick=()=>{
    filter=filter===b.dataset.filter?'all':b.dataset.filter;query='';renderList();syncFilters();
  });
  const extras=Object.entries(report.unmatched).filter(([,ids])=>ids.length).map(([k,ids])=>t(k)+' · '+ids.join(', '));
  $('#extra').textContent=extras.length?t('unmatched')+' — '+extras.join(' / '):'';
  $('#matrixName').innerHTML=t('matrix')+' <span class="counter">'+sm.total+'</span>';
  $('#find').innerHTML=icon('search')+'<input type="search" id="query" aria-label="'+t('search')+'" placeholder="'+t('search')+'">';
  $('#query').value=query;
  $('#query').oninput=e=>{query=e.target.value;renderRows();};
  $('#filter').setAttribute('aria-label',t('filter'));
  $('#filter').innerHTML=['all','regression','improved','missing','invalid','persistent','stable'].map(k=>option(k,t(k),filter)).join('');
  $('#filter').onchange=e=>{filter=e.target.value;renderRows();syncFilters();};
  $('#columns').innerHTML='<span>'+t('case')+'</span><span>A · '+t('base')+'</span><span>B · '+t('next')+'</span><span>'+t('change')+'</span>';
  renderRows();
  renderDetail();
}
function renderList(){
  $('#filter').value=filter;$('#query').value=query;renderRows();
}
function syncFilters(){
  all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.filter)));
}
function renderRows(){
  const state=key=>'<span class="status '+key+'">'+marker(key)+t(key)+'</span>';
  const rows=report.cases.map((row,n)=>{
    const title=caseTitle(row);
    if((filter!=='all' && filter!==row.change)||!(row.id+' '+title).toLowerCase().includes(query.toLowerCase()))return '';
    return '<button class="row" data-row="'+n+'" aria-pressed="'+(n===index)+'" title="'+esc(row.id+' · '+title)+'">'+
      '<span class="caseName"><small>'+esc(row.id)+'</small><strong>'+esc(title)+'</strong></span>'+
      state(row.baseline.state)+state(row.candidate.state)+'<span class="delta '+row.change+'">'+icon(row.change,15)+t(row.change)+'</span>'+icon('chevron',15)+'</button>';
  }).join('');
  $('#rows').innerHTML=rows||'<div class="empty">'+(report.cases.length?t('none')+btn('clear','clear','','soft'):t('emptyHint'))+'</div>';
  all('[data-row]').forEach(b=>b.onclick=()=>selectCase(+b.dataset.row,'candidate',false));
  listen('#clear',()=>{filter='all';query='';renderList();syncFilters();});
}
function selectCase(n,version,fromChart){
  if(!free())return;
  if(fromChart){filter='all';query='';}
  index=n;tab='evidence';side=version;
  renderList();syncFilters();renderDetail();
  const row=$('[data-row="'+n+'"]');
  if(row){row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});}
  if(innerWidth<1080)$('#detail').scrollIntoView({block:'start'});
}
function renderDetail(){
  const row=current();
  if(!row){
    $('#detail').innerHTML='<div class="empty">'+icon('nodes',36)+'<h2>'+t('empty')+'</h2>'+btn('start','add','plus','primary')+'</div>';
    listen('#start',()=>$('#add').click());return;
  }
  const versions=['baseline','candidate'].map((k,i)=>'<button aria-pressed="'+(side===k)+'" data-version="'+k+'">'+(i?'B':'A')+' · '+t(i?'next':'base')+'</button>').join('');
  $('#detail').innerHTML='<div class="panelhead"><h2 title="'+esc(caseTitle(row))+'">'+esc(caseTitle(row))+'</h2><div class="spacer"></div>'+
    (tab==='evidence'?'<div class="switch versions">'+versions+'</div>':one('delete','delete','bin'))+'</div>'+
    '<div class="tabs">'+['evidence','rules','events'].map(k=>'<button id="'+k+'" aria-pressed="'+(tab===k)+'">'+t(k)+(k==='rules'?'<span class="counter">'+row.rules.length+'</span>':'')+'</button>').join('')+'</div><div id="inside"></div>';
  for(const k of ['evidence','rules','events'])listen('#'+k,()=>{
    if(tab===k || !free())return;
    tab=k;renderDetail();$('#'+k).focus({preventScroll:true});
  });
  all('[data-version]').forEach(b=>b.onclick=()=>{side=b.dataset.version;renderDetail();$('[data-version="'+side+'"]').focus({preventScroll:true});});
  listen('#delete',()=>{if(free())confirmAction('delete','deleteHint',()=>{
    const copy=structuredClone(data);
    copy.cases.splice(index,1);delete copy.baseline[row.id];delete copy.candidate[row.id];
    commit(copy,0);
  });});
  if(tab==='evidence')showEvidence(row);
  else showEditor(row);
}
function pair(rule,check){
  const reason=check.reason;
  let exp,obs;
  if(reason==='required'){exp=t('anyCall');obs=t('notCalled');}
  else if(reason==='forbidden'){exp=t('notCalled');obs=check.actual;}
  else if(rule.kind==='arg'){
    exp=JSON.stringify(rule.value)+(own(rule,'tolerance')?' ± '+rule.tolerance:'');
    obs=reason==='wrongArg'?(check.actualType||JSON.stringify(check.actual)+(check.truncated?'…':'')):t(reason);
  }else if(rule.kind==='status'){exp=rule.status;obs=reason==='noStatus'?t(reason):check.actual;}
  else if(rule.kind==='order'){exp=rule.tools.join(' → ');obs=t('progress')+' '+check.actual+'/'+rule.tools.length;}
  else {exp=rule.min+' – '+rule.max;obs=check.actual;}
  return '<div class="pair"><div><span>'+t('expected')+'</span><code>'+esc(exp)+'</code></div>'+icon('arrow',20)+'<div><span>'+t('actual')+'</span><code>'+esc(obs)+'</code></div></div>';
}
function showEvidence(row){
  const run=row[side],first=run.first;
  let content='';
  if(first){
    const rule=row.rules[first.rule-1];
    const field=rule.kind==='order'?t('order'):rule.tool+(rule.path?'.'+rule.path:'');
    content='<div class="lead '+run.state+'">'+marker(run.state)+'<b>'+t(run.state==='fail'?'first':'missingCases')+'</b><span>'+(first.index>run.total?t('end'):t('index')+' '+first.index)+'</span></div>'+
      '<div class="explain">'+t(first.reason)+' <span>·</span> <code>'+esc(field)+'</code></div>'+pair(rule,first);
  }else{
    content='<div class="lead '+run.state+'">'+marker(run.state)+'<b>'+t(run.state==='pass'?'matched':run.state)+'</b></div>';
    if(run.state!=='pass')content+='<p>'+t(run.badRule?'bad':'noRun')+(run.badRule?' '+t('rule')+' '+run.badRule:'')+'</p>';
  }
  const events=run.available?data[side][row.id]:[];
  const focus=first?first.index:1;
  const start=Math.max(0,Math.min(focus-3,events.length-5));
  content+='<div class="traceHead"><h3>'+t('context')+' <span class="counter">'+events.length+'</span></h3>'+btn('view','view','arrow','quiet')+'</div>';
  const list=events.slice(start,start+5).map((e,i)=>{
    const number=start+i+1;
    const bad=number===first?.index;
    return '<li class="'+(bad?'hit '+run.state:'')+'"><span class="num">'+String(number).padStart(2,'0')+'</span><span class="pin"></span><code>'+esc(e.tool)+'</code><span class="result">'+esc(e.status??'—')+'</span>'+(bad?icon('invalid',16):'')+'</li>';
  }).join('');
  content+=list?'<ol class="trace">'+list+'</ol>':run.available?'<p>'+t('noEvents')+'</p>':'';
  $('#inside').innerHTML=content;
  listen('#view',()=>$('#events').click());
}
const types=['require','forbid','order','count','arg','status'];
const keys={require:['tool'],forbid:['tool'],order:['tools'],count:['tool','min','max'],arg:['tool','path','value','tolerance'],status:['tool','status']};
function fields(rule){
  if(!Sprig.valid(rule))return {kind:'raw',raw:json(rule)};
  const obj={kind:rule.kind};
  for(const k of keys[rule.kind]){
    obj[k]=k==='tools'?rule.tools.join('\n'):k==='value'?JSON.stringify(rule.value):String(rule[k]??'');
  }
  return obj;
}
function readFields(){
  return all('.ruleRow').map(row=>Object.fromEntries(Array.from(row.querySelectorAll('[data-field]'),el=>[el.dataset.field,el.value])));
}
function toRule(d){
  if(d.kind==='raw')return Sprig.parse(d.raw);
  const r={kind:d.kind};
  for(const key of keys[d.kind]){
    const v=d[key];
    if(key==='tolerance' && !v.trim()) continue;
    if(['min','max','tolerance','value'].includes(key))r[key]=Sprig.parse(v);
    else if(key==='tools')r.tools=v.split('\n');
    else r[key]=v;
  }
  return r;
}
function renderFields(){
  $('#ruleList').innerHTML=draft.map((d,i)=>{
    const kinds=d.kind==='raw'?['raw',...types]:types;
    const select='<select data-field="kind" aria-label="'+t('kind')+' '+(i+1)+'">'+kinds.map(k=>option(k,k==='raw'?t('invalid'):t(k),d.kind)).join('')+'</select>';
    const inputs=(keys[d.kind]||['raw']).map(k=>{
      const attr=' data-field="'+k+'" spellcheck="false"';
      const field=['tools','raw'].includes(k)?'<textarea'+attr+' rows="2">'+esc(d[k])+'</textarea>':'<input'+attr+' value="'+esc(d[k])+'">';
      return '<label class="f-'+k+'">'+t(k)+field+'</label>';
    }).join('');
    return '<div class="ruleRow '+d.kind+'"><div class="ruleHead"><b>'+String(i+1).padStart(2,'0')+'</b>'+select+'<button class="quiet square" data-remove="'+i+'" aria-label="'+t('remove')+' '+(i+1)+'">'+icon('bin')+'</button></div><div class="fields">'+inputs+'</div></div>';
  }).join('');
  all('.ruleRow select').forEach((s,i)=>s.onchange=()=>{
    draft=readFields();
    const line=draft[i];
    draft[i]={kind:line.kind,tool:line.tool??'',min:'1',max:'1',value:'""',status:'ok'};
    editing=true;renderFields();all('.ruleRow select')[i].focus();
  });
  all('[data-remove]').forEach((b,i)=>b.onclick=()=>{
    draft=readFields();draft.splice(i,1);editing=true;renderFields();$('#addRule').focus();
  });
}
function showEditor(row){
  let body='';
  if(tab==='rules'){
    draft=row.rules.map(fields);
    body='<div id="ruleList"></div>'+btn('addRule','addRule','plus','soft');
  }else{
    body=['baseline','candidate'].map(v=>'<label>'+t(v)+'<textarea id="'+v+'" rows="7" spellcheck="false">'+
      (own(data[v],row.id)?esc(json(data[v][row.id])):'')+'</textarea></label>').join('');
  }
  $('#inside').innerHTML='<div id="editor"><p>'+t(tab==='rules'?'editHint':'eventsHint')+'</p><div id="editScroll">'+body+'</div>'+
    '<div id="editorError" role="alert"></div><div class="actions">'+btn('discard','discard','','quiet')+btn('apply','apply','play','primary')+'</div></div>';
  if(tab==='rules'){
    renderFields();
    listen('#addRule',()=>{
      draft=readFields();
      if(draft.length>=32)return notice(t('limit'));
      draft.push({kind:'require',tool:''});editing=true;renderFields();all('.ruleRow select').at(-1).focus();
    });
  }
  $('#editor').oninput=()=>{editing=true;};
  listen('#discard',()=>{
    const discard=()=>{editing=false;tab='evidence';renderDetail();};
    if(editing)confirmAction('discard','loss',discard);else discard();
  });
  listen('#apply',()=>{
    const next=structuredClone(data);
    const problem=$('#editorError');
    try{
      if(tab==='rules'){
        const entries=readFields();
        const rules=entries.map((d,i)=>{
          const el=all('.ruleRow')[i];let rule;
          try{rule=toRule(d);}catch{}
          el.classList.toggle('bad',!Sprig.valid(rule));
          return rule;
        });
        if(!rules.length || !rules.every(Sprig.valid)){
          $('.ruleRow.bad')?.scrollIntoView({block:'nearest'});
          throw new Error('ruleError');
        }
        next.cases[index].rules=rules;
      }else for(const k of ['baseline','candidate']){
        const value=$('#'+k).value;
        if(value.trim())Object.defineProperty(next[k],row.id,{value:Sprig.parse(value),enumerable:true,writable:true,configurable:true});
        else delete next[k][row.id];
      }
      commit(next,index);
      notice(t('done'));
    }catch(e){problem.textContent=message(e);}
  });
}
function commit(next,n=0,origin=source==='demo'?'draft':source,modified=true){
  const result=Sprig.evaluate(next);
  data=next;report=result;source=origin;dirty=modified;editing=false;
  index=n;side='candidate';tab='evidence';filter='all';query='';
  render();
  $('[data-row="'+n+'"]')?.scrollIntoView({block:'nearest'});
}
function switchLanguage(lang){
  const scroll=window.scrollY;
  const listScroll=$('#rows').scrollTop;
  const editScroll=$('#editScroll')?.scrollTop;
  const saved=editing?(tab==='rules'?readFields():[$('#baseline').value,$('#candidate').value]):null;
  language=lang;$('#notice').textContent='';
  try{localStorage.setItem(pref,lang);}catch{notice(t('storage'));}
  render();
  if(saved){
    if(tab==='rules'){draft=saved;renderFields();}
    else {$('#baseline').value=saved[0];$('#candidate').value=saved[1];}
  }
  $('#rows').scrollTop=listScroll;
  if($('#editScroll'))$('#editScroll').scrollTop=editScroll;
  window.scrollTo(0,scroll);
}
const modal=$('#dialog');
const input=(id,key,value='')=>'<label>'+t(key)+'<input id="'+id+'" maxlength="100" value="'+esc(value)+'" autocomplete="off"></label>';
function popup(title,body,action=''){
  modal.innerHTML='<div class="panelhead"><h2 id="dialogTitle">'+t(title)+'</h2><div class="spacer"></div>'+one('close','close','close')+'</div><div class="body">'+body+
    '<div id="problem" role="alert"></div></div>'+(action?'<div class="actions">'+btn('cancel','cancel')+action+'</div>':'');
  listen('#cancel',()=>modal.close());listen('#close',()=>modal.close());
  if(!modal.open)modal.showModal();
  modal.querySelector('input:not([type=file]),textarea,select')?.focus();
}
function confirmAction(title,hint,fn){
  // Keep an import draft alive if the replacement is cancelled.
  const previous=modal.open?Array.from(modal.childNodes):null;
  popup(title,'<p>'+t(hint)+'</p>',btn('confirm','confirm','','primary'));
  const back=()=>{
    modal.oncancel=null;
    if(previous){modal.replaceChildren(...previous);$('#accept')?.focus();}
    else modal.close();
  };
  modal.oncancel=e=>{e.preventDefault();back();};
  listen('#cancel',back);listen('#close',back);
  listen('#confirm',()=>{modal.oncancel=null;modal.close();fn();});
}
function protect(fn){
  if(!free())return;
  if(dirty || source==='local' && (data.cases.length||Object.keys(data.baseline).length||Object.keys(data.candidate).length))
    confirmAction('replace','loss',fn);
  else fn();
}
function save(which){
  const codes=['pass','fail','missing','invalid','regression','improved','stable','persistent',
    'wrongArg','wrongStatus','required','forbidden','tooMany','tooFew','sequence','noField','noArgs','noStatus'];
  const labels=Object.fromEntries(codes.map(k=>[k,t(k)]));
  const text=which==='suite'?json(data):json({...report,language,labels});
  const blob=new Blob([text],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='LXEvalSprig-'+which+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  modal.close();notice(t('saved'));
}
function openDialog(type){
  if(type==='guide'){
    const example={cases:[{id:'A1',rules:[{kind:'require',tool:'find'}]}],baseline:{A1:[{tool:'find'}]},candidate:{A1:[]}};
    popup(type,'<p>'+t('help1')+'</p><p>'+t('help2')+'</p><pre tabindex="0">'+esc(json(example))+'</pre><p>'+t('help3')+'</p><p>'+t('help4')+'</p>');
    return;
  }
  if(type==='export'){
    popup(type,'<p>'+t('exportHint')+'</p><div class="choices">'+btn('suiteOut','suiteOut','download','primary')+btn('reportOut','reportOut','download')+'</div>');
    listen('#suiteOut',()=>save('suite'));listen('#reportOut',()=>save('report'));return;
  }
  let body='';
  if(type==='add')body=input('caseId','id')+input('caseTitle','title');
  if(type==='rename')body=input('suiteName','name',data.name||'');
  if(type==='import'){
    body='<p>'+t('importHint')+'</p><label>'+t('part')+'<select id="part">'+['suite','cases','baseline','candidate'].map(k=>option(k,t(k),'suite')).join('')+'</select></label>'+
      '<label>'+t('paste')+'<textarea id="json" rows="10" spellcheck="false"></textarea></label>'+
      '<input type="file" id="file" hidden accept=".json,application/json">'+btn('choose','choose','upload','soft');
  }
  popup(type,body,btn('accept',type==='import'?'load':'accept','','primary'));
  if(type==='import'){
    const file=$('#file'),area=$('#json'),accept=$('#accept'),problem=$('#problem');
    listen('#choose',()=>file.click());
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return;
      if(f.size>Sprig.limit){problem.textContent=t('limit');file.value='';return;}
      problem.textContent=t('reading');accept.disabled=true;area.readOnly=true;$('#choose').disabled=true;
      try{area.value=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());problem.textContent='';}
      catch{problem.textContent=t('readError');}
      finally{accept.disabled=false;area.readOnly=false;file.value='';if(file.isConnected)$('#choose').disabled=false;}
    };
  }
  listen('#accept',()=>{
    try{
      if(type==='import'){
        const part=$('#part').value,value=Sprig.parse($('#json').value);
        const base=source==='local'?data:{cases:[],baseline:{},candidate:{}};
        const next=part==='suite'?value:{...base,[part]:value};
        Sprig.evaluate(next);
        protect(()=>{modal.close();commit(next,0,'local',true);notice(t('done'));});
      }else{
        const next=structuredClone(data);
        if(type==='add'){
          const id=$('#caseId').value,title=$('#caseTitle').value;
          next.cases.push({id,...(title?{title}:{}),rules:[{kind:'require',tool:'lookup'}]});
        }else next.name=$('#suiteName').value;
        Sprig.evaluate(next);modal.close();
        commit(next,type==='add'?next.cases.length-1:index);
        if(type==='add')$('#rules').click();
      }
    }catch(e){$('#problem').textContent=message(e);}
  });
}
listen('#en',()=>switchLanguage('en'));listen('#zh',()=>switchLanguage('zh-CN'));
for(const id of ['import','export','add','guide'])listen('#'+id,()=>{if(id==='guide'||free())openDialog(id);});
listen('#new',()=>protect(()=>commit({cases:[],baseline:{},candidate:{}},0,'local',false)));
listen('#example',()=>protect(()=>commit(structuredClone(sample),0,'demo',false)));
listen('#run',()=>{
  if(!free())return;
  $('#run').disabled=true;$('#run').textContent=t('busy');
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    report=Sprig.evaluate(data);$('#run').disabled=false;render();notice(t('done'));
  }));
});
window.addEventListener('beforeunload',e=>{if(dirty||editing){e.preventDefault();e.returnValue=true;}});
render();
