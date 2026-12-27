'use strict';
const $=id=>document.getElementById(id);
const words={
  offline:['Offline','离线运行'],example:['Load example','载入示例'],help:['Method','计算方法'],title:['Run distributions','调用性能分布'],
  export:['Export','导出'],import:['Import data','导入数据'],plot:['Box plots','箱线图'],metric:['Metric','指标'],unit:['Unit','单位'],
  sort:['Sort by','排序'],median:['Median','中位数'],iqr:['IQR','四分位距'],count:['Runs','样本数'],group:['Group','实验组'],
  middle:['Middle 50%','中间 50%'],point:['Outlier','离群点'],records:['Run details','记录明细'],outliers:['Outliers','离群样本'],
  summary:['Group summary','分组摘要'],checks:['Data checks','数据检查'],remap:['Field mapping','字段映射'],
  hint:['Select a hollow point to inspect its source row.','点击空心圆可查看原始记录。'],algorithm:['Type 7 quartiles  ·  1.5 × IQR fences','第 7 型分位数  ·  1.5 倍四分位距围栏'],
  intro:['Choose a UTF-8 CSV or JSON file, or paste records below. The first CSV row contains field names. JSON must be an array of flat objects.','选择 UTF-8 编码的 CSV 或 JSON 文件，也可以粘贴记录。CSV 首行为列名，JSON 须为扁平对象数组。'],
  browse:['Choose file','选择文件'],paste:['CSV or JSON','CSV 或 JSON'],limits:['Up to 1 MiB, 10,000 records, 60 groups and 64 columns. Data stays in this tab.','最多 1 MiB、10000 条记录、60 组、64 列。数据仅在当前标签页处理。'],
  mapping:['Choose distinct columns. Group and measurement are required. Inspect the first record below.','每个字段须对应不同的列。实验组和数值必选。下方可预览首条记录。'],
  back:['Back','返回'],map:['Review fields','核对字段'],analyze:['Analyze','开始分析'],trace:['Sample inspector','样本详情'],prev:['Previous','上一条'],next:['Next','下一条'],
  sample:['Sample data','合成示例'],local:['Imported data','已导入数据'],origin:['Source','来源'],run:['valid run','个有效样本'],runs:['valid runs','个有效样本'],one:['group','组'],groups:['groups','组'],
  filter:['Groups','筛选组'],row:['Source row','原始行号'],index:['Array position','数组序号'],id:['Sample ID','样本编号'],time:['Time','时间'],value:['Measurement','数值'],
  low:['Lower whisker','下须端'],high:['Upper whisker','上须端'],lower:['Lower fence','下围栏'],upper:['Upper fence','上围栏'],fence:['Fence','围栏值'],
  above:['High','偏高'],below:['Low','偏低'],direction:['Side','位置'],notes:['Notes','说明'],none:['No valid values','无有效数值'],
  small:['Small sample','小样本'],ties:['Ties','并列值'],constant:['Constant','常量'],noOut:['No values fall outside the fences.','没有超出围栏的样本。'],
  empty:['No valid values. Review the field mapping and data checks.','没有有效数值，请检查字段映射和数据检查结果。'],
  allGood:['All rows in this comparison have valid measurements.','本次比较中所有记录的数值均有效。'],
  missing:['Missing value','数值缺失'],number:['Invalid decimal or out of range','无效十进制数或超出范围'],noUnit:['Missing unit','单位缺失'],noGroup:['Missing group','实验组缺失'],
  raw:['Original record','原始记录'],reason:['Reason','原因'],open:['Inspect','查看'],close:['Close','关闭'],unused:['Not mapped','不映射'],choose:['Choose a column','选择列'],
  mixed:['Multiple units detected. Only the chosen unit will be analyzed. No conversion is applied.','检测到多个单位。只分析选中的单位，不进行换算。'],
  fixed:['Unit label (optional)','单位标签（可选）'],reading:['Reading file…','正在读取文件…'],working:['Preparing records…','正在处理数据…'],
  replace:['Replace your current data and filters? Export anything you need before continuing.','要替换当前数据和筛选条件吗？如需保留，请先导出。'],
  pasted:['Pasted records','粘贴记录'],apply:['Apply filters','应用筛选'],pick:['Choose at least one group.','请至少选择一个组。'],all:['Select all','全选'],
  latency:['Latency','延时'],throughput:['Throughput','吞吐量'],legendText:['Box = middle 50% · Line = median · Circle = outlier','箱体为中间 50% · 竖线为中位数 · 圆圈为离群值'],
  detail:['A flag is a reason to investigate, not a failed run.','标记提示需要回查，不能据此判定调用失败。'],
  method1:['For sorted values, use the zero-based position (n − 1) × p. Interpolate between the adjacent observations at p = 0.25, 0.5 and 0.75. IQR = Q3 − Q1.','将数值升序排列，按从零开始的位置 (n − 1) × p 取值。在 p = 0.25、0.5 和 0.75 处对相邻观测值线性插值。四分位距 IQR = Q3 − Q1。'],
  method2:['Only values below Q1 − 1.5 × IQR or above Q3 + 1.5 × IQR are flagged. Whiskers end at the most extreme observations inside or on these fences. Ties count separately. Overlapping points are listed below the chart.','只标记小于 Q1 − 1.5 × IQR 或大于 Q3 + 1.5 × IQR 的数值。箱须落在围栏内或恰好位于围栏上的最远样本。并列样本独立计数，重叠的点可在图下逐条查看。'],
  method3:['Groups with fewer than five observations need caution. Empty or invalid measurements are excluded. CSV locators count physical lines including the header. JSON positions start at 1. The chart rounds to six significant digits. Use exports for precision.','少于 5 个观测值的组需谨慎解释。排除空值和无效数值。CSV 按含表头的物理起始行定位，JSON 数组序号从 1 开始。图中取六位有效数字，精确值请查看导出文件。'],
  save:['Exports reflect the current metric, unit and groups. The JSON index contains sample IDs, values, times and row references. Review it before sharing.','导出当前指标、单位和筛选组。JSON 索引包含编号、数值、时间和原始行号，分享前请核实。'],
  svg:['Box plot · SVG','箱线图 · SVG'],csv:['Group summary · CSV','分组摘要 · CSV'],json:['Outlier index · JSON','离群索引 · JSON'],
  saved:['Download requested','已请求下载'],excluded:['filtered rows','条已筛除'],invalid:['invalid rows','条无效记录'],ids:['rows use a source locator instead of an ID','条记录缺少编号，以原始位置定位'],
  smallNote:['Some groups have fewer than 5 valid observations. See Group summary.','部分实验组有效记录不足 5 条。请查看分组摘要。'],
  errorFile:['Cannot read this file. Choose a UTF-8 CSV or JSON file.','无法读取此文件。请选择 UTF-8 编码的 CSV 或 JSON 文件。'],
  unitHelp:['Keep a unit column mapped when units vary. Without one, only compare measurements in the same unit.','若单位不同，请务必映射单位列。无单位列时只比较单位一致的数值。'],
  confirmDraft:['Replace the records in the input box?','要替换输入框中的记录吗？'],another:['Change the unit or review field mapping.','请切换单位或检查字段映射。']
};
const paths={
  upload:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14',
  flask:'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
  filter:'M3 5h18M6 12h12M10 19h4',sliders:'M3 7h5m4 0h9M3 17h9m4 0h5M8 5h4v4H8zM12 15h4v4h-4z',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4',
  close:'M6 6l12 12M6 18 18 6',up:'M12 20V4M5 11l7-7 7 7',down:'M12 4v16M5 13l7 7 7-7',
  pointer:'M5 4l15 7-7 2-2 7z',arrow:'M4 12h16m-6-6 6 6-6 6',
  chart:'M3 7h18M3 17h18M6 4h8v6H6zM10 14h7v6h-7z'
};
const icon=k=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
let lang='en';
const storageKey='LXTraceSumac.language';
try{if(localStorage.getItem(storageKey)==='zh-CN')lang='zh-CN';}catch{}
const t=k=>words[k][lang==='en'?0:1];
const localized=(k,v)=>k==='latency'||k==='throughput'?t(k):v;
function demo(){
  // Each row is synthetic. Keep measurements as source observations, not summary statistics.
  const profiles=[
    ['Aster Mini',[92,111,131,149,155,169,180,192,202,206,218,222,230,248,253,263,271,285,307,316,349,386,525,610]],
    ['Birch 7B',[140,176,194,205,221,239,243,260,273,282,295,310,324,358,366,380,389,401,427,459,482,503,535,728]],
    ['Cedar Chat',[210,244,258,290,305,327,354,369,378,406,422,431,445,460,495,514,522,528,544,560,591,638,674,706]],
    ['Maple Pro',[149,320,380,401,426,447,466,481,498,520,551,570,576,607,611,618,662,680,720,744,770,819,915,1092]],
    ['Juniper XL',[220,493,558,568,599,619,637,644,681,702,720,736,752,776,801,826,872,890,919,941,955,985,1032,1146]]
  ];
  const rows=[];
  profiles.forEach(([model,values],i)=>values.forEach((latency,j)=>{
    const k=24*i+j;
    rows.push({model,id:'RUN-'+(1001+k),latency,throughput:Math.round(120000/(latency+80)*10)/10,
      time:'2026-06-12 '+(10+Math.floor(k/60))+':'+String(k%60).padStart(2,'0')+':12'});
  }));
  return JSON.stringify(rows,null,2);
}
let ds,raw,mapping,sample,filename,fixed,chosenUnit,groups,view,page,report,svg,selected;
let draft,draftName,draftSample,draftMap,draftUnit,stage,mode,problem,toastTimer;
const metricName=()=>sample?localized(mapping.value,mapping.value):mapping.value;
const rowName=()=>t(report.format==='csv'?'row':'index');
function notify(msg){
  clearTimeout(toastTimer);$('status').textContent=msg;
  toastTimer=setTimeout(()=>{$('status').textContent='';},2600);
}
function options(node,keys,current,display=k=>k){
  node.replaceChildren(...keys.map(k=>new Option(display(k),k)));
  node.value=current;
}
function install(data,text,name,isSample,map,unit){
  ds=data; raw=text;filename=name;sample=isSample;mapping=map;
  fixed=map.unit?'':unit;chosenUnit=unit;groups=undefined;page=0;view='outliers';$('sort').value='median';
  render();
  if(!report.valid||report.issues.length){view='checks';renderTable();}
}
function example(){
  const str=demo(),data=Trace.parse(str);
  install(data,str,'agent-bench.json',true,Trace.infer(data.fields),'ms');
}
function setLang(next,save=true){
  lang=next;document.documentElement.lang=lang;
  if(save)try{localStorage.setItem(storageKey,lang);}catch{}
  document.title='LXTraceSumac · '+t('title');
  $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang==='zh-CN');
  document.querySelectorAll('[data-t]').forEach(el=>{el.innerHTML=(el.dataset.i?icon(el.dataset.i):'')+esc(t(el.dataset.t));});
  document.querySelectorAll('.x').forEach(b=>{b.innerHTML=icon('close');b.setAttribute('aria-label',t('close'));});
  document.querySelectorAll('.swap').forEach(b=>{b.textContent=lang==='en'?'简体中文':'English';});
  $('status').textContent='';
  if(ds)render();
  if($('trace').open)inspector();
  if($('load').open){if(stage)fields();$('problem').textContent=problem?Trace.explain(problem,lang):'';}
  if($('tools').open)panel(mode,true);
}
function render(){
  const blocked=[mapping.group,mapping.id,mapping.time,mapping.unit];
  const metrics=ds.fields.filter(k=>!blocked.includes(k));
  options($('metric'),metrics,mapping.value,k=>sample?localized(k,k):k);
  const units=Trace.units(ds,mapping.unit);
  $('unitBox').hidden=units.length<=1;
  if(units.length)options($('unit'),units,chosenUnit);
  const config={mapping,unit:chosenUnit||undefined,sort:$('sort').value};
  const full=Trace.compute(ds,config);
  report=groups?Trace.compute(ds,{...config,groups}):full;
  const r=report;
  $('filter').innerHTML=icon('filter')+esc(t('filter'))+' · '+r.groups.length+(groups?' / '+full.groups.length:'');
  $('filter').disabled=full.groups.length<2;
  $('meta').innerHTML=(sample?'<b class="badge">'+t('sample')+'</b>':icon('file'))+
    '<span>'+esc(filename||t('pasted'))+'</span><span>'+r.valid+' '+t(r.valid===1?'run':'runs')+'</span><span>'+r.groups.length+' '+t(r.groups.length===1?'one':'groups')+'</span>';
  const notes=[];
  if(units.length>1)notes.push(t('mixed'));
  if(r.excluded)notes.push(r.excluded+' '+t('excluded'));
  if(r.issues.length)notes.push(r.issues.length+' '+t('invalid'));
  if(r.missingIds)notes.push(r.missingIds+' '+t('ids'));
  if(r.groups.some(g=>g.small||!g.n))notes.push(t('smallNote'));
  $('warning').hidden=!notes.length;$('warning').textContent=notes.join(' · ');
  const graphic=r.valid?plotFor(r,lang,t,metricName(),sample):null;
  $('plot').innerHTML=graphic?.live||'<p class="empty">'+t('empty')+'</p>';svg=graphic?.svg;
  $('hint').innerHTML=(r.outliers.length?icon('pointer')+t('hint'):t(r.valid?'noOut':'another'));
  renderTable();
}
function badge(o){
  const high=o.side==='high';
  return '<span class="tag '+o.side+'">'+icon(high?'up':'down')+t(high?'above':'below')+'</span>';
}
function fence(o){
  const group=report.groups.find(g=>g.name===o.group);
  return o.side==='high'?group.upper:group.lower;
}
function renderTable(){
  const r=report,n=12;
  for(const [key,count] of [['outliers',r.outliers.length],['summary',r.groups.length],['checks',r.issues.length]]){
    $(key).innerHTML=t(key)+' <b>'+count+'</b>';$(key).setAttribute('aria-pressed',view===key);
  }
  const unit=r.unit?' ('+r.unit+')':'';
  const list=view==='summary'?r.groups:view==='checks'?r.issues:r.outliers;
  let heads,number=[],rows='';
  page=Math.max(0,Math.min(page,Math.ceil(list.length/n)-1));
  if(view==='summary'){
    heads=[t('group'),t('count'),t('low'),'Q1',t('median'),'Q3',t('high'),t('iqr'),t('outliers'),t('notes')];number=[1,2,3,4,5,6,7,8];
  }else if(view==='outliers'){
    heads=[t('id'),t('group'),metricName()+unit,t('fence'),t('direction'),t('time'),rowName(),t('open')];number=[2,3,6];
  }else heads=[rowName(),t('group'),t('id'),t('reason')];
  const cell=(html,i,tag='td')=>'<'+tag+(number.includes(i)?' class="num"':'')+'>'+html+'</'+tag+'>';
  list.slice(page*n,page*n+n).forEach((o,i)=>{
    let values;
    if(view==='summary'){
      values=[esc(o.name),o.n,...[o.low,o.q1,o.median,o.q3,o.high,o.iqr].map(fmt),o.outlierCount,flags(o,t)];
    }else if(view==='outliers'){
      const action='<button class="link" data-index="'+(i+page*n)+'"';
      values=[action+'>'+esc(o.id||'#'+o.row)+'</button>',esc(o.group),'<strong>'+fmt(o.value)+'</strong>',fmt(fence(o)),badge(o),
        esc(o.time||'—'),o.row,action+' aria-label="'+esc(t('open')+' '+rowName()+' '+o.row)+'">'+icon('arrow')+'</button>'];
    }else values=[o.row,esc(o.group||'—'),esc(o.id||'—'),t(({unit:'noUnit',group:'noGroup'})[o.reason]||o.reason)];
    rows+='<tr>'+values.map((v,j)=>cell(v,j)).join('')+'</tr>';
  });
  $('table').innerHTML=rows?'<table><caption class="sr">'+esc(t(view)+' · '+metricName()+unit)+'</caption><thead><tr>'+
    heads.map((h,i)=>cell(esc(h),i,'th')).join('')+'</tr></thead><tbody>'+rows+'</tbody></table>':
    '<p class="empty">'+t(view==='checks'?'allGood':'noOut')+'</p>';
  $('pages').innerHTML=list.length>n?'<button id="earlier">'+t('prev')+'</button>'+(page+1)+' / '+Math.ceil(list.length/n)+'<button id="later">'+t('next')+'</button>':'';
  if(list.length>n){
    $('earlier').disabled=page===0;$('later').disabled=(page+1)*n>=list.length;
    for(const id of ['earlier','later'])$(id).onclick=()=>{page+=id==='earlier'?-1:1;renderTable();$('table').focus();};
  }
}
function inspector(){
  const r=report,o=r.outliers[selected],g=r.groups.find(g=>g.name===o.group);
  document.querySelectorAll('.point').forEach(b=>b.setAttribute('aria-current',Number(b.dataset.index)===selected));
  const record=ds.rows.find(a=>a.row===o.row).raw;
  const pairs=[[t('id'),o.id||'#'+o.row],[t('group'),o.group],[rowName(),o.row],[t('time'),o.time||'—'],
    [t('median'),g.median],[t('iqr'),g.iqr],[t(o.side==='high'?'upper':'lower'),fence(o)]];
  $('evidence').innerHTML='<div class="readout"><strong>'+esc(o.value+' '+r.unit)+'</strong>'+badge(o)+'</div><small>'+
    esc(metricName()+' · '+(sample?t('sample'):filename||t('pasted')))+'</small><dl>'+
    pairs.map(([key,value])=>'<dt>'+key+'</dt><dd>'+esc(value)+'</dd>').join('')+'</dl><h3>'+t('raw')+
    '</h3><pre tabindex="0">'+esc(JSON.stringify(record,null,2))+'</pre><p>'+t('detail')+'</p>';
  $('position').textContent=(selected+1)+' / '+r.outliers.length;
  $('prev').disabled=selected===0;$('next').disabled=selected===r.outliers.length-1;
}
function save(kind){
  const index={source:sample?'sample':'import',format:report.format,metric:report.metric,unit:report.unit,
    locator:report.format==='csv'?'csv-start-line-1':'array-position-1',method:report.method,multiplier:1.5,
    groups:report.groups.map(g=>g.name),outliers:report.outliers.map(o=>({...o,fence:fence(o)}))};
  const body=kind==='svg'?svg:kind==='json'?JSON.stringify(index,null,2):summaryCsv(report,t,sample);
  const mime={svg:'image/svg+xml',csv:'text/csv',json:'application/json'};
  const url=URL.createObjectURL(new Blob([body],{type:mime[kind]+';charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='LXTraceSumac-'+(sample?'sample-':'')+({svg:'plot',csv:'summary',json:'outliers'})[kind]+'.'+kind;
  a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);$('tools').close();notify(t('saved'));
}
function panel(key,refresh=false){
  mode=key;
  const body=$('content');
  $('toolsTitle').textContent=t(key);
  if(key==='export'){
    body.innerHTML='<p>'+t('save')+'</p>'+['svg','csv','json'].map(k=>'<button id="save'+k+'" '+(k==='svg'&&!svg?'disabled':'')+'>'+icon('download')+t(k)+'</button>').join('');
    for(const k of ['svg','csv','json'])$('save'+k).onclick=()=>save(k);
  }else if(key==='help'){
    body.innerHTML='<h3>'+t('algorithm')+'</h3>'+['method1','method2','method3','unitHelp','detail'].map(k=>'<p>'+t(k)+'</p>').join('');
  }else{
    const names=Trace.compute(ds,{mapping,unit:chosenUnit||undefined,sort:$('sort').value}).groups.map(g=>g.name);
    const checked=()=>Array.from(body.querySelectorAll('input:checked'),n=>names[Number(n.value)]);
    const current=refresh?checked():groups||names;
    body.innerHTML='<div class="options">'+names.map((name,i)=>'<label><input type="checkbox" value="'+i+'" '+(current.includes(name)?'checked':'')+'>'+esc(name)+'</label>').join('')+
      '</div><p role="alert" id="selection"></p><div class="end"><button id="all">'+t('all')+'</button><button id="apply" class="primary">'+t('apply')+'</button></div>';
    $('all').onclick=()=>body.querySelectorAll('input').forEach(el=>el.checked=true);
    $('apply').onclick=()=>{
      const selected=checked();
      if(!selected.length){$('selection').textContent=t('pick');return;}
      groups=selected.length===names.length?undefined:selected;page=0;render();$('tools').close();
    };
  }
  if(!refresh)$('tools').showModal();
}
function fields(){
  const units=Trace.units(draft,draftMap.unit);
  if(units.length&&!units.includes(draftUnit))draftUnit=units[0];
  const block=$('fields');block.replaceChildren();
  for(const key of ['group','value','id','time','unit','label']){
    const wrapper=document.createElement('label');
    const needed=key==='group'||key==='value';
    wrapper.textContent=(key==='label'?t(units.length?'unit':'fixed'):t(key))+(needed?' *':'');
    const entry=document.createElement(key==='label'&&!units.length?'input':'select');
    entry.id='m'+key;
    if(key==='label'){
      if(units.length)options(entry,units,draftUnit);
      else{entry.value=draftUnit;entry.maxLength=256;entry.disabled=!!draftMap.unit;}
      entry.oninput=()=>{draftUnit=entry.value;};
    }else{
      options(entry,['',...draft.fields],draftMap[key],k=>k||t(needed?'choose':'unused'));
      entry.onchange=()=>{
        draftMap[key]=entry.value;
        if(key==='unit'||(draftSample&&key==='value')){
          draftUnit=draftSample?(draftMap.value==='latency'?'ms':draftMap.value==='throughput'?'tokens/s':''):'';
          fields();$(entry.id).focus();
        }
      };
    }
    wrapper.append(entry);block.append(wrapper);
  }
  $('mixed').textContent=t(units.length>1?'mixed':'unitHelp');
  $('peek').textContent=JSON.stringify(draft.rows[0].raw,null,2);
}
function step(review){
  stage=review;
  $('entry').hidden=$('map').hidden=review;
  $('mapping').hidden=$('back').hidden=$('analyze').hidden=!review;
  $('problem').textContent='';problem=null;
  if(review)fields();
}
function issue(e){problem=e;$('problem').textContent=Trace.explain(e,lang);}
function begin(remap){
  if(remap){
    draft=ds;draftName=filename;draftSample=sample;draftMap={...mapping};draftUnit=chosenUnit;
    $('source').value=raw;$('filename').textContent=filename;
  }else{
    draft=null;draftName='';draftSample=false;draftUnit='';$('source').value='';$('filename').textContent='';
  }
  step(remap);$('load').showModal();
  $(remap?'mgroup':'source').focus();
}
function unitFor(k){return k==='latency'?'ms':k==='throughput'?'tokens/s':'';}
$('en').onclick=()=>setLang('en');$('zh').onclick=()=>setLang('zh-CN');
document.querySelectorAll('.swap').forEach(b=>b.onclick=()=>setLang(lang==='en'?'zh-CN':'en'));
document.querySelectorAll('.x').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('example').onclick=()=>{if(sample||confirm(t('replace')))example();};
for(const key of ['filter','export','help'])$(key).onclick=()=>panel(key);
for(const key of ['outliers','summary','checks'])$(key).onclick=()=>{view=key;page=0;renderTable();};
$('metric').onchange=()=>{
  mapping.value=$('metric').value;
  if(!mapping.unit)chosenUnit=sample?unitFor(mapping.value):'';
  page=0;render();
};
$('unit').onchange=()=>{
  const unit=$('unit').value;
  try{Trace.compute(ds,{mapping,unit});}
  catch(e){$('unit').value=chosenUnit;notify(Trace.explain(e,lang));return;}
  chosenUnit=unit;groups=undefined;page=0;render();
};
$('sort').onchange=()=>{page=0;render();};
$('plot').onclick=$('table').onclick=e=>{
  const target=e.target.closest('[data-index]');if(!target)return;
  selected=Number(target.dataset.index);inspector();$('trace').showModal();
};
$('prev').onclick=()=>{selected--;inspector();};
$('next').onclick=()=>{selected++;inspector();};
$('trace').onclose=()=>document.querySelectorAll('.point').forEach(b=>b.removeAttribute('aria-current'));
$('import').onclick=()=>begin(false);
$('remap').onclick=()=>begin(true);
$('browse').onclick=()=>{$('file').value='';$('file').click();};
$('source').oninput=()=>{draftName='';draftSample=false;draftUnit='';$('filename').textContent='';};
let serial=0;
$('load').onclose=()=>{serial++;$('map').disabled=$('browse').disabled=$('source').disabled=false;};
$('file').onchange=async()=>{
  const file=$('file').files[0];if(!file)return;
  if(file.size>1048576){issue({code:'size'});return;}
  if($('source').value&&!confirm(t('confirmDraft')))return;
  const n=++serial;
  $('map').disabled=$('browse').disabled=$('source').disabled=true;
  $('problem').textContent=t('reading');
  try{
    const data=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(serial!==n)return;
    $('source').value=data;
    $('filename').textContent=draftName=file.name;draftSample=false;draftUnit='';problem=null;$('problem').textContent='';
  }catch{if(serial===n)$('problem').textContent=t('errorFile');}
  finally{if(serial===n)$('map').disabled=$('browse').disabled=$('source').disabled=false;}
};
$('map').onclick=async()=>{
  const n=++serial;
  const input=$('source').value;
  $('map').disabled=$('browse').disabled=$('source').disabled=true;$('problem').textContent=t('working');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(serial!==n)return;
  try{
    draft=Trace.parse(input);draftMap=Trace.infer(draft.fields);
    if(draftSample)draftUnit=unitFor(draftMap.value);
    step(true);$('mgroup').focus();
  }catch(e){issue(e);}finally{$('map').disabled=$('browse').disabled=$('source').disabled=false;}
};
$('back').onclick=()=>{step(false);$('source').focus();};
$('analyze').onclick=()=>{
  try{
    const unit=draftMap.unit?draftUnit:draftUnit.trim();
    Trace.compute(draft,{mapping:draftMap,unit:unit||undefined});
    if(!sample&&$('source').value!==raw&&!confirm(t('replace')))return;
    install(draft,$('source').value,draftName,draftSample,{...draftMap},unit);
    $('load').close();
  }catch(e){issue(e);}
};
setLang(lang,false);example();
