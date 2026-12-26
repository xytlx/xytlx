'use strict';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{
  const e=document.createElement(tag);
  if(cls) e.className=cls;
  if(text!=null) e.textContent=text;
  return e;
};
function icon(key) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','glyph');path.setAttribute('d',paths[key]);svg.append(path);
  return svg;
}
const statuses=['success','failed','missing','duplicate','unknown','invalid'];
let lang='en';
try {if(localStorage.getItem('pinnace.lang')==='zh-CN') lang='zh-CN';}catch {}
const t=k=>words[k][+(lang==='zh-CN')];
function label(id,text) {
  const e=$(id);
  e.textContent=text;
  if(e.dataset.i) e.prepend(icon(e.dataset.i));
}
const press=(id,yes)=>$(id).setAttribute('aria-pressed',String(yes));
function localize() {
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
  document.querySelectorAll('[data-title]').forEach(e=>{
    e.title=t(e.dataset.title);e.setAttribute('aria-label',e.title);
  });
  document.querySelectorAll('[data-i]').forEach(e=>{
    e.querySelector('.glyph')?.remove();e.prepend(icon(e.dataset.i));
  });
  press('en',lang==='en');press('zh',lang==='zh-CN');
  $('search').placeholder=t('search');
  if($('idField').options.length) $('idField').options[0].textContent=t('generated');
}
const demo=[
  ['Summarize the tide report in one sentence.','High tide peaks just before sunrise.'],
  ['Translate “harbor light” into French.','Feu de port'],
  ['Classify this observation: dense sea fog.','Low visibility'],
  ['Extract the wind speed from “NE 18 knots”.','18 knots'],
  ['Write a short caption for a coral reef.','A living mosaic below the waves.'],
  ['Convert 12 nautical miles to kilometers.','22.224 km'],
  ['List two signs of an incoming storm.','Falling pressure and building swell.'],
  ['Name the main colors of a coastal sunset.','Amber, rose and violet.'],
  ['Explain how a tide gauge works.','It tracks changes in water level.'],
  ['Write a glossary entry for “estuary”.','A tidal river mouth.'],
  ['Summarize the lighthouse log.','Clear skies after midnight.'],
  ['Translate “calm water” into Spanish.','Agua tranquila']
];
let raw,batch,external,report,filename,mapName,resultNames=[],sample=true,matching=false,view='rows';
let page=0,filtered=[],failure=null,notice='',noticeError=null,busy=false;
const selected=new Set(), pageSize=8;
const active=()=>external||batch;
const fmt=n=>n.toLocaleString('en-US');
const size=n=>n<1000?n+' B':n<1e6?(n/1000).toFixed(2)+' KB':(n/1e6).toFixed(2)+' MB';
function resetList() {page=0;$('search').value='';$('filter').value='all';}
function clearResults() {report=null;selected.clear();resultNames=[];resetList();}
function source(data,name,isSample=false) {
  raw=data;filename=name;sample=isSample;
  const fields=data.fields.filter(Boolean);
  const id=['custom_id','id','ref','编号'].find(k=>fields.includes(k))||'';
  const prompt=['prompt','text','input','提示词','内容'].find(k=>fields.includes(k))||fields.find(k=>k!==id)||fields[0];
  const options=()=>fields.map(k=>new Option(k,k));
  $('idField').replaceChildren(new Option(t('generated'),''),...options());
  $('textField').replaceChildren(...options());
  $('idField').value=id;$('textField').value=prompt||'';
  $('limit').value=isSample?4:50000;
  $('bytes').value=200000000;
  if(isSample){$('model').value='gpt-4.1-mini';$('endpoint').value='chat';}
  view='rows';calculate(false);
}
function example() {
  const data=demo.map(([prompt],i)=>JSON.stringify({custom_id:'SEA-'+String(i+1).padStart(3,'0'),prompt})).join('\n');
  source(Batch.parse(data,'jsonl'),'coastal-notes.jsonl',true);
}
function calculate(changed=true) {
  notice=changed&&report?'changed':'';noticeError=null;external=null;failure=null;
  clearResults();
  try {
    batch=Batch.prepare(raw,{id:$('idField').value,text:$('textField').value,model:$('model').value,
      endpoint:$('endpoint').value,limit:Number($('limit').value),bytes:Number($('bytes').value)});
  } catch(e) {failure=e;batch=null;}
  render();
}
function tryResults() {
  const line=(i,j=i)=>({custom_id:active().rows[i].id,response:{status_code:200,
    body:{output:[{content:[{type:'output_text',text:demo[j][1]}]}]}},error:null});
  const list=[7,1,10,0,5,1,3,11,8].map(i=>line(i));
  list.push({...line(4),custom_id:'SEA-099'});
  const errors=[2,6].map((i,j)=>({custom_id:active().rows[i].id,response:null,
    error:{code:j?'batch_expired':'timeout',message:j?'Batch expired':'Request timed out'}}));
  const encode=items=>items.map(x=>JSON.stringify(x)).join('\n');
  acceptResults([encode(list),encode(errors)],[]);
}
function acceptResults(texts,names) {
  const paired=Batch.match(active(),texts);
  clearResults();report=paired;resultNames=names;notice='';noticeError=null;render();
}
function displayNotice() {
  const problem=noticeError||(!busy&&!matching&&failure);
  const panel=$('notice');
  panel.hidden=!notice&&!problem;
  panel.className=problem?'error':'';
  panel.textContent=[problem?Batch.message(problem,lang):'',notice?t(notice):''].filter(Boolean).join(' ');
}
function render() {
  const b=active();
  press('build',!matching);press('match',matching);
  $('setup').hidden=matching;$('join').hidden=!matching;
  $('title').textContent=t(matching?'matcher':'builder');
  $('intro').textContent=t(matching?'matchIntro':'buildIntro');
  label('open',t(matching?'importResults':'import'));
  label('export',t(matching?'report':'export'));
  $('open').disabled=matching&&!b;
  $('export').disabled=matching?!report:!batch;
  $('sourceButton').title=t('import');
  $('fileName').textContent=filename;$('fileName').title=filename;
  $('fileMeta').textContent=(sample?t('exampleTag')+'  ·  ':'')+fmt(raw.rows.length)+' '+t('records');
  $('mapName').textContent=external?mapName:b?(sample?t('exampleTag')+' · ':'')+t('current'):t('noMap');
  $('mapMeta').textContent=b?fmt(b.rows.length)+' '+t('requests')+'  ·  '+b.options.model:'JSON';
  $('useCurrent').hidden=!external||!batch;
  $('mapOpen').title=t('noMap');
  $('loaded').textContent=report?(resultNames.length?resultNames.join(' · '):t('demoLoaded')):t('loadInfo');
  $('loadResults').disabled=!b;
  $('exampleResults').hidden=!!external||!sample||!b;
  $('gridTitle').textContent=t(matching?'matched':'requestPreview');
  $('views').hidden=matching;$('filter').hidden=!matching;
  $('search').disabled=!(matching?report:batch);
  $('filter').disabled=!report;
  const filter=$('filter').value||'all';
  $('filter').replaceChildren(...['all',...statuses].map(k=>new Option(t(k),k)));
  $('filter').value=filter;
  press('rows',view==='rows');press('json',view==='json');
  summary();draw();retryControls();displayNotice();
}
function currentLines() {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 370 112');svg.setAttribute('aria-hidden','true');
  svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('class','current');
  for(let i=0;i<23;i++) {
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','M-5 '+(58+i*3)+' C90 '+(122+i*3)+' 123 '+(-32+i*1.7)+' 215 '+(24+i*3.5)+' S330 '+(65-i*3)+' 385 '+(8-i*1.7));
    path.setAttribute('opacity',String(.18+i*.019));svg.append(path);
  }
  return svg;
}
function summary() {
  const s=$('summary');s.replaceChildren();s.className=matching&&report?'review':'';
  if(matching&&report) {
    const counts={success:0,failed:0,missing:0,duplicate:report.duplicates.length,unknown:report.unknown.length,invalid:report.invalid.length};
    for(const r of report.rows) if(r.status!=='duplicate') counts[r.status]++;
    const strip=el('div','strip');
    for(const k of statuses) {
      const btn=el('button',k);
      btn.append(el('b','',fmt(counts[k])),el('span','',t(k)));
      btn.onclick=()=>{resetList();$('filter').value=k;draw();};
      s.append(btn);
      if(counts[k]) {const piece=el('span',k);piece.style.flex=String(counts[k]);strip.append(piece);}
    }
    s.append(strip);
  } else {
    const b=matching?active():batch;
    s.append(currentLines());
    for(const [k,v] of [['requests',b?fmt(b.rows.length):'—'],['fileCount',b?fmt(b.parts.length):'—'],['size',b?size(b.total):'—']]){
      const div=el('div','measure');div.append(el('b','',v),el('span','',t(k)));s.append(div);
    }
    if(b){const ready=el('span','ready',t(matching?'ready':'valid'));ready.prepend(icon('check'));s.append(ready);}
  }
}
function retryControls() {
  const n=report?.rows.filter(r=>r.status==='failed').length||0;
  $('selectFailed').disabled=!n;
  $('selectFailed').textContent=t(selected.size===n&&n?'clear':'select');
  $('retry').disabled=!selected.size;
  label('retry',t('retryOut')+' ('+selected.size+')');
}
function list() {
  if(!matching) return batch?.rows||[];
  if(!report) return [];
  const k=$('filter').value;
  const extra=(arr,status)=>arr.map(x=>({...x,status}));
  if(k==='invalid') return extra(report.invalid,k);
  if(k==='unknown') return extra(report.unknown,k);
  if(k==='duplicate') return extra(report.duplicates,k);
  return k==='all'?report.rows:report.rows.filter(r=>r.status===k);
}
function draw() {
  const grid=$('grid'),q=$('search').value.trim().toLowerCase();
  filtered=list();
  if(q) filtered=filtered.filter(r=>[r.id,r.value,r.source?.[(matching?active():batch)?.options.text],r.status&&t(r.status)].some(x=>typeof x==='string'&&x.toLowerCase().includes(q)));
  const pages=Math.ceil(filtered.length/pageSize);
  page=Math.max(0,Math.min(page,pages-1));
  const start=page*pageSize, shown=filtered.slice(start,start+pageSize);
  $('page').textContent=(pages?page+1:0)+' / '+pages;
  $('prev').disabled=!page;$('next').disabled=page>=pages-1;
  $('pageInfo').textContent=shown.length?fmt(start+1)+'–'+fmt(start+shown.length)+' / '+fmt(filtered.length)+' '+t('records'):'';
  grid.replaceChildren();
  if(!shown.length) {
    grid.append(el('p','empty',t((matching?report:batch)?'empty':matching?'wait':'fix')));return;
  }
  if(!matching&&view==='json') {
    const pre=el('pre','code');
    pre.tabIndex=0;
    for(const r of shown) {
      const line=el('span'),data=JSON.stringify(r.request);
      let last=0;
      for(const m of data.matchAll(/"(?:[^"\\]|\\.)*"/g)) {
        line.append(data.slice(last,m.index));
        last=m.index+m[0].length;
        line.append(el('em',data[last]===':'?'key':'val',m[0]));
      }
      line.append(data.slice(last));pre.append(line);
    }
    grid.append(pre);return;
  }
  const table=el('table',matching?'pairs':'tasks'),head=table.createTHead().insertRow(),body=table.createTBody();
  table.setAttribute('aria-label',$('gridTitle').textContent);
  const cols=matching?['retry','key','status','response','detail']:['line','key','prompt','part','sizeCol','detail'];
  for(const key of cols) {
    const th=el('th','c-'+key);
    th.scope='col';
    if(['detail','retry'].includes(key)) th.append(el('span','sr',t(key)));
    else th.textContent=t(key);
    head.append(th);
  }
  for(const r of shown) {
    const tr=body.insertRow();
    const add=(v,cls='')=>{const td=tr.insertCell();td.className=cls;td.textContent=v??'';return td;};
    if(matching) {
      const cell=add('');
      if(r.status==='failed') {
        const check=el('input');check.type='checkbox';check.checked=selected.has(r.id);
        check.setAttribute('aria-label',t('selection')+' '+r.id);
        check.onchange=()=>{if(check.checked)selected.add(r.id);else selected.delete(r.id);retryControls();};
        cell.append(check);
      }
      add(r.id||'#'+r.file+' · '+r.line,'mono');
      add('').append(el('span','badge '+r.status,t(r.status)));
      add(r.value||({missing:t('noResult'),duplicate:t('conflict'),unknown:t('other'),invalid:t('bad')})[r.status]||'—');
    } else {
      tr.className='group'+((r.part-1)%3);
      add(r.line,'line mono');
      const id=add('','node mono');id.append(el('span','',r.id));
      const before=batch.rows[r.index-2],after=batch.rows[r.index];
      if(before?.part===r.part) id.classList.add('up');
      if(after?.part===r.part) id.classList.add('down');
      add(r.source[batch.options.text]);
      const part=el('span','fileNo',String(r.part).padStart(2,'0'));part.prepend(icon('file'));add('').append(part);
      add(size(r.bytes),'mono');
    }
    const button=el('button','inspect');button.setAttribute('aria-label',t('detail')+' '+(r.id||r.line));
    button.append(icon('right'));button.onclick=()=>inspect(r);add('').append(button);
    tr.onclick=e=>{if(!e.target.closest('button,input')&&!window.getSelection().toString()) button.click();};
  }
  grid.append(table);
}
function openDialog(title) {
  $('detailTitle').textContent=title;$('content').replaceChildren();$('detail').showModal();
}
function inspect(r) {
  openDialog(r.id||t('detail'));
  for(const [k,data] of [['sourceData',r.source],[matching?'result':'request',matching?r:r.request]]) {
    if(data) $('content').append(el('h3','',t(k)),el('pre','',JSON.stringify(data,null,2)));
  }
}
$('help').onclick=()=>{
  openDialog(t('help'));
  for(let i=1;i<=6;i++) $('content').append(el('p','',t('guide'+i)));
};
$('close').onclick=()=>$('detail').close();
function switchMode(next) {
  if(matching===next) return;
  matching=next;notice='';noticeError=null;resetList();render();
}
$('build').onclick=()=>switchMode(false);$('match').onclick=()=>switchMode(true);
$('open').onclick=()=>$(matching?'results':'source').click();
$('sourceButton').onclick=()=>$('source').click();$('mapOpen').onclick=()=>$('mapping').click();
$('useCurrent').onclick=()=>{external=null;clearResults();notice='';noticeError=null;render();};
$('loadResults').onclick=()=>$('results').click();
$('sample').onclick=example;$('exampleResults').onclick=tryResults;
$('selectFailed').onclick=()=>{
  const ids=report.rows.filter(r=>r.status==='failed').map(r=>r.id);
  if(ids.length===selected.size) selected.clear();else for(const id of ids) selected.add(id);
  retryControls();draw();
};
for(const k of ['rows','json']) $(k).onclick=()=>{view=k;render();};
for(const k of ['endpoint','model','idField','textField','limit','bytes']) $(k).oninput=()=>calculate();
for(const k of ['search','filter']) $(k).oninput=()=>{page=0;draw();};
$('next').onclick=()=>{page++;draw();};$('prev').onclick=()=>{page--;draw();};
for(const code of ['en','zh']) $(code).onclick=()=>{
  lang=code==='zh'?'zh-CN':'en';
  try {localStorage.setItem('pinnace.lang',lang);} catch {}
  localize();render();
};
async function work(kind,fn) {
  if(busy) return;
  busy=true;notice=kind;noticeError=null;displayNotice();
  const prior=document.activeElement;
  document.body.setAttribute('aria-busy','true');$('main').inert=true;document.querySelector('header').inert=true;

  try {
    await new Promise(done=>setTimeout(done,30));
    await fn();
  } catch(e) {noticeError=e;notice=kind==='busy'?'unchanged':'';}
  finally {
    document.body.removeAttribute('aria-busy');$('main').inert=false;document.querySelector('header').inert=false;
    busy=false;render();prior?.focus({preventScroll:true});
  }
}
for(const id of ['source','mapping','results']) $(id).onchange=()=>{
  const files=[...$(id).files];$(id).value='';
  if(!files.length) return;
  work('busy',async()=>{
    const texts=[];
    for(const file of files) {
      const buf=await file.arrayBuffer();
      try {texts.push(new TextDecoder('utf-8',{fatal:true}).decode(buf));} catch {Batch.fail('input');}
    }
    const name=files[0].name;
    if(id==='source') source(Batch.parse(texts[0],name.split('.').pop().toLowerCase()),name);
    else if(id==='mapping') {
      external=Batch.restore(texts[0]);mapName=name;clearResults();notice='';
    } else acceptResults(texts,files.map(f=>f.name));
  });
};
function download(retry) {
  work('packing',()=>{
    const files=retry?Batch.pack(Batch.retry(active(),report,[...selected]),true):matching?Batch.reports(report):Batch.pack(batch);
    const a=el('a');a.href=URL.createObjectURL(zip(files));
    a.download=retry?'retry.zip':matching?'report.zip':'batch.zip';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    notice=matching&&!retry?'reportSaved':'saved';
  });
}
$('export').onclick=()=>download(false);$('retry').onclick=()=>download(true);
localize();example();
