const $=id=>document.getElementById(id);
const item=(tag,text='',cls='')=>{
  const el=document.createElement(tag);
  el.textContent=text;
  if(cls) el.className=cls;
  return el;
};
const svg=(tag,attrs)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  return el;
};
const shapes={
  shield:'M12 2 3.5 5v6c0 5 4 8 8.5 11 4.5-3 8.5-6 8.5-11V5L12 2ZM8 12l3 3 5-6',
  help:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1-1 2M12 17v.1',
  refresh:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  stack:'M12 3 2 8l10 5 10-5-10-5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  download:'M12 3v12m-5-5 5 5 5-5M4 14v6h16v-6',
  upload:'M12 15V3M7 8l5-5 5 5M4 14v6h16v-6',
  search:'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 1 0 0-15M16 16l5 5',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',
  up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16m-7-7 7 7 7-7',
  info:'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M12 11v6M12 7v.2',
  calc:'M5 2h14v20H5zM8.5 6h7M9 11h.5M14 11h.5M9 15h.5M14 15h.5M9 18h.5M14 18h.5',
  right:'M9 5l7 7-7 7', x:'M6 6l12 12M6 18 18 6'
};
function icon(name,size=18) {
  const graphic=svg('svg',{viewBox:'0 0 24 24',width:size,height:size,'aria-hidden':'true',fill:'none',
    stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round'});
  graphic.append(svg('path',{d:shapes[name]}));
  return graphic;
}
document.querySelectorAll('[data-i]').forEach(el=>el.append(icon(el.dataset.i)));
// Fan of ginkgo veins, clipped by the score panel.
for(let i=0;i<46;i++) {
  const a=-1.14+i*.051, r=119+7*Math.cos(6*a)-32*Math.exp(-140*a*a);
  const x=124+Math.sin(a)*r, y=134-Math.cos(a)*r;
  $('leaf').append(svg('path',{d:'M125 146 Q '+(120+Math.sin(a)*29)+' 77 '+x+' '+y,
    stroke:'#74dbb3',opacity:.3,fill:'none','stroke-width':1.1}));
}
let lang='en';
const key='LXRankGinkgo.lang';
try { if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
const t=(id,vars={})=>strings[lang][id].replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
const fmt=(x,n=3)=>x.toFixed(n);
const pct=x=>+(100*x).toFixed(2)+'%';
const label=(id,k)=>$(id).setAttribute('aria-label',t(k));
const pressed=(el,active)=>el.setAttribute('aria-pressed',String(active));
let data=exampleData, sample=true, current, selected, dirty=false, pending;
function language(next,remember=false) {
  lang=next;
  $('toast').hidden=true;
  if(remember) try { localStorage.setItem(key,lang); } catch {}
  document.documentElement.lang=lang;
  document.title='LXRankGinkgo · '+t('title');
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  document.querySelectorAll('.modalHead .close').forEach(el=>el.setAttribute('aria-label',t('close')));
  for(const [id,k] of Object.entries({weight:'weight',minus:'downK',plus:'upK',file:'load'})) label(id,k);
  pressed($('en'),lang==='en');
  pressed($('zh'),lang==='zh-CN');
  $('query').placeholder=t('qhint');
  refresh();
}
function fields() {
  $('query').value=data.query;
  $('k').value=data.topK;
  $('weight').value=data.textWeight*100;
}
function refresh() {
  clearTimeout(pending);
  current=Ginkgo.rank(data,lang);
  const {results,count,conflicts,duplicates,textWeight,terms,maxBM25}=current;
  const hits=data.sources.reduce((n,s)=>n+s.results.length,0);
  $('counts').textContent=t('counts',{hits,sources:data.sources.length,docs:count});
  $('bm').textContent=pct(textWeight);
  $('rr').textContent=pct(1-textWeight);
  $('weight').style.setProperty('--w',pct(textWeight));
  $('weight').disabled=!terms.length;
  $('weight').value=textWeight*100;
  $('minus').disabled=data.topK<=1;
  $('plus').disabled=data.topK>=100;
  $('example').hidden=!sample;
  const warnings=[];
  if(conflicts || duplicates) warnings.push(t('issue',{d:duplicates,c:conflicts}));
  if(count && !maxBM25) warnings.push(t(terms.length?'none':'noQuery'));
  if(!$('k').validity.valid || !$('k').value) warnings.push(t('kerror'));
  $('warnings').hidden=!warnings.length;
  $('warnings').textContent=warnings.join(' · ');
  $('empty').hidden=!!count;
  $('chart').hidden=$('inspector').hidden=!count;
  $('hint').textContent=count>results.length?t('only',{k:results.length,n:count}):t('sort');
  $('status').textContent=t('done',{n:results.length});
  selected=results.find(r=>r.initial===selected?.initial) || results[0];
  draw();
}
function split(d) {
  const [title,...rest]=d.text.trim().split(/\r?\n/);
  return [title,rest.join('\n')];
}
function bar(el,d) {
  const a=item('b'),b=item('b');
  a.style.width=d.textPart*100+'%';
  b.style.width=d.rankPart*100+'%';
  el.setAttribute('aria-hidden','true');
  el.replaceChildren(a,b);
}
function delta(d) {
  const diff=d.initial-d.rank;
  const el=item('span','', 'change '+(diff>0?'up':diff<0?'down':''));
  el.append(icon(diff>0?'up':diff<0?'down':'minus',15));
  if(diff) el.append(String(Math.abs(diff)));
  el.setAttribute('aria-hidden','true');
  return el;
}
function draw() {
  const rows=current.results, first=rows.slice().sort((a,b)=>a.initial-b.initial);
  const order=new Map(first.map((d,i)=>[d.initial,i]));
  $('initial').replaceChildren();
  $('final').replaceChildren();
  $('links').replaceChildren();
  if(!rows.length) return;
  const graphic=svg('svg',{viewBox:'0 0 160 '+(66*rows.length),preserveAspectRatio:'none'});
  $('links').append(graphic);
  function link(d){
    const a=order.get(d.initial)*66+33, b=(d.rank-1)*66+33;
    const color=d.initial===d.rank?'#819d98':d.initial>d.rank?'#119c84':'#b187e2';
    const g=svg('g',{stroke:color,fill:color,'data-id':d.initial});
    g.append(svg('path',{d:'M5 '+a+' C80 '+a+' 80 '+b+' 155 '+b}));
    for(const [cx,cy] of [[5,a],[155,b]]) g.append(svg('circle',{cx,cy,r:3.4,stroke:'white'}));
    graphic.append(g);
  }
  function row(d,after) {
    const button=item('button','',after?'after':'before'), name=item('span','','doc');
    const [title]=split(d);
    button.dataset.id=d.initial;
    button.title=title+' · '+t('step',{a:d.initial,b:d.rank});
    button.setAttribute('aria-label',[t(after?'after':'before'),title,JSON.stringify(d.id),
      t('step',{a:d.initial,b:d.rank}),t('score'),fmt(d.score)].join(' · '));
    button.append(item('span',String(after?d.rank:d.initial),'idx'),name);
    name.append(item('strong',title,'ellipsis'));
    if(after) {
      const track=item('span','','bar');
      bar(track,d);
      name.append(track);
      button.append(delta(d),item('span',fmt(d.score),'value'));
    } else name.append(item('small',String(d.id),'ellipsis'));
    button.onclick=()=>{
      selected=d;
      inspect();
      if(matchMedia('(max-width: 935px)').matches) $('inspector').scrollIntoView({block:'nearest'});
    };
    button.onmouseenter=()=>highlight(d.initial);
    button.onmouseleave=()=>highlight(selected.initial);
    return button;
  }
  $('initial').append(...first.map(d=>row(d,false)));
  $('final').append(...rows.map(d=>row(d,true)));
  rows.forEach(link);
  inspect();
}
function highlight(n) {
  for(const el of $('plot').querySelectorAll('[data-id]')) {
    const on=+el.dataset.id===n;
    if(el.tagName==='g') el.classList.toggle('on',on);
    else el.classList.toggle('hover',on);
  }
}
function inspect() {
  $('inspector').scrollTop=0;
  const d=selected;
  highlight(d.initial);
  for(const el of $('plot').querySelectorAll('button')) pressed(el,+el.dataset.id===d.initial);
  const line=$('links').querySelector('g[data-id="'+d.initial+'"]');
  line.parentElement.append(line);
  const [title,excerpt]=split(d);
  $('total').textContent=fmt(d.score);
  $('badge').textContent=t('top',{r:d.rank});
  $('docLabel').replaceChildren(item('span',JSON.stringify(d.id)),item('span',t('hits',{m:d.matches.length,n:current.terms.length})));
  $('docTitle').textContent=title;
  $('excerpt').textContent=[d.conflict?t('conflict'):'',excerpt].filter(Boolean).join(' ');
  bar($('bar'),d);
  $('parts').replaceChildren();
  for(const [k,v,w,cls] of [['BM25',d.textPart,current.textWeight,''],['RRF',d.rankPart,1-current.textWeight,'light']]) {
    const part=item('div','','part'), name=item('span');
    name.append(item('b','','dot '+cls),k,item('small',t(k==='BM25'?'terms':'fusion')+' · '+pct(w)));
    part.append(name,item('b',fmt(v)));
    $('parts').append(part);
  }
  $('positions').replaceChildren(...d.positions.map(p=>{
    const el=item('div','','rec');
    el.append(item('span',p.source),item('small','#'+p.rank),item('b',p.counted?'+'+fmt(p.contribution,5):t('dupe')));
    return el;
  }));
}
function update() {
  const k=$('k').valueAsNumber;
  data={...data,query:$('query').value,topK:$('k').validity.valid&&k?k:data.topK};
  dirty=true;
  refresh();
}
$('query').oninput=()=>{
  clearTimeout(pending);
  $('status').textContent=t('busy');
  pending=setTimeout(update,120);
};
$('query').onkeydown=e=>{if(e.key==='Enter') update();};
$('query').onchange=update;
$('k').oninput=update;
$('k').onblur=()=>{ $('k').value=data.topK; refresh(); };
$('plus').onclick=()=>{ $('k').value=data.topK+1;update(); };
$('minus').onclick=()=>{ $('k').value=data.topK-1;update(); };
$('weight').oninput=()=>{data={...data,textWeight:+$('weight').value/100};update();};
$('en').onclick=()=>language('en',true);
$('zh').onclick=()=>language('zh-CN',true);
let toastTimer;
function download(value,suffix) {
  const a=item('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
  a.download='LXRankGinkgo-'+suffix+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  $('status').textContent=t('saved');
  if(!$('editor').open) {
    $('toast').textContent=t('saved');
    $('toast').hidden=false;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').hidden=true,3000);
  }
}
$('export').onclick=()=>download(current,'results');
$('sample').onclick=()=>{
  if(dirty && !confirm(t('dirty'))) return;
  data=exampleData; sample=true; selected=null; dirty=false;
  fields();refresh();
  $('status').textContent=t('locked');
};

function report(title) {
  $('rTitle').textContent=t(title);
  $('report').replaceChildren();
  $('read').showModal();
  $('read').scrollTop=0;
  return $('report');
}
$('guide').onclick=()=>{
  const r=report('help');
  for(const [h,p] of [['guide1','guideA'],['guide2','guideB'],['guide3','guideC']]) r.append(item('h3',t(h)),item('p',t(p)));
  r.append(item('p',t('guideD')));
};
function table(head,rows) {
  const el=item('table');
  for(const [idx,values] of [head,...rows].entries()){
    const tr=item('tr');
    for(const v of values) tr.append(item(idx?'td':'th',v));
    el.append(tr);
  }
  return el;
}
$('details').onclick=()=>{
  const r=report('details'), d=selected, w=current.textWeight;
  const banner=item('div','','summary');
  banner.append(item('b',JSON.stringify(d.id)+' · '+t('step',{a:d.initial,b:d.rank})),item('strong',fmt(d.score,5)));
  r.append(banner,item('h3',t('total')),item('p',t('calc')));
  for(const [name,x,max,weight,value] of [['BM25',d.bm25,current.maxBM25,w,d.textPart],['RRF',d.rrf,current.maxRRF,1-w,d.rankPart]]) {
    const calc=max ? fmt(x,6)+' ÷ '+fmt(max,6)+' × '+pct(weight)+' = '+fmt(value,6) : t('zero');
    r.append(item('div',name+'   '+calc,'formula'));
  }
  r.append(item('p',fmt(d.textPart,6)+' + '+fmt(d.rankPart,6)+' ≈ '+fmt(d.score,6),'formula'),item('h3','BM25 · '+t('match')));
  r.append(d.matches.length ? table([t('match'),t('freq'),t('df'),'IDF',t('contrib')],
    d.matches.map(m=>[m.term,m.tf,m.df,fmt(m.idf,5),fmt(m.contribution,6)])) : item('p',t('notfound')));
  r.append(item('p',t('len',{n:current.count,l:d.length,avg:fmt(current.averageLength,2)})+' · k₁ = 1.2 · b = 0.75'));
  r.append(item('h3','RRF · '+t('origin')),table([t('source'),t('rank'),t('contrib')],d.positions.map(p=>
    [p.source,p.rank,p.counted?'1 / (60 + '+p.rank+') ≈ '+fmt(p.contribution,6):t('dupe')+' · 0'])));
  r.append(item('h3',t('raw')),item('p',d.text,'full'));
};

let mode, draftDirty=false, inputBase, readID=0;
const originals=new WeakMap();
const problem=error=>{
  $('problem').hidden=!error;
  $('problem').textContent=error?.message || '';
  if(error) $('problem').scrollIntoView({block:'nearest'});
};
function manualRow(source='',hit={id:'',text:''}) {
  const row=item('div','','row');
  function field(name,value,cls,multiline=false){
    const label=item('label',t(name));
    const el=item(multiline?'textarea':'input','',cls);
    el.value=value;
    label.append(el);
    row.append(label);
    return el;
  }
  field('source',source,'source');
  const wrap=item('div');
  const id=field('id',hit.id,'docId');
  wrap.append(id.parentNode);
  row.append(wrap);
  const numeric=item('input');
  numeric.type='checkbox';
  numeric.checked=typeof hit.id==='number';
  const check=item('label','','numLabel');
  check.append(numeric,t('num'));
  wrap.append(check);
  const body=field('body',hit.text,'body',true);
  // A textarea normalizes CRLF and CR on read. Keep untouched source text byte-for-byte.
  originals.set(row,{raw:hit.text,visible:body.value});
  const remove=item('button','','quiet');
  remove.append(icon('x'));
  remove.onclick=()=>{row.remove();draftDirty=true;numberRows();$('add').focus();};
  row.append(remove);
  $('rows').append(row);
  return row;
}
function numberRows(){
  $('rows').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-label',t('remove',{n:i+1})));
}
function displayMode(next) {
  mode=next;
  const json=next==='json';
  pressed($('jsonMode'),json);
  pressed($('manualMode'),!json);
  $('manualPane').hidden=json;
  $('jsonPane').hidden=!json;
  problem();
}
function manual(request) {
  $('rows').replaceChildren();
  for(const s of request.sources) for(const hit of s.results) manualRow(s.name,hit);
  inputBase=request;
  numberRows();
  displayMode('manual');
}
function showJSON(text) {
  $('json').value=text;
  displayMode('json');
}
function grouped(rows) {
  const groups=new Map();
  rows.forEach(({source,id,text})=>{
    if(!groups.has(source)) groups.set(source,{name:source,results:[]});
    groups.get(source).results.push({id,text});
  });
  return Array.from(groups.values());
}
function readDraft() {
  let request;
  if(mode==='json'){
    const value=$('json').value;
    if(new Blob([value]).size>2097152) throw Error(t('badFile'));
    try {request=JSON.parse(value);} catch {throw Error(t('badJson'));}
    if(Array.isArray(request)) {
      request.forEach((r,i)=>{
        if(!r || typeof r!=='object' || !['source','id','text'].every(k=>Object.hasOwn(r,k)) ||
            Object.keys(r).length!==3) throw Error(t('badRow',{n:i+1}));
      });
      request={...data,sources:grouped(request)};
    }
  } else {
    const rows=[];
    for(const row of $('rows').children){
      const id=row.querySelector('.docId').value;
      const num=row.querySelector('[type=checkbox]').checked;
      if(num && (!/^(0|-?[1-9]\d*)$/.test(id) || !Number.isSafeInteger(+id))) throw Error(t('iderror'));
      const original=originals.get(row);
      const value=row.querySelector('.body').value;
      const source=row.querySelector('.source').value;
      if(!source && !id && !value) continue;
      rows.push({source,id:num?Number(id):id,text:value===original.visible?original.raw:value});
    }
    request={...inputBase,sources:grouped(rows)};
  }
  return Ginkgo.validate(request,lang);
}
function withDraft(fn){
  try {fn(readDraft());} catch(e){ problem(e); }
}
$('edit').onclick=()=>{
  draftDirty=false;
  inputBase=data;
  if(data.sources.some(s=>!s.results.length) || data.sources.flatMap(s=>s.results).length>50)
    showJSON(JSON.stringify(data,null,2));
  else manual(data);
  $('editor').showModal();
  $('editor').scrollTop=0;
};
$('editor').oninput=event=>{if(event.target!==$('file')) draftDirty=true;};
$('add').onclick=()=>{
  const row=manualRow();
  numberRows();
  draftDirty=true;
  row.querySelector('input').focus();
  row.scrollIntoView({block:'center'});
};
$('clear').onclick=()=>{
  if((draftDirty || dirty) && !confirm(t('reset'))) return;
  draftDirty=true;
  manual({...data,sources:[]});
  $('add').click();
};
$('jsonMode').onclick=()=>{
  if(mode!=='json') withDraft(value=>showJSON(JSON.stringify(value,null,2)));
};
$('manualMode').onclick=()=>{
  if(mode!=='manual') withDraft(value=>{
    if(value.sources.some(s=>!s.results.length)) throw Error(t('sameSource'));
    manual(value);
  });
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];
  $('file').value='';
  if(!file || ((draftDirty || dirty) && !confirm(t('dirty')))) return;
  const ticket=++readID;
  $('apply').disabled=true;
  $('editor').querySelector('.pad').inert=true;
  $('save').disabled=true;
  $('problem').hidden=false; $('problem').textContent=t('busyFile');
  $('status').textContent=t('busyFile');
  try {
    if(file.size>2097152) throw Error();
    const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(!$('editor').open || ticket!==readID) return;
    showJSON(value);
    draftDirty=true;
  } catch {if(ticket===readID) problem(Error(t('badFile')));}
  finally {
    $('editor').querySelector('.pad').inert=false;
    $('apply').disabled=$('save').disabled=false;
    $('status').textContent='';
  }
};
$('save').onclick=()=>withDraft(request=>download(request,'input'));
$('apply').onclick=()=>withDraft(request=>{
  data=request;
  sample=false; dirty=true; draftDirty=false; selected=null;
  fields();refresh();
  $('editor').close();
});
function canClose() {return !draftDirty || confirm(t('draft'));}
$('editor').onclose=()=>{readID++;};
$('editor').oncancel=e=>{if(!canClose()) e.preventDefault();};
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>{
  const dialog=b.closest('dialog');
  if(dialog.id!=='editor' || canClose()) dialog.close();
});
fields();
language(lang);
