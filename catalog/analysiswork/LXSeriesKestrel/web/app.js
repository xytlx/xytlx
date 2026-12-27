'use strict';
const $=id=>document.getElementById(id);
const {ink,esc,render,parse,numeric}=ChartCore;
const paths={
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.85Q12 12 12 14M12 17h.01',
  save:'M4 3h12l5 5v13H3V3zM8 3v6h8V3M8 21v-7h8v7',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  chart:'M3 3v18h18M8 17v-5m5 5V8m5 9v-6M7 8l5-5 5 3 4-4',
  table:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
  samples:'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
  paste:'M8 5H4v16h16V5h-4M9 3h6v4H9zM8 12h8m-8 4h6',
  pen:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10h.01',
  plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  shield:'M12 2 4 5v7q0 6 8 10 8-4 8-10V5zM9 12l2 2 4-4',
  adjust:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M6 4h4v4H6zM14 10h4v4h-4zM8 16h4v4H8z',
  folder:'M2 19V5h8l2 3h9v11H2zM2 11h19',
  eye:'M2 12q10-15 20 0-10 15-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  off:'M3 3l18 18M6 6q-3 2-4 6 6 9 14 6M10 5q7-1 12 7l-3 4',
  x:'M3 5v15h18M8 14l4-4-4-4M13 14l4-4-4-4'
};
const icon=k=>`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`;
const symbol=(s,i)=>`<svg class="symbol" aria-hidden="true" viewBox="0 0 26 18" fill="${ink[i]}">${s.type==='bar'?'<rect x="5" y="2" rx="2" width="16" height="14"/>':
  `<path d="M1 9H25" stroke="${ink[i]}" stroke-width="3"/><circle cx="13" cy="9" r="4" fill="white" stroke="${ink[i]}" stroke-width="2.7"/>`}</svg>`;

