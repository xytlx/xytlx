'use strict';
(()=>{
const $=id=>document.getElementById(id);
const slot='LXTokenFolioChord.lang';
let lang='en';
try{if(localStorage.getItem(slot)==='zh-CN')lang='zh-CN'}catch{}
const t=(a,b)=>lang==='en'?a:b;
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const unknown=()=>t('Unknown','未知');
const label=s=>s?esc(s):unknown();
const numeral=x=>x.toLocaleString('en-US');
const usd=x=>x==null?unknown():x>0&&x<.01?'<$0.01':'$'+x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const compact=x=>x>=1e6?+(x/1e6).toFixed(2)+'M':x>=1000?+(x/1000).toFixed(1)+'K':numeral(x);
const paths={
  overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  ledger:'M5 3h15v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 0v18m4-13h5m-5 5h5',
  rates:'M4 6h5m4 0h7M4 17h9m4 0h3M9 4h4v4H9zM13 15h4v4h-4z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 2.9q-1 .5-1 2M12 17v.1',
  down:'m6 9 6 6 6-6',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
  date:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 10h18M8 3v4m8-4v4',
  compare:'M3 7h17l-4-4M21 17H4l4 4',
  folder:'M3 5h7l2 3h9v12H3z', model:'m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
  zone:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2Q3 12 12 22Q21 12 12 2',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6', close:'m6 6 12 12M6 18 18 6',
  total:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  input:'M4 12h13m-5-5 5 5-5 5M5 7V3h16v18H5v-4',
  cache:'M4 6c0-5 16-5 16 0S4 11 4 6v12c0 5 16 5 16 0V6M4 12c0 5 16 5 16 0',
  cost:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM15 8h-5a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H9M12 6v12',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',arrow:'M4 12h16m-6-6 6 6-6 6',
  check:'m4 11 5 5 11-11',activity:'M2 12h5l3-9 4 18 3-9h5'
};
const icon=k=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const button=(id,content,cls='',attrs='')=>`<button id="${id}" class="${cls}" ${attrs}>${content}</button>`;
const dm=86400000;
function plus(s,n){return new Date(Date.parse(s)+n*dm).toISOString().slice(0,10)}
function span(a,b){return Math.round((Date.parse(b)-Date.parse(a))/dm)+1}
function date(s,options={month:'short',day:'numeric'}){
  return new Date(s).toLocaleDateString(lang==='en'?'en-US':'zh-CN',{timeZone:'UTC',...options});
}
function period(a,b,year=true){
  if(a===b)return date(a,{year:'numeric',month:'short',day:'numeric'});
  if(a.slice(0,7)===b.slice(0,7))return t(date(a)+' – '+Number(b.slice(-2))+(year?', '+a.slice(0,4):''),(year?a.slice(0,4)+'年':'')+date(a)+'至'+Number(b.slice(-2))+'日');
  const fmt={day:'numeric',month:'short',year:year||a.slice(0,4)!==b.slice(0,4)?'numeric':undefined};
  return date(a,fmt)+' – '+date(b,fmt);
}
let seriesKey='total';
const drafts=new Map();
const rateError=()=>t('Invalid rates are treated as unknown. Use 0 to 1,000,000 with up to six decimal places.','无效单价按未知处理。请输入 0 至 1,000,000，最多六位小数。');
function rateInvalid(v){
  v=v.trim();
  return v!==''&&(!/^(?:\d+\.?\d*|\.\d+)$/.test(v)||v.split('.')[1]?.length>6||+v>1e6);
}
const selectedValue=r=>costMode?r.cost:seriesKey==='total'?r.total:r.counts[Number(seriesKey)];
let demo=true,data=Ledger.sample(),rates=data.rates,zone='UTC',view='overview',costMode=false,showPrior=true;
let rows,q,baseline,month,current,prior,notice='',page=0,busy=false;
const zones=['UTC','Asia/Shanghai','Asia/Tokyo','Asia/Kolkata','Asia/Singapore','Asia/Dubai','America/New_York','America/Chicago','America/Denver','America/Los_Angeles','America/Sao_Paulo','Europe/London','Europe/Paris','Europe/Berlin','Australia/Sydney','Pacific/Auckland',...(Intl.supportedValuesOf?.('timeZone')||[])];
function previous(a,b){return {from:plus(a,-span(a,b)),to:plus(a,-1)}}
function reset(){
  seriesKey='total';
  rows=Ledger.localize(data.rows,zone);
  let to=rows.at(-1).day;
  q={model:null,project:null,from:demo?plus(to,-29):rows[0].day,to};
  baseline=previous(q.from,to);
  month=to.slice(0,7)+'-01';page=0;costMode=false;showPrior=true;
}
function select(id,name,options,chosen,ico){
  return `<label class="select ${id}">${icon(ico)}<select aria-label="${name}" id="${id}">${options.map(([s,v])=>`<option value="${esc(v)}" ${chosen===v?'selected':''}>${esc(s)}</option>`).join('')}</select>${icon('down')}</label>`;
}
const choices=new WeakMap();
function values(k){
  if(!choices.has(data))choices.set(data,new Map());
  const cache=choices.get(data);
  if(!cache.has(k))cache.set(k,[...new Set(data.rows.map(r=>r[k]))].sort());
  return cache.get(k);
}
function filter(k,name,ico){return select(k,name,[[name,'*'],...values(k).map(x=>[x||unknown(),'v'+x])],q[k]===null?'*':'v'+q[k],ico)}
function render(){
  document.documentElement.lang=lang;
  const titles={overview:t('Usage overview','用量概览'),ledger:t('Usage ledger','用量明细'),rates:t('Model rates','模型单价')};
  document.title='LXTokenFolioChord · '+titles[view];
  document.querySelector('h1').textContent=titles[view];
  $('navigation').innerHTML=['overview','ledger','rates'].map((k,i)=>button(k,icon(k)+[t('Overview','概览'),t('Ledger','明细'),t('Rates','单价')][i],'',view===k?'aria-current="page"':'')).join('');
  $('help').innerHTML=icon('help')+t('Guide','指南');
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  $('tag').innerHTML='<i></i>'+(demo?t('Sample data','合成示例'):t('Imported','已导入'));
  $('tag').className=demo?'':'imported';
  $('import').innerHTML=icon('upload')+(busy?t('Reading…','读取中…'):t('Import logs','导入日志'));
  $('import').disabled=busy;
  $('offline').innerHTML=icon('lock')+t('Offline','本地离线');
  $('export').innerHTML=icon('download')+t('Export CSV','导出 CSV');
  $('privacy').innerHTML=icon('lock')+t('Offline · Your files stay on this device','离线运行 · 文件仅在本机处理');
  $('sample').textContent=t('Reload sample','重载示例');
  $('sample').disabled=busy;
  $('notice').textContent=({busy:t('Reading selected files locally…','正在本机读取所选文件…'),
    error:t('No usable events. Your previous data is intact. Select UTF-8 JSONL with dated usage records. See Guide for formats.','没有可计入的事件，原有数据已保留。请选择含时间和用量的 UTF-8 JSONL，格式见指南。'),
    limit:t('Batch too large. Select up to 64 MiB with ≤150,000 unique events, 500 models and 2,000 projects.','批次过大。请选择不超过 64 MiB、15 万条独立记录、500 个模型及 2,000 个项目的数据。'),
    storage:t('Language changed for this page. Browser storage is unavailable.','语言已在当前页面切换。浏览器存储不可用。'),
    loaded:t('Imported ','已导入 ')+numeral(rows.length)+t(' events. Open Ledger for import checks. Rates start blank.',' 条事件。导入检查见明细，初始单价为空。'),
    exported:t('CSV prepared for both periods. Empty estimates mean unknown.','已生成两个区间的 CSV。空白估算表示未知。')})[notice]||'';
  $('notice').className=['error','limit'].includes(notice)?'error':'';
  current=Ledger.report(rows,q,rates);
  prior=Ledger.report(rows,{...q,...baseline},rates);
  $('export').disabled=(!current.events&&!prior.events)||busy;
  $('export').title=t('Export both filtered periods, including project and model names','导出两个筛选区间，包含项目和模型名');
  const zoneNames={'Asia/Shanghai':'UTC+8 · '+t('Shanghai','上海')};
  $('filters').innerHTML=view==='rates'?'':button('range',icon('date')+esc(period(q.from,q.to))+icon('down'))+
    button('compare',icon('compare')+t('Compare','对照')+icon('down'),'','title="'+esc(period(baseline.from,baseline.to))+'"')+
    filter('project',t('All projects','全部项目'),'folder')+filter('model',t('All models','全部模型'),'model')+
    select('zone',t('Time zone','时区'),[...new Set(zones)].map(z=>[zoneNames[z]||z,z]),zone,'zone')+
    button('reset',icon('reset')+t('Reset','重置'),'link');
  $('screen').innerHTML=view==='rates'?rateTable():view==='ledger'?details():overview();
  if(view==='overview'&&current.events)plot();
}
function columns(){return [t('Input','输入'),t('Output','输出'),t('Cache read','缓存读取'),t('Cache write','缓存写入')]}
function diff(n,b){
  if(n==null||b==null||!b)return '';
  const d=(n/b-1)*100;
  return `<span class="change ${d<0?'fall':''}">${d<0?'↘':d>0?'↗':'='} ${Math.abs(d).toFixed(1)}%</span>`;
}
function metrics(){
  const fields=[t('Total tokens','Token 总量'),t('Input + output','输入与输出'),t('Cached tokens','缓存用量'),t('Est. cost','估算金额')];
  function parts(s){const [i,o,r,w]=s.counts;return [s.total,i+o,r+w,s.cost]}
  const a=parts(current),b=parts(prior);
  const [i,o,r,w]=current.counts;
  const descriptions=[numeral(current.events)+t(' usage events',' 条用量事件'),
    compact(i)+t(' in',' 输入')+'  ·  '+compact(o)+t(' out',' 输出'),
    compact(r)+t(' read',' 读取')+'  ·  '+compact(w)+t(' write',' 写入'),
    current.unknown?numeral(current.unknown)+t(' unpriced · ',' 条缺价 · ')+t('Edit rates','编辑单价'):t('USD · Estimate only','美元 · 仅供估算')];
  return `<div class="metrics">${fields.map((title,j)=>`<div class="metric"><div class="metricName">${icon(['total','input','cache','cost'][j])}${title}</div>
    <div class="reading"><strong id="${['total','direct','cached','amount'][j]}">${j===3?usd(a[j]):numeral(a[j])}</strong>${diff(a[j],b[j])}</div>
    ${j===3?button('editCost',descriptions[j]+icon('right'),'link'):`<small>${descriptions[j]}</small>`}</div>`).join('')}</div>`;
}
function empty(){return `<div id="empty" class="box">${icon('activity')}<h2>${t('No events in this selection','当前筛选没有事件')}</h2><p>${t('Try a different date range, project or model.','请更换日期区间、项目或模型。')}</p>${button('clearFilters',t('Reset filters','重置筛选'))}</div>`}
function overview(){
  if(!current.events)return empty();
  return metrics()+`<div class="charts"><section class="trend">
    <div class="bar"><h2>${t('Daily trend','每日趋势')}</h2><div class="switch">${button('tokenView',t('Tokens','用量'),'','aria-pressed="'+!costMode+'"')+button('costView',t('Cost','金额'),'','aria-pressed="'+costMode+'"')}</div></div>
    <div id="plot"></div>
    <div class="legends">${costMode?'':`<label class="series"><select id="series" aria-label="${t('Token series','用量图例')}">${[t('Total','总量'),...columns()].map((c,i)=>`<option value="${i?i-1:'total'}" ${(i?String(i-1):'total')===seriesKey?'selected':''}>${c}</option>`).join('')}</select>${icon('down')}</label>`}<span><i></i>${esc(period(q.from,q.to,false))}</span>${button('legend',`<i></i>${esc(period(baseline.from,baseline.to,false))}`,'','aria-pressed="'+showPrior+'" title="'+t('Show or hide comparison','显示或隐藏对照曲线')+'"')}
    <span class="prior">${t('Comparison','对照总计')} &nbsp; <b>${!prior.events?'—':costMode?usd(prior.cost):numeral(selectedValue(prior))}</b></span></div>
    </section>${calendar()}</div>${modelTable()}`;
}
function calendar(){
  const inMonth=Ledger.report(rows,{...q,from:month,to:month.slice(0,8)+'31'},rates);
  const vals=new Map(inMonth.daily.map(r=>[r.day,r.total]));
  const max=inMonth.daily.reduce((a,d)=>Math.max(a,d.total),1);
  const start=(new Date(month).getUTCDay()+6)%7;
  let cells='<span></span>'.repeat(start);
  for(let i=0;i<31;i++){
    const day=plus(month,i);
    if(day.slice(0,7)!==month.slice(0,7))break;
    const v=vals.get(day)||0;
    const caption=day+' · '+numeral(v)+t(' tokens',' 个 token');
    cells+=`<button data-day="${day}" class="heat h${Math.ceil(5*v/max)}" title="${caption}" aria-label="${caption}" ${!v?'disabled':''}>${i+1}</button>`;
  }
  return `<section class="box calendar"><div class="bar"><h2>${t('Activity','活跃日历')}</h2><div class="month">${button('prev',icon('left'),'','aria-label="'+t('Previous month','上个月')+'"')}${date(month,{month:'short',year:'numeric'})}${button('next',icon('right'),'','aria-label="'+t('Next month','下个月')+'"')}</div></div>
    <div class="days">${t('M T W T F S S','一 二 三 四 五 六 日').split(' ').map(x=>'<span>'+x+'</span>').join('')}${cells}</div>
    <div class="scale"><b>${inMonth.daily.length} ${t('active days','个活跃日')}</b><span>${t('Less','少')}</span>${[1,2,3,4,5].map(x=>`<i class="h${x}"></i>`).join('')}<span>${t('More','多')}</span></div></section>`;
}

function plot(){
  const host=$('plot');
  if(!host)return;
  if(costMode&&current.cost==null){
    host.innerHTML=`<div class="noChart">${t('Some events have no rate. Complete the rate table to plot costs.','部分事件缺少单价。请补齐单价后查看金额趋势。')}${button('setRates',t('Edit rates','编辑单价'))}</div>`;
    return;
  }
  const width=host.clientWidth,height=host.clientHeight,left=54,right=width-18,top=28,bottom=height-30;
  const size=Math.max(2,Math.min(120,Math.floor(width/6)));
  const days=Math.max(span(q.from,q.to),span(baseline.from,baseline.to));
  const step=Math.ceil(days/size);
  const length=Math.ceil(days/step);
  function series(s){
    const a=Array.from({length:Math.ceil(span(s.from,s.to)/step)},(_,i)=>({v:0,from:plus(s.from,i*step),to:plus(s.from,Math.min((i+1)*step,span(s.from,s.to))-1)}));
    for(const r of s.daily)a[Math.floor((span(s.from,r.day)-1)/step)].v+=selectedValue(r);
    return a;
  }
  const actual=series(current);
  const before=showPrior&&prior.events&&(!costMode||prior.cost!=null)?series(prior):[];
  const high=Math.max(...actual.map(d=>d.v));
  const max=Math.max(high,...before.map(d=>d.v))||1;
  const power=Math.pow(10,Math.floor(Math.log10(max/4)));
  const tick=Math.ceil(max/4/power)*power;
  const x=i=>length===1?(left+right)/2:left+(right-left)*i/(length-1);
  const y=v=>bottom-(bottom-top)*v/(4*tick);
  const fmt=n=>costMode&&n>0&&n<.01?'$'+Number(n.toPrecision(2)):costMode?usd(n):compact(n);
  let grid='';
  for(let i=0;i<=4;i++){
    const v=i*tick,h=y(v);
    grid+=`<path d="M${left} ${h}H${right}" stroke="#ffffff30" stroke-dasharray="3 5"/><text x="${left-11}" y="${h+4}" text-anchor="end">${fmt(v)}</text>`;
  }
  const interval=Math.max(1,Math.ceil(length/(width/83)));
  for(let i=0;i<length;i+=interval){
    if(i&&right-x(i)<30)continue;
    grid+=`<text x="${x(i)}" y="${height-6}" text-anchor="middle">${i*step>=span(q.from,q.to)?t('Day ','第 ')+(i*step+1)+t('',' 天'):date(plus(q.from,i*step))}</text>`;
  }
  function line(a){
    let d=`M${x(0)} ${y(a[0].v)}`;
    for(let j=1;j<a.length;j++){
      const a0=x(j-1),a1=x(j),dx=(a1-a0)*.39;
      d+=` C${a0+dx} ${y(a[j-1].v)} ${a1-dx} ${y(a[j].v)} ${a1} ${y(a[j].v)}`;
    }
    return d;
  }
  const path=line(actual),last=actual.length-1;
  const peak=actual.findIndex(z=>z.v===high),px=x(peak),py=y(high);
  const peakLabel=fmt(high),bw=peakLabel.length*7+22;
  const bx=Math.min(width-bw,Math.max(0,px-bw/2));
  host.innerHTML=`<svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 ${width} ${height}">
    <defs><linearGradient id="shade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#a89aff" stop-opacity=".65"/><stop offset="1" stop-color="#8c76ff" stop-opacity=".05"/></linearGradient></defs>
    ${grid}<path d="${path} L${x(last)} ${bottom}H${x(0)}Z" fill="url(#shade)"/>
    ${before.length?`<path d="${line(before)}" stroke="#7edaca" stroke-width="2" fill="none" stroke-dasharray="5 5"/>`:''}
    <path d="${path}" stroke="#cbbeff" stroke-width="3" fill="none"/>
    <path d="M${px} ${py}V${bottom}" stroke="#cbbffa" stroke-dasharray="3 5"/>
    <circle cx="${px}" cy="${py}" r="5" fill="#fff" stroke="#9980ff" stroke-width="3"/>
    <rect x="${bx}" y="${py-28}" width="${bw}" height="20" rx="5" fill="#efeaff"/>
    <text x="${bx+bw/2}" y="${py-14}" style="fill:#342869;font-weight:700" text-anchor="middle">${peakLabel}</text>
    </svg><output hidden></output>`;
  host.tabIndex=0;host.setAttribute('role','group');
  host.setAttribute('aria-label',t('Trend. Use arrow keys to inspect values.','趋势图。使用左右方向键查看数据。'));
  let active=peak;
  function inspect(index){
    active=Math.max(0,Math.min(index,length-1));
    const tip=host.querySelector('output');
    tip.hidden=false;
    tip.innerHTML=[actual[active],before[active]].filter(Boolean).map((r,i)=>`<div>${i?'┄ ':'━ '}${period(r.from,r.to,false)} &nbsp; <b>${costMode?usd(r.v):numeral(r.v)}</b></div>`).join('');
    tip.style.left=Math.max(0,Math.min(width-tip.offsetWidth,x(active)-tip.offsetWidth/2))+'px';
  }
  host.onpointermove=e=>inspect(Math.round((e.clientX-host.getBoundingClientRect().left-left)/(right-left)*(length-1)));
  host.onfocus=()=>inspect(active);
  host.onpointerleave=host.onblur=()=>host.querySelector('output').hidden=true;
  host.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();inspect(active+(e.key==='ArrowRight'?1:-1))}
  };
}
const headers=a=>'<thead><tr>'+a.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead>';
const cells=r=>r.counts.map(x=>'<td>'+numeral(x)+'</td>').join('');
const color=m=>['#0072b2','#d55e00','#009e73','#cc79a7','#e69f00','#56b4e9','#292929'][values('model').indexOf(m)%7];
const modelName=m=>`<span class="modelName"><i style="--series:${color(m)}"></i>${label(m)}</span>`;
function modelTable(){
  const body=current.models.map((r,i)=>{
    const share=(100*r.total/current.total).toFixed(1);
    return `<tr><td><button data-model="${i}" class="link">${modelName(r.model)}</button></td>
      <td><div class="portion"><span><i style="width:${share}%;--series:${color(r.model)}"></i></span>${share}%</div></td>${cells(r)}<td><b>${numeral(r.total)}</b></td><td>${usd(r.cost)}</td></tr>`;
  }).join('');
  return `<section class="box tableBox"><div class="bar"><h2>${t('Model breakdown','模型分布')}</h2>${button('showRates',icon('rates')+t('Edit rates','编辑单价'),'link')}</div>
  <div class="scroll" tabindex="0" role="region" aria-label="${t('Models','模型')}"><table>${headers([t('Model','模型'),t('Share','占比'),...columns(),t('Total tokens','Token 总量'),t('Est. USD','估算美元')])}<tbody>${body}</tbody></table></div></section>`;
}
function details(){
  const s=data.stats;
  const reasons={duplicate:t('Duplicates','重复'),restart:t('Restarts','重启'),uncertain:t('Approximate','近似计入'),conflict:t('Conflicts','冲突'),invalid:t('Invalid','无效'),ignored:t('Other lines','其他行')};
  const check=`<section class="box pad"><h2>${t('Import checks · all files','导入检查 · 所有文件')}</h2>
    <div class="checks">${Object.keys(reasons).map(k=>`<span>${reasons[k]} <b>${numeral(s[k])}</b></span>`).join('')}</div>
    ${data.notes.length?`<details><summary>${t('Review flagged lines (first 70)','查看标记行（前 70 条）')}</summary><p>${t('File numbers follow selection order. Approximate events can include an initial snapshot or a record without a stable identity.','文件编号按选择顺序排列。近似计入包括首个快照或缺少稳定标识的事件。')}</p>${data.notes.map(n=>`<div>${t('File ','文件 ')}${n.file} · ${t('Line ','行 ')}${n.line} · ${reasons[n.reason]}</div>`).join('')}</details>`:''}</section>`;
  if(!current.events)return check+empty();
  const slice=current.groups.slice().reverse().slice(page*30,page*30+30);
  return check+`<section class="box tableBox"><div class="bar"><h2>${t('Daily entries','每日明细')} · ${numeral(current.total)} tokens</h2>
    <span>${t('Unpriced events','缺价事件')} ${current.unknown} &nbsp; ${t('Est. USD','估算美元')} ${usd(current.cost)}</span></div>
    <div class="scroll" role="region" tabindex="0" aria-label="${t('Daily entries','每日明细')}"><table>${headers([t('Day','日期'),t('Source','来源'),t('Project','项目'),t('Model','模型'),t('Events','事件'),...columns(),t('Total','总计'),t('Est. USD','估算美元')])}
    <tbody>${slice.map(g=>`<tr><td>${g.day}</td><td>${g.kind}</td><td>${label(g.project)}</td><td>${label(g.model)}</td><td>${g.events}</td>${cells(g)}<td><b>${numeral(g.total)}</b></td><td>${usd(g.cost)}</td></tr>`).join('')}</tbody></table></div>
    <div class="pager">${button('back',t('Back','上一页'),'',page?'':'disabled')}${page+1} / ${Math.ceil(current.groups.length/30)}${button('forward',t('Next','下一页'),'',current.groups.length<=(page+1)*30?'disabled':'')}</div></section>`;
}
function selectionCost(m){
  const match=current.models.find(r=>r.model===m);
  return match?usd(match.cost):'—';
}
function rateTable(){
  const list=values('model');
  const draft=(m,j)=>drafts.get(m)?.[j]??String(rates.get(m)?.[j]??'');
  const body=list.map((m,i)=>`<tr><td>${modelName(m)}</td>${columns().map((field,j)=>`<td><input class="price" autocomplete="off" type="text" inputmode="decimal" maxlength="14" aria-label="${label(m)+' · '+field}" data-index="${i}" data-col="${j}" placeholder="${unknown()}" aria-invalid="${rateInvalid(draft(m,j))}" value="${esc(draft(m,j))}"></td>`).join('')}<td class="rowEstimate">${selectionCost(m)}</td></tr>`).join('');
  return `<section class="box tableBox"><div class="bar"><h2>${t('USD per million tokens','每百万 token 的美元单价')}</h2>${button('return',t('View overview','查看概览')+icon('arrow'),'link')}</div>
    <p class="sub">${demo?t('Fictional sample rates. ','当前为虚构示例单价。'):''}${t('Edit any cell to recalculate. A blank rate means unknown, zero means free.','修改后自动重算。留空表示未知，填零表示免费。')}</p>
    <div class="scroll" role="region" tabindex="0" aria-label="${t('Rates','单价')}"><table class="prices">${headers([t('Model','模型'),...columns(),t('Est. USD','估算美元')])}<tbody>${body}</tbody></table></div>
    <div id="validation" role="alert">${list.some(m=>drafts.get(m)?.some(rateInvalid))?rateError():''}</div></section><section class="box pad"><h2>${t('Current selection','当前筛选')} · <span id="estimate">${usd(current.cost)}</span></h2>
    <p class="scope">${period(q.from,q.to)} &nbsp; · &nbsp; ${q.project===null?t('All projects','全部项目'):label(q.project)} &nbsp; · &nbsp; ${q.model===null?t('All models','全部模型'):label(q.model)}</p>
    <p>${t('Estimates only. This is not an official bill. Pricing excludes subscriptions, tiers, taxes and extra fees. Rates apply to this batch until you reload or replace it.','仅作估算，不能作为官方账单。未计订阅、阶梯价、税费及额外费用。单价只对本批数据生效，刷新或替换后清除。')}</p></section>`;
}

