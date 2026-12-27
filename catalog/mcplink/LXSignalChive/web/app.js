'use strict';
(()=>{
const $=id=>document.getElementById(id);
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
const art={
  shield:'M12 3 4 6v5q0 7 8 10 8-3 8-10V6ZM8 12l3 3 5-6',
  help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.1',
  terminal:'M4 5l7 7-7 7m9 0h8',folder:'M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8Z',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  edit:'M4 16 17 3l4 4L8 20l-5 1Zm10-10 4 4',layers:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
  down:'m6 9 6 6 6-6',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',play:'M7 4v16l12-8Z',pause:'M8 5v14m8-14v14',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  scan:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5m2-3h4l2-4 3 8 2-4h3',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  client:'M3 4h18v13H3ZM8 21h8m-4-4v4',server:'M3 4h18v6H3ZM3 14h18v6H3ZM7 7h.1M7 17h.1',
  close:'m6 6 12 12M6 18 18 6',check:'M5 12l5 5 9-10',alert:'M12 6v8m0 4h.1',
  error:'M12 3 2 20h20ZM12 9v5m0 3h.1',ok:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM8 12l3 3 5-6'
};
function icon(key){
  const box=el('i');
  box.setAttribute('aria-hidden','true');
  // The path is always from the fixed artwork set above.
  box.innerHTML='<svg viewBox="0 0 24 24"><path d="'+art[key]+'"/></svg>';
  return box;
}
document.querySelectorAll('[data-icon]').forEach(n=>n.replaceWith(icon(n.dataset.icon)));
const messages={
 app:['MCP Handshake Inspector','MCP 启动握手诊断'],local:['Local only','仅在本机'],help:['Format guide','格式指南'],
 source:['Transcript','通信记录'],open:['Open file','打开文件'],clear:['Clear transcript','清空记录'],
 edit:['Paste / edit','粘贴或编辑'],safe:['Use redacted data only. Reports exclude the transcript.','仅使用脱敏数据。导出报告不含记录原文。'],
 examples:['Choose an example','选择示例'],bad:['Example · ID mismatch','示例 · ID 不匹配'],good:['Example · Successful startup','示例 · 正常启动'],
 early:['Example · Early request','示例 · 过早请求'],log:['Example · Log on stdout','示例 · 日志混入标准输出'],partial:['Example · Missing reply','示例 · 缺少响应'],
 mine:['Your transcript','自有记录'],run:['Analyze transcript','分析记录'],busy:['Analyzing…','正在分析…'],trace:['Handshake trace','握手时序'],
 previous:['Previous message','上一条消息'],next:['Next message','下一条消息'],play:['Replay from start','从头回放'],pause:['Pause replay','暂停回放'],
 export:['Export JSON','导出 JSON'],client:['Client','客户端'],server:['Server','服务端'],request:['Request','请求'],response:['Response','响应'],notification:['Notification','通知'],
 close:['Close','关闭'],ok:['Passed','通过'],error:['First error','首个错误'],warning:['Warning','警告'],incomplete:['Insufficient evidence','证据不足'],
 pass:['Handshake complete','握手完成'],valid:['The client sent its ready signal. No startup mismatch detected.','客户端已发出就绪通知，未发现启动握手不匹配。'],
 details:['View fix','查看建议'],review:['Review','查看详情'],line:['Line {n}','第 {n} 行'],related:['Compare with','对照'],fix:['Suggested correction','修正建议'],
 example:['Synthetic example','合成示例'],jump:['Go to line {n}','跳到第 {n} 行'],opfail:['Operation failed','操作失败'],against:['Matched to','对应'],id:['ID','ID'],number:['number','数字'],string:['string','字符串'],
 replace:['Replace your current transcript? Unsaved text will be lost.','要替换当前记录吗？未保存的内容将丢失。'],
 empty:['Paste or open a transcript','请粘贴或打开记录'],draft:['Changes are ready to analyze','记录已修改，请重新分析'],guide:['Use C> for client messages and S> for server messages, one per line.','每行一条消息，客户端以 C> 开头，服务端以 S> 开头。'],
 placeholder:['Paste redacted lines here…','请在这里粘贴脱敏记录…'],fileError:['Cannot read this file. Choose a UTF-8 text file.','无法读取文件，请选择 UTF-8 文本文件。'],
 format:['One startup per transcript','每份记录只放一次启动'],directions:['C> or stdin: goes to the server. S> or stdout: comes from the server. Label separate logs stderr:. Blank lines keep their numbers.','C> 或 stdin: 表示发往服务端，S> 或 stdout: 表示来自服务端。独立日志用 stderr: 标注。空行保留行号。'],
 privacy:['Remove secrets before opening a file or pasting. Only the language choice is saved locally. The JSON report contains diagnostics and synthetic examples.','打开文件或粘贴前请移除秘密信息。本地仅保存语言偏好。JSON 报告仅含诊断与合成示例。'],
 steps:['Choose an example or paste your own text. Analyze, then select any arrow to find its source. Use replay to follow messages in order.','选择示例或粘贴自己的文本。分析后单击任一箭头定位原文，也可按顺序回放。'],
 limits:['UTF-8 · 256 KiB total · 500 lines · 64 KiB per line','UTF-8 · 总计 256 KiB · 500 行 · 每行 64 KiB'],
 other:['Other request','其他请求'],unknown:['Unknown frame','未知消息'],stderr:['Separate log','独立日志'],logText:['Plain text','普通文本'],
 tools:['Tools available','已声明工具'],absent:['No tools advertised','未声明工具'],version:['Example · Version change','示例 · 协商版本变更'],negotiated:['Negotiated version','协商版本'],
 pending:['Analyze to update the trace.','点击分析即可更新时序。'],loaded:['Transcript loaded','已载入记录'],ready:['Ready','就绪'],
 from:['From','来自'],issue:['Error','错误'],notice:['Notice','通知'],unmarked:['Direction unknown','未知方向']
};
const key='LXSignalChive.lang',source=$('source'),sample=$('sample'),rows=$('rows'),trace=$('trace');
let lang='en',sampleId='bad',result,index=0,timer=0,feedback='',reading=false;
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>messages[k][lang==='en'?0:1];
const line=n=>t('line').replace('{n}',n);
function label(node,text){node.setAttribute('aria-label',text);node.title=text}
function options(){
  sample.replaceChildren();
  for(const k of ['mine',...Object.keys(Chive.fixtures)]){
    const option=new Option(t(k),k);
    option.disabled=k==='mine';
    sample.add(option);
  }
  sample.value=sampleId;
}
function translate(){
  document.documentElement.lang=lang;
  document.title='LXSignalChive · '+t('app');
  document.querySelectorAll('[data-text]').forEach(n=>n.textContent=t(n.dataset.text));
  document.querySelectorAll('[data-label]').forEach(n=>label(n,t(n.dataset.label)));
  $('en').setAttribute('aria-pressed',lang==='en');
  $('zh').setAttribute('aria-pressed',lang==='zh-CN');
  source.placeholder=t('placeholder');
  options();say(feedback);
}
function say(k){feedback=k;$('feedback').textContent=k?t(k):''}
function codeLine(raw,e,idx,issue){
  const row=el('button','code'+(issue?.level==='error'?' fault':''));
  row.dataset.from=e.from;
  const value=el('span');
  const prefix=raw.match(/^\s*(C>|S>|->|<-)\s*/i)?.[0]||'';
  row.append(el('span','num',String(e.line).padStart(2,'0')),el('strong','',prefix.trim()),value);
  const content=raw.slice(prefix.length);
  if(content.length>2048) value.textContent=content;
  else for(const token of content.split(/("(?:[^"\\]|\\.)*"\s*:?|\b(?:true|false|null|\d+)\b)/g)){
    if(!token)continue;
    if(token[0]==='"')value.append(el('span',token.endsWith(':')?'key':'value',token));
    else if(/^(?:true|false|null|\d+)$/.test(token))value.append(el('span','atom',token));
    else value.append(token);
  }
  row.onclick=()=>select(idx,true);
  return row;
}
function eventRow(e,idx,issue){
  const labels={init:'initialize',initReply:'initialize · '+t('response'),ready:'notifications/initialized',list:'tools/list',
    listReply:'tools/list · '+t('response'),call:'tools/call',callReply:'tools/call · '+t('response'),ping:'ping',pingReply:'ping · '+t('response'),
    other:t('other'),response:t('response'),notice:t('notification'),stderr:'stderr',log:'stdout',unknown:t('unknown')};
  const name=labels[e.kind]||t('response');
  const extra=[];
  if(e.idType)extra.push('ID · '+t(e.idType));
  if(e.version)extra.push(e.version);
  if(e.tools!==undefined)extra.push(t(e.tools?'tools':'absent'));
  if(e.related&&!e.version)extra.push(t('against')+' L'+e.related);
  if(e.operationError)extra.push(t('opfail'));
  if(e.kind==='ready')extra.push(t('ready'));
  if(e.kind==='log'||e.kind==='stderr')extra.push(t('logText'));
  if(issue?.related&&!e.related)extra.push(t('related')+' L'+issue.related);
  const sub=extra.join('   /   ');
  const row=el('button','event');
  row.dataset.line=e.line;row.dataset.from=e.from;
  if(e.kind==='ready'||e.kind==='notice')row.classList.add('notice');
  if(['E','?'].includes(e.from))row.classList.add('other');
  if(issue)row.classList.add(issue.level==='error'?'fault':'warn');
  if(e.operationError)row.classList.add('warn');
  const stamp=el('span','stamp');
  stamp.append(icon(issue||e.operationError?'alert':'check'));
  row.append(el('span','seq','L'+String(e.line).padStart(2,'0')),el('span','msg',name),el('span','wire'),el('span','sub',sub),stamp);
  const who={C:t('client'),S:t('server'),E:'stderr','?':t('unmarked')};
  label(row,[line(e.line),who[e.from],name,sub,issue?.title].filter(Boolean).join(' · '));
  row.onclick=()=>select(idx,true);
  return row;
}
function controls(){
  const n=result?.events.length||0;
  $('counter').textContent=n?String(index+1).padStart(2,'0')+' / '+String(n).padStart(2,'0'):'—';
  $('previous').disabled=!n||index===0;
  $('next').disabled=!n||index>=n-1;
  $('play').disabled=n<2;
  $('export').disabled=!n;
  $('play').replaceChildren(icon(timer?'pause':'play'));
  label($('play'),t(timer?'pause':'play'));
}
function stop(){clearInterval(timer);timer=0;controls()}
function reveal(parent,child){
  const a=parent.getBoundingClientRect(),b=child.getBoundingClientRect();
  const scale=a.height/parent.offsetHeight||1;
  if(b.top<a.top||b.bottom>a.bottom)parent.scrollTop+=(b.top-a.top-Math.max(0,(a.height-b.height)/2))/scale;
}
function select(k,manual=false){
  if(manual) stop();
  index=k;
  for(let i=0;i<trace.children.length;i++){
    trace.children[i].setAttribute('aria-pressed',i===k);
    rows.children[i].classList.toggle('current',i===k);
  }
  if(result){
    reveal(trace,trace.children[k]);reveal(rows,rows.children[k]);
  }
  controls();
}

function summary(){
  const report=result?.report,first=report?.first,state=report?.status||'empty';
  const panel=$('summary'),wrap=el('div'),article=el('article'),symbol=el('span','symbol');
  panel.dataset.state=state;
  symbol.append(icon(state==='ok'?'ok':report?'error':'edit'));
  wrap.append(symbol,article);
  if(report)article.append(el('div','topline',t(state)+(first?'  ·  '+line(first.line):'')));
  article.append(el('h3','',first?.title||t(report?'pass':source.value.trim()?'draft':'empty')),
    el('p','',first?.advice||t(report?'valid':'guide')));
  if(report){
    const detail=el('button','',t(state==='error'?'details':'review'));
    detail.id='details';detail.append(icon('right'));detail.onclick=()=>drawer(false);wrap.append(detail);
  }
  panel.replaceChildren(wrap);
}
function render(keep=false){
  const pos=[rows.scrollTop,trace.scrollTop,source.scrollTop];
  rows.replaceChildren();trace.replaceChildren();
  if(result){
    const lines=source.value.split('\n');
    const found=new Map();
    for(const f of result.report.findings) if(!found.has(f.line)||f.level==='error')found.set(f.line,f);
    result.events.forEach((e,i)=>{
      const problem=found.get(e.line);
      rows.append(codeLine(lines[e.line-1],e,i,problem));
      trace.append(eventRow(e,i,problem));
    });
  }
  summary();
  if(result)select(index);
  else controls();
  if(keep)[rows.scrollTop,trace.scrollTop,source.scrollTop]=pos;
}
function drawer(help){
  stop();
  const body=$('body');
  body.replaceChildren();
  $('caption').textContent=t(help?'help':'review');
  if(help){
    body.append(el('h3','',t('format')),el('p','',t('steps')),el('p','',t('directions')),el('h4','',t('example')),
      el('pre','',Chive.fixtures.good),el('p','',t('limits')),el('p','',t('privacy')));
  }else{
    const r=result.report;
    if(!r.first)body.append(el('h3','',t('pass')),el('p','',t('valid')),el('h4','',t('negotiated')),el('p','',r.negotiated+' · '+t(r.tools?'tools':'absent')));
    for(const f of r.first?[r.first,...r.findings.filter(item=>item!==r.first)]:[]){
      const area=el('section','finding');
      area.append(el('div','line',t(f.level==='error'&&f!==r.first?'issue':f.level)+' · '+line(f.line)),
        el('h3','',f.title),el('p','',f.advice));
      if(f.related)area.append(el('p','',t('related')+' '+line(f.related)));
      area.append(el('h4','',t('example')),el('pre','',f.example));
      const jump=el('button','',t('jump').replace('{n}',f.line));
      jump.onclick=()=>{
        $('drawer').close();
        select(result.events.findIndex(e=>e.line===f.line),true);
        trace.children[index].focus();
      };
      area.append(jump);body.append(area);
    }
    body.append(el('h4','',t('export')),el('p','',t('safe')));
  }
  $('drawer').showModal();$('drawer').scrollTop=0;
}
function run(){
  stop();say('');
  try{
    result=Chive.analyze(source.value,lang);
    index=result.report.first?result.events.findIndex(e=>e.line===result.report.first.line):result.events.length-1;
    source.hidden=true;rows.hidden=false;
  }catch{
    result=null;source.hidden=false;rows.hidden=true;
    if(source.value.trim())say('limits');
    source.focus();
  }
  render();
}
function edit(){
  stop();source.hidden=false;rows.hidden=true;
  source.focus();
  if(sampleId!=='mine')source.select();
}
function replaceable(){return sampleId!=='mine'||!source.value||confirm(t('replace'))}
function userInput(){
  stop();result=null;index=0;sampleId='mine';sample.value='mine';say('');render();
}
source.oninput=userInput;
$('edit').onclick=edit;
$('clear').onclick=()=>{if(replaceable()){source.value='';userInput();edit()}};
$('run').onclick=()=>{
  if(reading)return;
  $('run').disabled=true;say('busy');
  requestAnimationFrame(()=>requestAnimationFrame(()=>{run();$('run').disabled=false}));
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async event=>{
  const file=event.target.files[0];event.target.value='';
  if(!file||reading)return;
  if(file.size>262144)return say('limits');
  reading=true;say('busy');
  try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(!text.trim()||text.includes('\0'))return say('fileError');
    if(!replaceable()) return say('');
    source.value=text;userInput();run();
  }catch{say('fileError')}
  finally{reading=false}
};
sample.onchange=()=>{
  if(!replaceable()){sample.value=sampleId;return}
  sampleId=sample.value;source.value=Chive.fixtures[sampleId];run();
};
$('previous').onclick=()=>select(index-1,true);
$('next').onclick=()=>select(index+1,true);
$('play').onclick=()=>{
  if(timer)return stop();
  select(0);
  timer=setInterval(()=>{
    select(index+1);
    if(index===result.events.length-1)stop();
  },1100);
  controls();
};
$('export').onclick=()=>{
  const blob=new Blob([JSON.stringify(result.report,null,2)+'\n'],{type:'application/json'});
  const a=el('a');a.href=URL.createObjectURL(blob);a.download='LXSignalChive-report.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
$('help').onclick=()=>drawer(true);
$('close').onclick=()=>$('drawer').close();
function switchTo(next){
  lang=next;
  try{localStorage.setItem(key,lang)}catch{}
  translate();
  if(result)result=Chive.analyze(source.value,lang);
  render(true);
}
$('en').onclick=()=>switchTo('en');$('zh').onclick=()=>switchTo('zh-CN');
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!$('drawer').open){e.preventDefault();$('run').click()}
});
source.value=Chive.fixtures.bad;translate();run();
})();