const pref='LXSeriesKestrel.lang';
let lang='en';
try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN';}catch{}
const t=k=>copy[k][lang==='zh-CN'?1:0];
function sample(i){
  const months=lang==='en'?'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '):Array.from({length:12},(_,j)=>(j+1)+'月');
  const x=t(i?'week':'month');
  const fields=[['orders','rate'],['net','retention'],['plan','actual','target']][i].map(t);
  const values=[
    [[350,480,410,590,520,680,570,640,775,690,820,940],[2.65,3.3,2.95,3.55,3.15,4.1,3.8,3.28,3.64,4.35,4.06,4.65]],
    [[0,28,19,-12,32,44,24,-9,17,34,0],[0,65,48,54,null,71,60,46,57,72,0]],
    [[55,62,67,60,82,88,73,95],[50,68,59,73,85,77,89,90],[65,65,70,70,85,85,95,95]]
  ][i];
  const data=values[0].map((_,j)=>Object.fromEntries([[x,i?'W'+String(j+1).padStart(2,'0'):months[j]],...fields.map((k,a)=>[k,values[a][j]])]));
  const series=fields.map((field,j)=>({field,type:j===fields.length-1?'line':'bar',axis:i!==2&&j?'right':'left',unit:i===2?t('pieces'):j?'%':t(i?'people':'orderUnit')}));
  return {title:t('sample'+i),x,data,series};
}
function suggest(data){
  const keys=Object.keys(data[0]);
  const numbers=keys.filter(k=>{
    try{return data.map(r=>numeric(r[k])).some(v=>v!==null);}catch{return false;}
  });
  const x=keys.find(k=>!numbers.includes(k))||keys[0];
  const series=[...new Set([...numbers,...keys])].filter(k=>k!==x).slice(0,Math.max(1,Math.min(2,numbers.filter(k=>k!==x).length)))
    .map((field,i)=>({field,type:i?'line':'bar',axis:i?'right':'left',unit:'1'}));
  return {data,x,series,title:''};
}
let model=sample(0), pristine=true, fromSample=true, tab='chart', result, pending;
const keys=()=>Object.keys(model.data[0]);
const status=k=>$('status').textContent=k?t(k):'';
const pressed=(el,v)=>el.setAttribute('aria-pressed',String(v));
const measure=document.createElement('span');
measure.id='measure';measure.setAttribute('aria-hidden','true');document.body.append(measure);
function fitTitle(){
  const el=$('title');
  const style=getComputedStyle(el);
  measure.style.font=style.font;
  measure.style.letterSpacing=style.letterSpacing;
  measure.textContent=el.value||el.placeholder;
  el.style.width=Math.ceil(measure.getBoundingClientRect().width+14)+'px';
  el.title=el.value;
}
function localize(){
  document.documentElement.lang=lang;
  document.title='LXSeriesKestrel · '+t('chart');
  document.querySelectorAll('[data-t],[data-icon],[data-label]').forEach(el=>{
    const {t:key,icon:name,label}=el.dataset;
    if(label) el.setAttribute('aria-label',t(label));
    if(name||key) el.innerHTML=(name?icon(name):'')+(key?esc(t(key)):'');
  });
  $('title').placeholder=t('untitled');
  pressed($('en'),lang==='en'); pressed($('zh'),lang==='zh-CN');
  $('raw').placeholder=t('placeholder');
  $('choices').innerHTML=[0,1,2].map(i=>`<button data-sample="${i}">${icon('chart')}<span>${t('sample'+i)}<small>${t('desc'+i)}</small></span></button>`).join('');
  status(); refresh();
}
function switchLanguage(next,save=true){
  lang=next;
  localize();
  if(save)try{localStorage.setItem(pref,next);}catch{status('fallback');}
}
$('en').onclick=()=>switchLanguage('en');
$('zh').onclick=()=>switchLanguage('zh-CN');
window.addEventListener('storage',e=>{if(e.key===pref)switchLanguage(e.newValue==='zh-CN'?'zh-CN':'en',false);});
function changed(){
  pristine=false;status();
}
function chooseView(v){
  tab=v;
  const chart=v==='chart';
  pressed($('chartView'),chart);pressed($('tableView'),!chart);
  $('chartPane').hidden=!chart||!model;
  $('tablePane').hidden=chart||!model;
  if(!chart&&model) table();
}
$('chartView').onclick=()=>chooseView('chart');
$('tableView').onclick=()=>chooseView('table');
$('title').oninput=e=>{model.title=e.target.value; changed();fitTitle();draw();};
const compact=()=>$('chartPane').parentElement.clientWidth<790;
window.addEventListener('resize',()=>{fitTitle();hideTip();if(compact()!==$('plot').classList.contains('compact'))draw();});
$('toggleLegend').onclick=()=>{model.legend=model.legend===false;changed();draw();};
function refresh(){
  $('empty').hidden=!!model;
  $('title').parentElement.parentElement.hidden=!model;
  $('badge').hidden=!fromSample;
  $('title').value=model?.title||'';
  $('title').placeholder=t('untitled');
  fitTitle(); settings();chooseView(tab);draw();
}
function dropdown(id,value,options,label,translate=false){
  return `<select id="${id}" aria-label="${esc(label)}">${options.map(k=>`<option value="${esc(k)}"${value===k?' selected':''}>${esc(translate?t(k):k)}</option>`).join('')}</select>`;
}
function iconButton(id,name,label){
  return `<button id="${id}" class="quiet" title="${esc(label)}" aria-label="${esc(label)}">${icon(name)}</button>`;
}
function toggle(i,focus){
  const s=model.series[i];
  s.hidden=!s.hidden; changed();settings();draw();
  $(focus)?.focus({preventScroll:true});
}
function settings(){
  const el=$('settings');
  if(!model){el.textContent=t('emptyHint');return;}
  const {series,x}=model;
  const extra=keys().filter(k=>k!==x&&!series.some(s=>s.field===k));
  el.innerHTML=`<label>${t('xField')}<span class="field">${icon('x')}${dropdown('x',x,keys(),t('xField'))}</span></label>
    <div class="settingTop"><span>${t('series')}</span><small>${series.length} / 4</small></div>`+
    series.map((s,i)=>{
      const name=' '+(i+1);
      return `<div class="series">
        <div class="seriesHead">
          <div class="field">${symbol(s,i)}${dropdown('field'+i,s.field,keys().filter(k=>k!==x),t('field')+name)}</div>
          <div class="rowActions">${iconButton('visible'+i,s.hidden?'off':'eye',t(s.hidden?'show':'hide')+' '+s.field)}
          ${series.length>1?iconButton('remove'+i,'close',t('remove')+' '+s.field):''}</div>
        </div>
        <div class="pair"><label>${t('type')}${dropdown('type'+i,s.type,['bar','line'],t('type')+name,true)}</label>
          <label>${t('axis')}${dropdown('axis'+i,s.axis,['left','right'],t('axis')+name,true)}</label></div>
        <div class="pair"><label>${t('unitLabel')}<input maxlength="16" id="unit${i}" aria-label="${t('unitLabel')+name}" value="${esc(s.unit)}"></label></div>
      </div>`;
    }).join('')+(series.length<4&&extra.length?`<button id="addSeries">${icon('plus')}${t('add')}</button>`:'');
  const update=id=>{changed();settings();draw();if(tab==='table')table();$(id)?.focus({preventScroll:true});};
  $('x').onchange=e=>{
    const other=series.find(s=>s.field===e.target.value);
    if(other)other.field=x;
    model.x=e.target.value;update('x');
  };
  series.forEach((s,i)=>{
    for(const k of ['field','type','axis']) $(k+i).onchange=e=>{
      if(k==='field'){
        const other=series.find(other=>other.field===e.target.value);
        if(other)other.field=s.field;
      }
      s[k]=e.target.value; update(k+i);
    };
    $('unit'+i).oninput=e=>{s.unit=e.target.value;changed();draw();if(tab==='table')table();};
    $('visible'+i).onclick=()=>toggle(i,'visible'+i);
    if($('remove'+i))$('remove'+i).onclick=()=>{series.splice(i,1);update('field'+Math.max(0,i-1));};
  });
  if($('addSeries'))$('addSeries').onclick=()=>{
    series.push({field:extra[0],type:'line',axis:series[0].axis,unit:series[0].unit});
    update('field'+(series.length-1));
  };
}
function draw(){
  result=null;hideTip();
  $('meta').textContent=model?model.data.length+' '+t('rows')+'  ·  '+keys().length+' '+t('cols'):'';
  $('legend').hidden=model?.legend===false;
  $('toggleLegend').textContent=t($('legend').hidden?'showLegend':'hideLegend');
  $('toggleLegend').setAttribute('aria-expanded',String(!$('legend').hidden));
  $('legend').innerHTML=model?model.series.map((s,i)=>
    `<button id="legend${i}" aria-pressed="${!s.hidden}" title="${t(s.hidden?'show':'hide')}">${symbol(s,i)}<span>${esc(s.field)}</span><small>${t(s.axis)}</small></button>`).join(''):'';
  model?.series.forEach((_,i)=>$('legend'+i).onclick=()=>toggle(i,'legend'+i));
  $('warning').hidden=true;
  $('plot').classList.toggle('compact',compact());
  if(model)try{result=render(model,lang,compact());}catch(e){
    $('warning').textContent=e.message;
    $('warning').hidden=false;
  }
  $('plot').innerHTML=result?.plot||'';
  $('note').classList.toggle('dual',!!result?.dual);
  const hint=!fromSample&&result?.entries.some(s=>s.unit==='1');
  $('noteText').textContent=(hint?t('unitHint')+' ':'')+t(result?result.dual?'dual':'single':'invalid');
  $('export').disabled=$('recipe').disabled=!result;
}
function hideTip(){$('tip').hidden=$('guide').hidden=true;}
$('plot').onmouseleave=hideTip;
$('plot').onmousemove=e=>{
  if(!result)return;
  const {left,pitch,entries}=result;
  const rect=$('plot').getBoundingClientRect();
  const x=e.clientX-rect.left,y=e.clientY-rect.top;
  const i=Math.floor((x*1000/rect.width-left)/pitch);
  if(i<0||i>=model.data.length||y<rect.height*.12||y>rect.height*.82)return hideTip();
  const row=model.data[i],tip=$('tip');
  tip.innerHTML=`<strong>${esc(row[model.x])}</strong>`+entries.map(s=>
    `<div><span>${esc(s.field)}</span><b>${s.values[i]===null?t('gap'):esc(row[s.field]+' '+s.unit)}</b></div>`).join('');
  $('guide').style.left=(left+(i+.5)*pitch)/10+'%';
  $('guide').hidden=tip.hidden=false;
  tip.style.left=Math.max(0,x+tip.offsetWidth+24<rect.width?x+18:x-tip.offsetWidth-18)+'px';
  tip.style.top=Math.max(0,Math.min(rect.height-tip.offsetHeight,y-tip.offsetHeight/2))+'px';
};
function table(){
  const cols=keys(), box=$('tableBox');
  const {scrollLeft,scrollTop}=box;
  $('row').disabled=model.data.length>=120;
  box.innerHTML=`<table><caption>${t('raw')}</caption><thead><tr><th scope="col">#</th>${cols.map(k=>{
      const s=model.series.find(v=>v.field===k);
      return '<th scope="col">'+esc(k)+(s?' · '+esc(s.unit)+' ('+t(s.axis)+')':'')+'</th>';
    }).join('')}<th scope="col" aria-label="${t('del')}">−</th></tr></thead><tbody>`+
    model.data.map((row,i)=>`<tr><th scope="row">${i+1}</th>${cols.map((k,j)=>`<td><input data-row="${i}" data-col="${j}" aria-label="${esc(k)+' '+(i+1)}" maxlength="160" value="${esc(row[k]??'')}"></td>`).join('')}<td>${iconButton('del'+i,'close',t('del')+' '+(i+1))}</td></tr>`).join('')+'</tbody></table>';
  box.scrollLeft=scrollLeft;box.scrollTop=scrollTop;
  box.oninput=e=>{
    const {row,col}=e.target.dataset;
    model.data[row][cols[col]]=e.target.value;changed();draw();
  };
  model.data.forEach((_,i)=>$('del'+i).onclick=()=>confirmChange(()=>{
    model.data.splice(i,1);changed();if(!model.data.length)model=null;refresh();
  },true));
}
$('row').onclick=()=>{
  model.data.push(Object.fromEntries(keys().map(k=>[k,'']))); changed();table();draw();
  document.querySelector('tbody tr:last-child input').focus();
};
function confirmChange(fn,force=false){
  if(model&&(!pristine||force)){pending=fn;$('confirmDialog').showModal();}
  else fn();
}
$('replace').onclick=()=>{$('confirmDialog').close();pending();pending=null;};
function load(next,sampleData){
  model=next;pristine=fromSample=sampleData;tab='chart';status();refresh();
}
$('clear').onclick=()=>confirmChange(()=>load(null,false),true);
$('help').onclick=()=>$('helpDialog').showModal();
$('samples').onclick=()=>$('sampleDialog').showModal();
$('choices').onclick=e=>{
  const button=e.target.closest('button');
  if(!button)return;
  $('sampleDialog').close();
  confirmChange(()=>load(sample(Number(button.dataset.sample)),true));
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('paste').onclick=$('start').onclick=()=>{
  $('inputError').textContent='';$('importDialog').showModal();$('raw').focus();
};
$('browse').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  $('apply').disabled=$('browse').disabled=$('raw').disabled=true;
  $('inputError').textContent=t('busy');
  try{
    if(file.size>524288){$('inputError').textContent=t('size');return;}
    $('raw').value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    $('inputError').textContent='';
  }catch{$('inputError').textContent=t('fileError');}
  finally{$('apply').disabled=$('browse').disabled=$('raw').disabled=false;}
};
$('apply').onclick=()=>{
  try{
    const parsed=parse($('raw').value,lang);
    const next=Array.isArray(parsed)?suggest(parsed):parsed;
    confirmChange(()=>{
      $('importDialog').close();$('raw').value='';
      load(next,false);status('loaded');
    });
  }catch(e){$('inputError').textContent=e.message;}
};
function download(ext,mime,content){
  const url=URL.createObjectURL(new Blob([content],{type:mime+';charset=utf-8'}));
  const link=document.createElement('a');
  link.download='LXSeriesKestrel.'+ext;link.href=url;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('recipe').onclick=()=>{download('json','application/json',JSON.stringify(model));status('saved');};
$('export').onclick=()=>{download('svg','image/svg+xml',render(model,lang).svg);status('exported');};
localize();