const modal=document.querySelector('dialog');
function dialog(help=false){
  const title=help?t('Using the ledger','使用指南'):t('Date ranges','日期区间');
  const field=(id,name,v)=>`<label>${name}<input id="${id}" type="date" required value="${v}"></label>`;
  modal.innerHTML=`<div class="bar"><h2 id="dialogTitle">${title}</h2>${button('close',icon('close'),'','aria-label="'+t('Close','关闭')+'"')}</div>`+(help?`
    <h3>${t('1. Select a batch','1. 选择一批日志')}</h3>
    <p>${t('Choose Import logs and select one or more UTF-8 JSONL files together (up to 64 MiB). A successful import replaces the entire batch and its rates. Reload sample discards the import.','点击“导入日志”，一次选中一个或多个 UTF-8 JSONL 文件（合计最多 64 MiB）。成功后替换整批数据和单价，重载示例会清除导入。')}</p>
    <p>${t('Reads Claude Code assistant message usage and Codex token_count with session_meta and turn_context. Use full sessions. The final folder name identifies the project. Unsupported lines are skipped. Check Ledger for warnings.','支持 Claude Code 助手消息用量和 Codex 的 token_count、session_meta、turn_context。尽量选择完整会话，项目取末级目录名。跳过不支持的行，警告见明细。')}</p>
    <h3>${t('2. Check how totals are counted','2. 查看统计口径')}</h3>
    <p>${t('Each total adds regular input, output, cache read and write once. Repeated response IDs and unchanged counters are collapsed. A partial log may misstate its first day. Missing time zones are rejected. Dates start in UTC.','合计为普通输入、输出、缓存读取和写入之和。重复响应标识和未变的累计值只计一次。截断日志首日可能有偏差。跳过无时区记录，默认按 UTC 分日。')}</p>
    <p>${t('You can also supply one usage object per line. Use unique IDs and nonnegative whole numbers. For cumulative counts add mode "cumulative" and a stable session string.','也可每行提供一条标准用量记录。标识需唯一，用量为非负整数。累计模式另加 mode 字段并设为 "cumulative"，同时提供稳定的 session 字符串。')}</p>
    <pre>{"type":"usage","id":"e1","timestamp":"2026-11-02T09:00:00+08:00","model":"A","project":"Atlas","input":120,"output":36,"read":20,"write":0}</pre>
    <h3>${t('3. Compare and export','3. 对照与导出')}</h3>
    <p>${t('The calendar shows monthly tokens for the selected project and model. Select a day to focus it. Compare aligns ranges by day number and compares whole totals. Gaps mean no recorded usage. Long ranges are grouped. Toggle the dashed legend to hide the comparison line.','日历按当前项目和模型显示整月用量。点选可聚焦一天。对照曲线按区间第几天对齐，变化率比较区间总量。空档表示没有记录，长区间按多日合并。点击虚线图例可隐藏对照曲线。')}</p>
    <p>${t('Rates are optional USD estimates, never official charges. CSV includes both filtered periods, project and model names. Review before sharing. No messages are stored. Only your explicit language choice is saved locally.','单价仅供美元估算，不能作为官方账单。CSV 包括两个筛选区间、项目和模型名，分享前请检查。不会保存对话内容，仅在本机记住主动选择的语言。')}</p>`:`
    <form id="dates"><h3>${t('Current period','当前区间')}</h3>
    <div class="dates">${field('from',t('Start','开始'),q.from)}${field('to',t('End','结束'),q.to)}</div>
    <div class="presets">${[7,30,0].map(d=>`<button type="button" data-length="${d}">${d?d+t(' days',' 天'):t('All dates','全部日期')}</button>`).join('')}</div>
    <h3>${t('Compare with','对照区间')}</h3>
    <div class="dates">${field('compareFrom',t('Start','开始'),baseline.from)}${field('compareTo',t('End','结束'),baseline.to)}</div>
    <p>${t('Inclusive dates. Changes compare whole periods, even if lengths differ.','包括起止两日。即使天数不同，也按整个区间总量对照。')}</p>
    <div id="dateError" role="alert"></div><div class="bar"><button type="button" id="prevRange" class="link">${t('Preceding period','上一个等长区间')}</button>${button('apply',t('Apply dates','应用日期'),'primary')}</div></form>`);
  modal.showModal();
  if(!help)$('dates').onsubmit=e=>{
    e.preventDefault();
    const [a,b,c,d]=['from','to','compareFrom','compareTo'].map(k=>$(k).value);
    if(![a,b,c,d].every(Ledger.dateOk)||a>b||c>d){
      $('dateError').textContent=t('Use valid dates from 1900 to 2199, start before or equal to end.','请使用 1900 至 2199 年的有效日期，起日不能晚于止日。');return;
    }
    q.from=a;q.to=b;baseline={from:c,to:d};month=b.slice(0,7)+'-01';page=0;showPrior=true;modal.close();render();
    $('range').focus();
  };
}
function switchView(next){
  page=0;view=next;render();$(next).focus({preventScroll:true});window.scrollTo(0,0);
}
function exportData(){
  const blob=new Blob([Ledger.csv([current,prior],zone,lang)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download='LXTokenFolioChord-'+q.from+'-'+q.to+'.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  notice='exported';render();
}
async function load(files){
  if(!files.length||busy)return;
  busy=true;notice='busy';render();
  try{
    if(files.reduce((a,f)=>a+f.size,0)>64*1024*1024)throw new RangeError();
    await new Promise(resolve=>setTimeout(resolve,25));
    const raw=[];
    for(const file of files)raw.push(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
    const result=Ledger.parse(raw);
    if(!result.rows.length)throw Error('empty');
    if(new Set(result.rows.map(r=>r.model)).size>500||new Set(result.rows.map(r=>r.project)).size>2000)throw new RangeError();
    drafts.clear();data=result;demo=false;rates=new Map();view='overview';reset();notice='loaded';
  }catch(e){notice=e instanceof RangeError?'limit':'error'}
  finally{busy=false;render()}
}
$('files').onchange=e=>{
  const files=Array.from(e.target.files);
  e.target.value='';
  load(files);
};
document.addEventListener('input',e=>{
  if(!e.target.matches('.price'))return;
  const el=e.target,v=el.value.trim(),m=values('model')[+el.dataset.index];
  if(!rates.has(m))rates.set(m,[null,null,null,null]);
  if(!drafts.has(m))drafts.set(m,[]);
  drafts.get(m)[+el.dataset.col]=el.value;
  const bad=rateInvalid(el.value);
  rates.get(m)[+el.dataset.col]=bad||!v?null:Number(v);
  el.setAttribute('aria-invalid',bad);
  $('validation').textContent=document.querySelector('.price[aria-invalid="true"]')?rateError():'';
  current=Ledger.report(rows,q,rates);prior=Ledger.report(rows,{...q,...baseline},rates);
  $('estimate').textContent=usd(current.cost);
  const names=values('model');
  document.querySelectorAll('.rowEstimate').forEach((el,i)=>el.textContent=selectionCost(names[i]));
});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='series'){seriesKey=value;render();$('series').focus({preventScroll:true});return}
  if(id==='zone'){
    zone=value;
    const all=q.from===rows[0].day&&q.to===rows.at(-1).day;
    rows=Ledger.localize(data.rows,zone);
    if(all){q.from=rows[0].day;q.to=rows.at(-1).day;month=q.to.slice(0,7)+'-01';baseline=previous(q.from,q.to)}
  }else if(id==='model'||id==='project')q[id]=value==='*'?null:value.slice(1);
  else return;
  page=0;render();$(id).focus({preventScroll:true});
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const {id,dataset:ds}=b;
  if(id==='close'){modal.close();return}
  if(id==='help'||id==='range'||id==='compare'){dialog(id==='help');return}
  if(id==='apply')return;
  if(id==='prevRange'||ds.length!==undefined){
    if(ds.length!==undefined){
      $('to').value=rows.at(-1).day;
      $('from').value=+ds.length?plus($('to').value,1-Number(ds.length)):rows[0].day;
    }
    if($('from').value&&$('to').value){
      const old=previous($('from').value,$('to').value);
      $('compareFrom').value=old.from;$('compareTo').value=old.to;
    }
    return;
  }
  if(id==='en'||id==='zh'){
    lang=id==='zh'?'zh-CN':'en';
    try{localStorage.setItem(slot,lang)}catch{notice='storage'}
  }else if(['overview','ledger','rates'].includes(id))return switchView(id);
  else if(['editCost','setRates','showRates'].includes(id))return switchView('rates');
  else if(id==='return')return switchView('overview');
  else if(id==='import'){$('files').click();return}
  else if(id==='export')return exportData();
  else if(id==='sample'){
    drafts.clear();demo=true;data=Ledger.sample();rates=data.rates;zone='UTC';notice='';reset();return switchView('overview');
  }else if(id==='reset'||id==='clearFilters'){notice='';reset()}
  else if(id==='legend')showPrior=!showPrior;
  else if(id==='tokenView'||id==='costView')costMode=id==='costView';
  else if(id==='prev'||id==='next'){
    const d=new Date(month);
    d.setUTCMonth(d.getUTCMonth()+(id==='prev'?-1:1));
    month=d.toISOString().slice(0,10);
  }else if(ds.day){
    q.from=q.to=ds.day;baseline=previous(ds.day,ds.day);page=0;
  }else if(ds.model!==undefined){q.model=current.models[+ds.model].model;page=0;window.scrollTo(0,0)}
  else if(id==='back'||id==='forward'){page+=id==='back'?-1:1}
  else return;
  render();if(id)$(id)?.focus({preventScroll:true});
});
window.addEventListener('resize',plot);
reset();render();
})();
