'use strict';
(() => {
const $=id=>document.getElementById(id);
const words={
 title:['File access trace','文件访问轨迹'], local:['Local only','仅本机处理'], help:['How it works','使用说明'],
 skip:['Skip to timeline','跳到时间线'], demo:['Sample log','合成样例'], pasted:['Pasted log','粘贴的日志'],
 loaded:['Local file','本地文件'], empty:['No log','未载入日志'],open:['Open JSONL','打开 JSONL'],paste:['Paste','粘贴'],
 export:['Export redacted','脱敏导出'],river:['Event river','事件河流'],paths:['File paths','文件路径'],
 all:['All paths','全部路径'],search:['Find a path','搜索路径'],reset:['Reset','重置'],timeline:['Timeline','时间线'],
 unknown:['Unknown','未知操作'],issues:['Log issues','日志问题'],providers:['All sources','全部来源'],
 outcomes:['All outcomes','全部结果'],time:['Time (UTC)','时间 (UTC)'],operation:['Operation','操作'],path:['File path','文件路径'],
 source:['Source','来源'],outcome:['Outcome','结果'],lines:['Lines','行号'],success:['Success','成功'],
 denied:['Denied','拒绝'],failed:['Failed','失败'],missing:['No result','无返回'],returned:['Returned','已返回'],
 ambiguous:['Unclear ID','标识不明'],read:['Read','读取'],edit:['Edit','编辑'],write:['Write','写入'],patch:['Patch','补丁'],
 view:['View','查看'],reads:['Reads','读取'],changes:['Changes','变更'],other:['Other','其他'],
 scope:['Only explicit paths are shown. Shell commands stay unclassified.','仅列出明确路径。Shell 命令归入未知操作。'],
 clear:['Clear log','清空日志'],sample:['Load sample','载入样例'],close:['Close','关闭'],cancel:['Cancel','取消'],
 pasteTitle:['Paste JSONL','粘贴 JSONL'],pasteHint:['Paste one JSON object per line, up to 16 MiB. The input is masked and cleared when you close this window.','每行粘贴一个 JSON 对象，最多 16 MiB。输入内容会遮蔽，关闭此窗口后清空。'],
 analyze:['Analyze log','分析日志'],save:['Save JSON','保存 JSON'],shareHint:['The full log report includes all calls, even those hidden by filters. It replaces paths with file aliases and leaves out IDs, times, line numbers, arguments and results.','报告包含全部调用，包括筛选隐藏的调用。路径会替换成文件代号，省略标识、时间、行号、参数和返回原文。'],
 shareNote:['The sequence, sources, operations and outcomes remain visible. Review the JSON before sharing.','报告保留顺序、来源、操作和结果状态。分享前请检查 JSON。'],
 preview:['First calls in report','报告开头的调用'],saved:['Download requested. Check your browser’s downloads.','已请求下载，请查看浏览器下载记录。'],
 badLine:['Invalid JSON object','无效 JSON 对象'],badId:['Missing or invalid ID','标识缺失或无效'],duplicate:['Conflicting IDs. Pairing skipped.','标识冲突，已跳过配对。'],
 orphan:['Result without a matching request','返回记录没有对应请求'],noPath:['No usable explicit path','缺少可用的明确路径'],
 unsupported:['Unrecognized or indirect tool','未识别的工具或间接调用'],request:['Request','请求'],result:['Result','返回'],
 line:['Line','行'],none:['No matches','没有匹配项'],noLog:['Open a JSONL file, paste a log or load the sample.','请打开 JSONL 文件、粘贴日志或载入样例。'],
 noErrors:['No parsing or pairing issues found.','未发现解析或配对问题。'],noUnknown:['No unknown operations in this log.','此日志中没有未知操作。'],
 next:['Next','下一页'],prev:['Previous','上一页'],more:['More paths','更多路径'],summary:['calls','次调用'],files:['paths','条路径'],rows:['lines','行'],
 busy:['Reading locally…','正在本机读取…'],large:['Use a smaller log. Limits are 16 MiB, 200,000 lines and 50,000 tool events.','请缩小日志范围。最多 16 MiB、20 万行、5 万个工具事件。'],
 binary:['Choose readable UTF-8 JSONL text. Binary and encoded files are unsupported.','请选择可读的 UTF-8 JSONL 文本。无法读取二进制或加密文件。'],
 extension:['Choose a .jsonl or .ndjson file.','请选择 .jsonl 或 .ndjson 文件。'],invalid:['No tool events found. Check the JSONL format and try a Claude Code or Codex log.','未找到工具事件。请检查 JSONL 格式并尝试使用 Claude Code 或 Codex 日志。'],
 readError:['Could not read the file. Choose a readable local file and try again.','无法读取文件，请选择可读的本地文件重试。'],
 done:['Log loaded','已载入日志'],old:['The previous view is unchanged.','原视图已保留。'],note:['Review log issues for skipped lines.','请在日志问题中查看跳过的行。'],
 noResult:['No paired return in this input.','该输入中没有配对的返回记录。'],
 unclear:['The ID is missing or reused. No result assigned.','标识缺失或重复，无法分配返回。'],
 returnedHint:['A result exists without a clear success or failure signal.','有返回记录，但缺少明确的成败信号。'],
 pair:['Paired by call ID','按调用标识配对'],pointer:['Select a point to inspect its call. Positions follow request order.','选择节点查看调用。横向按请求出现顺序排列。'],
 first:['Open a trace','打开轨迹'],g1:['Choose or paste one UTF-8 JSONL session. Claude Code assistant tool_use and user tool_result blocks and Codex rollout response_item function and custom calls are supported. Start with the synthetic sample to explore.','选择或粘贴单次会话的 UTF-8 JSONL。支持 Claude Code 的助手 tool_use 和用户 tool_result 块、Codex rollout 的 response_item 函数与自定义调用。可先体验合成样例。'],
 second:['Follow a request','追踪请求'],g2:['Pick a file, then expand a row for its request and result lines. The river follows request order, even if results arrive first. Use the original 1-based line numbers in your own editor. A patch can reference several files.','选择文件后展开一行，核对请求与返回行号。河流按请求出现顺序排列，允许先收到返回。可在原编辑器按行号定位，首行为 1。一次补丁可能涉及多个文件。'],
 third:['Read the evidence','理解记录'],g3:['Paths match exactly, including case. Unknown includes shell calls and missing paths. Returned means a result lacked a clear status. No result means no matching return was found. A recorded outcome cannot prove a filesystem change.','按完整路径精确分组，区分大小写。未知操作包含 Shell 调用和路径缺失。已返回表示没有明确成败信号，无返回表示未找到配对的返回。日志结果不能证明文件系统实际发生了变更。'],
 fourth:['Keep logs private','保护日志隐私'],g4:['Nothing is executed or uploaded. Paths are visible on this screen. Only the language you choose is saved locally. Export replaces paths with aliases. Review the report before sharing.','程序不会执行或上传内容。此处显示路径，只有手动选择的语言会保存在本机。导出时路径替换为代号，分享前请检查报告。']
};
const key='LXTraceCanoe.locale';
let zh=false;
try { zh=localStorage.getItem(key)==='zh-CN'; } catch {}
const t=k=>words[k][zh?1:0];
const esc=x=>String(x).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const glyph={
 shield:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5z M8 12l3 3 5-6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17h.01',
 open:'M3 17V5h7l2 3h8v3 M3 19h16l3-8H6z',paste:'M9 5H5v16h14V5h-4 M9 3h6v4H9z M9 12h6m-6 4h5',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',wave:'M2 6q5-4 10 0t10 0M2 12q5-4 10 0t10 0M2 18q5-4 10 0t10 0',
 reset:'M4 4v6h6 M4 10a8 8 0 1 1 1 7',find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 flask:'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3 M8 15h8',
 clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 all:'M3 4h7l2 3h9v13H3z M3 11h18',file:'M6 2h8l5 5v15H6z M14 2v6h5 M9 13h7m-7 4h5',
 read:'M2 12q10-15 20 0Q12 27 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 edit:'m4 16 12-12 4 4L8 20l-5 1z M13 7l4 4',write:'M4 4h10l5 5v12H4z M14 4v6h5 M8 15h7m-3.5-3.5v7',
 patch:'M7 3v10m-4-5h8m2 9h8',down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
 success:'m5 12 5 5L20 7',denied:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
 failed:'M6 6l12 12M6 18 18 6',missing:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6l3 1',
 returned:'M20 5v10H4m5-5-5 5 5 5',ambiguous:'M12 3 2 20h20zM12 9v5m0 3h.01',
 unknown:'M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17h.01',
 code:'m8 7-5 5 5 5m8-10 5 5-5 5M14 4l-4 16',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
 image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h.1'
};
const icon=(k,w=17)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${glyph[k==='view'?'image':k]}"/></svg>`;
const label=(i,text)=>icon(i)+esc(text);
const options=['success','denied','failed','missing','returned','ambiguous'];
let data,mode,paths,tab,selected,provider,state,expanded,page,shown,visible,notice='',error='',inputError='',busy=false;
const perPage=60;
const unknown=c=>c.op==='unknown';
const group=c=>unknown(c)?2:['read','view'].includes(c.op)?0:1;
const clock=time=>time?time.slice(11,19):'—';
const stamp=time=>time?time.slice(0,10)+' '+time.slice(11,19)+' UTC':'—';
function init(doc,kind) {
  data=doc; mode=kind;
  data.calls.forEach((c,i)=>c.index=i);
  paths=[...doc.paths.keys()];
  notice=error='';
  reset();
}
function reset() {
  tab='timeline'; selected=-1; state=provider=''; expanded=-1; page=0; shown=80;
  $('search').value='';
  render();
}
function message() {
  const extra=error && data.calls.length?' '+t('old'):'';
  $('notice').className=error?'warn':'';
  $('notice').textContent=busy?t('busy'):error?t(error)+extra:notice?t(notice)+(notice==='done'&&data.issues.length?' '+t('note'):''):'';
}
function translate() {
  document.documentElement.lang=zh?'zh-CN':'en';
  document.title='LXTraceCanoe · '+t('title');
  document.querySelectorAll('[data-t]').forEach(el=>{
    el.innerHTML=(el.dataset.i?icon(el.dataset.i):'')+esc(t(el.dataset.t));
  });
  document.querySelectorAll('.langs button').forEach(b=>b.setAttribute('aria-pressed',b.lang===document.documentElement.lang));
  $('inputError').textContent=inputError?t(inputError):'';
  $('ledger').setAttribute('aria-label',t('timeline'));
  $('search').placeholder=t('search');$('findIcon').innerHTML=icon('find');
  for (const [id,k] of [['input','pasteTitle'],['search','search'],['providers','providers'],['outcomes','outcomes']])
    $(id).setAttribute('aria-label',t(k));
  $('guide').innerHTML=['first','second','third','fourth'].map((k,i)=>`<h3>${t(k)}</h3><p>${t('g'+(i+1))}</p>`).join('');
}
function switchLang(z) {
  zh=z;
  try {localStorage.setItem(key,z?'zh-CN':'en');} catch {}
  const y=window.scrollY, pos=$('paths').scrollTop;
  translate();render();$('paths').scrollTop=pos;window.scrollTo(0,y);
}
function render() {
  message();
  $('source').innerHTML=label(mode==='demo'?'flask':'file',t(mode));
  $('clear').disabled=busy||mode==='empty';$('export').disabled=busy||!data.calls.length;
  $('sample').disabled=busy||mode==='demo';
  $('stats').textContent=`${data.calls.length} ${t('summary')}  ·  ${paths.length} ${t('files')}  ·  ${data.lines} ${t('rows')}`;
  const q=$('search').value.toLowerCase();
  const list=paths.map((path,i)=>({path,i})).filter(x=>x.path.toLowerCase().includes(q));
  const known=data.calls.filter(c=>!unknown(c));
  const counts={timeline:known.length,unknown:data.calls.length-known.length,issues:data.issues.length};
  for(const [k,v] of Object.entries(counts)){
    $(k).innerHTML=`${t(k)} <span>${v}</span>`;
    $(k).setAttribute('aria-pressed',tab===k);
  }
  $('paths').innerHTML=`<button class="all" aria-pressed="${selected===-1 && !q && tab==='timeline'}" data-path="-1">${icon('all',18)}${t('all')}<b>${paths.length}</b></button>`+
    list.slice(0,shown).map(({path,i})=>{
      const kind=/\.env/i.test(path)?'lock':/\.(png|jpg|svg)$/i.test(path)?'image':/\.(tsx?|js|py|json)$/i.test(path)?'code':'file';
      return `<button class="path ${kind}" aria-pressed="${selected===i}" data-path="${i}" title="${esc(path)}">${icon(kind,17)}<bdi dir="ltr">${esc(path)}</bdi><b>${data.paths.get(path)}</b></button>`;
    }).join('')+(list.length>shown?`<button class="plain" id="more">${t('more')}</button>`:list.length?'':`<p class="empty">${t('none')}</p>`);
  const sources=[...new Set(data.calls.map(c=>c.source))];
  const opts=(title,values)=>`<option value="">${title}</option>`+values.map(v=>`<option value="${v}">${words[v]?t(v):v}</option>`).join('');
  $('providers').innerHTML=opts(t('providers'),sources);$('providers').value=provider;
  $('outcomes').innerHTML=opts(t('outcomes'),options);$('outcomes').value=state;
  $('providers').disabled=$('outcomes').disabled=tab==='issues';
  visible=tab==='issues'?data.issues:data.calls.filter(c=>
    (tab==='unknown'?unknown(c):!unknown(c)&&(selected>=0?c.paths.includes(paths[selected]):!q||c.paths.some(p=>p.toLowerCase().includes(q)))) &&
    (!provider||c.source===provider) && (!state||c.state===state));
  if(visible.length!==counts[tab]) $(tab).querySelector('span').textContent=visible.length+' / '+counts[tab];
  draw(); renderRows();
}
let riverPage=0,riverWidth=0;
function draw(){
  $('chartTip').textContent='';
  const chart=$('chart');
  const width=chart.clientWidth;
  riverWidth=width;
  const count=Math.max(5,Math.min(36,Math.floor((width-100)/30)));
  if(expanded>=0) riverPage=Math.floor(expanded/count);
  riverPage=Math.max(0,Math.min(Math.ceil(data.calls.length/count)-1,riverPage));
  const slice=data.calls.slice(riverPage*count,(riverPage+1)*count);
  const dim=selected!==-1 || $('search').value || state || provider || tab!=='timeline';
  const active=new Set(visible.map(c=>c.index));
  $('legend').innerHTML=options.filter(k=>data.calls.some(c=>c.state===k))
    .map(k=>`<span><i class="marker ${k}"></i>${t(k)}</span>`).join('');
  if(!slice.length){chart.innerHTML=`<p>${t('noLog')}</p>`;return;}
  const pts=slice.map((c,i)=>({x:slice.length===1?50:3+i*94/(slice.length-1),y:15+group(c)*34,c}));
  let d='';
  pts.forEach(({x,y},i)=>{
    if(!i){d=`M${x} ${y}`;return;}
    const prev=pts[i-1], mid=(prev.x+x)/2;
    d+=`C${mid} ${prev.y} ${mid} ${y} ${x} ${y}`;
  });
  const interval=Math.max(1,Math.ceil(pts.length/Math.max(2,Math.floor(width/148))));
  const guides=pts.map(({x,c},i)=>{
    if(i!==pts.length-1 && (i%interval || (i && pts.length-i<=interval/2)))return '';
    return `<div class="guide" style="left:${x}%"><span>${c.time?clock(c.time):'L'+c.line}</span></div>`;
  }).join('');
  const marks=pts.map(({x,y,c})=>{
    const title=`L${c.line} · ${t(c.op)} · ${t(c.state)}`;
    return `<button style="left:${x}%;top:${y}px" class="dot ${c.state} ${dim&&!active.has(c.index)?'dim':''} ${expanded===c.index?'picked':''}" data-point="${c.index}" aria-label="${title}" title="${title}"><i class="marker ${c.state}"></i></button>`;
  }).join('');
  const flow=`<svg class="flow" preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true">
    <path d="${d}" fill="none" stroke="#46e6b1" opacity=".12" stroke-width="10" vector-effect="non-scaling-stroke"/>
    <path d="${d}" fill="none" stroke="#62dfbe" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`;
  const step=data.calls.length<=count?'':`<div class="steps"><button id="riverPrev" aria-label="${t('prev')}" ${riverPage===0?'disabled':''}>${icon('right')}</button>${riverPage+1} / ${Math.ceil(data.calls.length/count)}<button id="riverNext" aria-label="${t('next')}" ${(riverPage+1)*count>=data.calls.length?'disabled':''}>${icon('right')}</button></div>`;
  chart.innerHTML=`<div class="lanes">${['reads','changes','other'].map((k,i)=>`<span style="top:${15+i*34}px">${t(k)}</span>`).join('')}</div>
    <div class="plot" title="${t('pointer')}"><div class="rails"></div>${guides}${flow}${marks}</div>${step}`;
}
function status(c){
  return `<span class="tag ${c.state}">${icon(c.state,14)}${t(c.state)}</span>`;
}
const lineLabel=n=>zh?'第 '+n+' 行':'Line '+n;
function detail(c){
  const why=c.state==='returned'?'returnedHint':c.state==='missing'?'noResult':c.state==='ambiguous'?'unclear':'pair';
  const address=(k,line,time)=>`<div><strong>${t(k)}</strong><span>${line?lineLabel(line):'—'}</span><small>${stamp(time)}</small></div>`;
  return `<div class="detail"><div class="full">${c.paths.map(p=>`<bdi dir="ltr">${esc(p)}</bdi>`).join('')||t(c.reason)}</div>
    <div class="pointers">${address('request',c.line,c.time)}${icon('right')}${address('result',c.result,c.resultTime)}
    <div class="explain">${status(c)}<small>${t(why)}</small></div></div></div>`;
}
function row(c){
  const open=c.index===expanded;
  return `<div class="entry${open?' expanded':''}"><button aria-expanded="${open}" class="call cols ${c.op} ${c.state}" data-id="${c.index}">
    <span class="at">${clock(c.time)}</span><span class="op">${label(c.op,t(c.op))}</span>
    <span class="filename">${c.paths.length?`<bdi dir="ltr">${esc(c.paths[0])}</bdi>`:t(c.reason)}${c.paths.length>1?` <b>+${c.paths.length-1}</b>`:''}</span>
    <span class="provider">${c.source}</span>${status(c)}
    <span class="line">${c.line}${c.result?`<i>→</i>${c.result}`:''}</span>${icon(open?'down':'right',16)}
    </button>${open?detail(c):''}</div>`;
}
function renderRows(){
  const max=Math.ceil(visible.length/perPage);
  page=Math.max(0,Math.min(page,max-1));
  const part=visible.slice(page*perPage,(page+1)*perPage);
  $('pager').innerHTML=max>1?`<button id="prev" ${page===0?'disabled':''}>${t('prev')}</button>${page+1} / ${max}<button id="next" ${page+1>=max?'disabled':''}>${t('next')}</button>`:'';
  if(!part.length){
    const k=mode==='empty'?'noLog':tab==='issues'?'noErrors':tab==='unknown'&&!state&&!provider?'noUnknown':'none';
    $('rows').innerHTML=`<div class="empty">${t(k)}${k==='none'?`<button class="plain" id="undo">${t('reset')}</button>`:''}</div>`;
    return;
  }
  if(tab==='issues'){
    $('rows').innerHTML=part.map(e=>`<div class="issue">${icon('ambiguous')}<b>${lineLabel(e.line)}</b>${t(e.kind)}</div>`).join('');
    return;
  }
  $('rows').innerHTML=`<div class="cols heads">${['time','operation','path','source','outcome','lines'].map(k=>`<span>${t(k)}</span>`).join('')}</div>`+
    part.map(row).join('');
}
function filters(clear=true) {
  expanded=-1;page=0;
  if (clear) {provider=state='';selected=-1;$('search').value='';}
  render();
}
function expand(index,fromChart){
  if(fromChart) {
    const c=data.calls[index];
    tab=unknown(c)?'unknown':'timeline'; state=provider='';selected=-1;$('search').value='';
    page=Math.floor(data.calls.filter(x=>x.index<index&&unknown(x)===unknown(c)).length/perPage);
  }
  expanded=fromChart||expanded!==index?index:-1;
  if(fromChart) render();else {renderRows();draw();}
  const btn=document.querySelector('[data-id="'+index+'"]');
  btn.focus({preventScroll:true});
  btn.parentElement.scrollIntoView({block:'nearest'});
}
$('chart').onclick=e=>{
  const dot=e.target.closest('[data-point]');
  if(dot)expand(Number(dot.dataset.point),true);
  const step=e.target.closest('.steps button');
  if(step){
    riverPage+=step.id==='riverNext'?1:-1; expanded=-1;
    draw();renderRows();$(step.id)?.focus();
  }
};
$('rows').onclick=e=>{
  const b=e.target.closest('[data-id]');
  if(b)expand(Number(b.dataset.id),false);
  if(e.target.id==='undo'){reset();$('search').focus();}
};
$('pager').onclick=e=>{
  if(!['prev','next'].includes(e.target.id))return;
  page+=e.target.id==='next'?1:-1;expanded=-1;renderRows();draw();
  $('timeline').focus();
};
$('paths').onclick=e=>{
  const b=e.target.closest('[data-path]');
  if(!b){
    if(e.target.id==='more'){
      const old=shown;shown+=80;render();document.querySelectorAll('.path')[old]?.focus();
    }
    return;
  }
  selected=Number(b.dataset.path);tab='timeline';
  if(selected===-1)$('search').value='';
  const pos=$('paths').scrollTop;filters(false);$('paths').scrollTop=pos;
  document.querySelector('[data-path="'+selected+'"]').focus({preventScroll:true});
};
$('search').oninput=()=>{selected=-1;shown=80;tab='timeline';filters(false);$('paths').scrollTop=0;};
$('outcomes').onchange=e=>{state=e.target.value;filters(false);};
$('providers').onchange=e=>{provider=e.target.value;filters(false);};
for (const k of ['timeline','unknown','issues']) $(k).onclick=()=>{tab=k;filters();};
$('reset').onclick=reset;
document.querySelectorAll('.langs button').forEach(b=>b.onclick=()=>switchLang(b.lang==='zh-CN'));
$('help').onclick=()=>$('helpBox').showModal();
$('paste').onclick=()=>{$('importBox').showModal();$('input').focus();};
$('importBox').onclose=()=>{$('input').value='';inputError='';$('inputError').textContent='';};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('clear').onclick=()=>{riverPage=0;init(Trace.parse(''),'empty');$('open').focus();};
$('sample').onclick=()=>{riverPage=0;init(Trace.parse(sampleLog()),'demo');$('timeline').focus();};

function working(on) {
  busy=on;$('analyze').disabled=on;
  document.querySelector('main').setAttribute('aria-busy',on);
  for (const id of ['open','paste','clear','sample','export']) {
    const disabled=(id==='clear'&&mode==='empty')||(id==='sample'&&mode==='demo')||(id==='export'&&!data.calls.length);
    $(id).disabled=on||disabled;
  }
  $('analyze').textContent=t(on?'busy':'analyze');
  message();
}
async function load(file){
  if(busy)return;
  error=notice=inputError='';$('inputError').textContent='';working(true);
  try {
    await new Promise(resolve=>setTimeout(resolve,35));
    let raw;
    if(file){
      if(!/\.(jsonl|ndjson)$/i.test(file.name))throw Error('extension');
      if(file.size>Trace.limit)throw Error('large');
      const bytes=await file.arrayBuffer();
      try {raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);} catch {throw Error('binary');}
    } else {
      if(!$('importBox').open)return;
      raw=$('input').value;
    }
    const doc=Trace.parse(raw);
    if(!doc.calls.length && !doc.issues.some(e=>e.kind==='orphan'))throw Error('invalid');
    if(!file)$('importBox').close();
    riverPage=0;init(doc,file?'loaded':'pasted');
    if (!doc.calls.length || doc.calls.every(unknown)) {tab=doc.calls.length?'unknown':'issues';render();}
    notice='done';
  } catch(e) {
    const k=['extension','large','binary','invalid'].includes(e.message)?e.message:'readError';
    if(file)error=k;
    else {inputError=k;$('inputError').textContent=t(k);$('input').focus();}
  } finally {
    working(false);
  }
}
$('analyze').onclick=()=>load();
$('open').onclick=()=>$('file').click();
$('file').onchange=e=>{
  const file=e.target.files[0];e.target.value='';if(file) load(file);
};
$('export').onclick=()=>{
  const peek=Trace.redact(data.calls.slice(0,5));
  $('preview').innerHTML=`<strong>${t('preview')} (${peek.length}/${data.calls.length})</strong>`+
    peek.map(c=>`<div><code>${c.files.slice(0,3).join(', ')||'—'}${c.files.length>3?'…':''}</code>${t(c.operation)} · ${c.source} ${status({state:c.outcome})}</div>`).join('');
  $('shareBox').showModal();
};
$('save').onclick=()=>{
  const report={format:'LXTraceCanoe/1',calls:Trace.redact(data.calls)};
  const a=document.createElement('a');
  const link=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));
  a.href=link;a.download='LXTraceCanoe-redacted.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(link),30000);
  $('shareBox').close();error='';notice='saved';message();
};
translate();init(Trace.parse(sampleLog()),'demo');
new ResizeObserver(()=>{if(riverWidth!==$('chart').clientWidth)draw();}).observe($('chart'));
})();
