'use strict';
(() => {
const $=id=>document.getElementById(id);
const paths={
 shield:'M12 3 4 6v6q0 5 8 9 8-4 8-9V6z M8 12l3 3 5-6',
 guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14',
 reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
 up:'M12 16V3m-5 5 5-5 5 5 M4 14v6h16v-6',
 down:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
 layers:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
 tree:'M3 3h6v6H3z M14 8h7v5h-7z M14 16h7v5h-7z M6 9v9h8 M6 10h8',
 sum:'M19 7V4H5l8 8-8 8h14v-3',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0 M16 16l5 5',
 close:'m6 6 12 12M6 18 18 6',
 file:'M4 3h10l6 6v12H4z M14 3v6h6',
 compare:'M3 8h17l-4-4 M21 16H4l4 4',
 host:'M3 4h18v13H3z M12 17v3m-5 0h10',
 session:'M3 5h7l2 3h9v12H3z',
 cube:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5M12 12v10 M8 5l9 5',
 edit:'M4 7v14h14 M4 7h6 M18 15v6 M8 16l1-4L18 3l3 3-9 9z',
 ram:'M2 6h20v11H2zM6 10v3m4-3v3m4-3v3m4-3v3M6 17v2m4-2v2m4-2v2m4-2v2',
 list:'M9 5h12M9 12h12M9 19h12M2 5l1 1 2-3M2 12l1 1 2-3M2 19l1 1 2-3',
 arrow:'m9 6 6 6-6 6',
 candidate:'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4 M12 12l9-9 M17 7V3m0 4h4',
 uncertain:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 2.8L12 14m0 3v.2',
 missing:'M6 3v12q0 3 3 3h4M6 8h6 M15 5l6 6m0-6-6 6 M16 16h5v5h-5z',
 detail:'M3 4h18v16H3zM14 4v16 M6 9h5 M6 13h4',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 check:'M4 5h16v16H4zM8 12l3 3 5-6M9 3h6v3H9z',
 terminal:'M3 4h18v16H3z M6 9l3 3-3 3m6 0h5'
};
const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const labels={
  tagline:['MCP process review','MCP 残留进程对照'],offline:['Local only','仅限本地'],guide:['Guide','使用指南'],
  title:['Session comparison','会话前后对照'],sample:['Use sample','载入示例'],sampleData:['Sample data','合成示例'],
  imported:['Your snapshots','已导入快照'],save:['Export JSON','导出 JSON'],load:['Import snapshots','导入快照'],
  session:['Closed session','已结束会话'],host:['Host PID','宿主 PID'],hostName:['Host','宿主'],tools:['Tool names, comma-separated','工具名，用逗号分隔'],
  toolCount:['Tools','工具'],scope:['Edit scope','修改范围'],memory:['Resident memory','常驻内存'],change:['Net change','净变化'],
  queue:['Review queue','复核清单'],candidates:['Candidates','疑似残留'],doubt:['Uncertain','证据不足'],lost:['Missing parent','缺少父进程'],
  kept:['Retained','保留'],ended:['Ended','已结束'],new:['New','新增'],reuse:['Reused PID','PID 复用'],
  processes:['Process tree','进程树'],services:['Services','服务汇总'],roots:['Tree totals','整树合计'],
  search:['Name or PID','名称或 PID'],process:['Process','进程'],status:['Status','状态'],evidence:['Evidence','判定依据'],
  grade:['Review','复核'],candidate:['Candidate','疑似残留'],uncertain:['Uncertain','证据不足'],context:['Context','背景进程'],
  inspect:['Process details','进程详情'],parent:['Parent PID','父 PID'],start:['Started','启动时刻'],project:['Project tag','项目标记'],
  step:['Manual check','人工复核'],none:['No matching rows. Clear the search or filter.','没有匹配项。请清空搜索或取消筛选。'],
  empty:['No rows to inspect.','当前没有可查看的记录。'],reset:['Show all','显示全部'],rows:['identities','个进程身份'],
  origin:['Tree links from Before','按前一次父子关系显示'],current:['Tree links from After','按后一次父子关系显示'],
  service:['Service name','服务名'],root:['Root process','根进程'],total:['Total RSS','合计 RSS'],members:['Member PIDs','成员 PID'],
  grouped:['Grouped by exact name, including unrelated instances.','按精确名称合计，包括可能无关的同名实例。'],
  forest:['Grouped by root identity at each capture. Reparenting can move memory between groups.','分别按两次采样时的根进程身份汇总。父进程变化会使内存在组间转移。'],
  inspectGroup:['Memory breakdown','内存明细'],matches:['View processes','查看进程'],reviewAll:['Show all processes','显示全部进程'],
  hint:['Use two snapshots from the same machine and boot. Paste JSON or TSV. Exclude commands, paths and secrets.','请提供同一台电脑同次开机的两份 JSON 或 TSV 快照。请去掉命令、路径和敏感信息。'],
  file:['Choose file','选择文件'],fill:['Fill sample','填入示例'],clear:['Clear inputs','清空输入'],compare:['Compare','开始对照'],
  format:['Fields and example','字段与示例'],cancel:['Cancel','取消'],close:['Close','关闭'],
  confirm:['Replace your current work? Export first if you need a copy.','要替换当前内容吗？如需保留，请先导出。'],
  draft:['Replace the current inputs?','要替换当前输入吗？'],read:['Cannot read that file. Choose a UTF-8 file up to 1 MiB.','读取失败。请选择不超过 1 MiB 的 UTF-8 文件。'],
  ready:['Comparison updated','对照结果已更新'],doing:['Comparing…','正在对照…'],reading:['Reading…','正在读取…'],
  saved:['Report prepared. Check your browser downloads.','报告已生成，请查看浏览器下载记录。'],
  formatHint:['JSON uses captured and processes. Each row needs pid, ppid (0 for a root), started, name, rss and unit. Add project to tag a known session. Use integer B, KiB, MiB or GiB. Times require a zone and up to three fractional digits. Limit each snapshot to 1,000 rows and 1 MiB.','JSON 包含 captured 和 processes。每行须有 pid、ppid（根进程填 0）、started、name、rss 和 unit。用 project 标记已知会话。使用整数和 B、KiB、MiB 或 GiB。时间须带时区，秒后最多三位小数。每份快照上限 1,000 行、1 MiB。'],
  tsv:['TSV also works. Repeat the same capture time on each line. The last column is optional.','也可粘贴制表符分隔表。每行重复同一采样时间。最后一列可省略。'],
  first:['1. Prepare two snapshots','1. 准备两份快照'],
  how:['Record one sample before closing the session and a second after it has had time to exit. Use the same clock and coverage. Keep only sanitized names and aliases.','在关闭会话前记录一次，留出正常退出时间后再记录一次。两次使用相同时钟和采样范围，只保留脱敏名称与代号。'],
  win:['Windows — Map ProcessId, ParentProcessId, CreationDate, Name and WorkingSetSize (B) from your approved process report. Convert times to ISO with a zone.','Windows — 从获准使用的进程报告取 ProcessId、ParentProcessId、CreationDate、Name、WorkingSetSize（B）。将时间转成带时区的 ISO 格式。'],
  posix:['POSIX — Use PID, PPID, full start time, short name and resident set. Check the RSS unit in the source. A value in 1,024-byte blocks uses KiB.','POSIX — 取 PID、PPID、完整启动时刻、短名称及常驻内存。请核对来源单位，若每块为 1,024 字节则填 KiB。'],
  second:['2. Select the host and tools','2. 选择宿主与工具'],
  mark:['Enter the original host PID, the closed session alias and exact tool names. Set project to that alias on known workers in both samples. Never guess a tag. Unmarked matches remain uncertain.','填入原宿主 PID、已结束会话代号和精确工具名。仅对确定属于此会话的进程，在两份快照的 project 中填相同代号。未知标记请留空，相应工具会列为证据不足。'],
  third:['3. Review before drawing conclusions','3. 复核证据'],
  explain:['Retained means matching PID and start time. Ended means missing in the second sample. A reused PID counts as ended and new. Ribbons group retained RSS by evidence (candidate, uncertain, context). Gray ends and blue begins. They show two samples only. Click a process for evidence or select a review category to filter.','保留表示 PID 与启动时刻均相同。已结束表示后一次未见，复用 PID 分别计入已结束和新增。保留进程的色带由上至下依次表示疑似残留、证据不足和背景进程。灰色代表已结束，蓝色代表新增。只反映两个时点。点击进程可查看依据，点击复核分类可筛选。'],
  privacy:['Nothing is scanned or stopped. Only your language choice is saved locally. Export includes all sanitized rows and checks, even when filtered. Review it before sharing.','程序不扫描或结束进程。仅在本机记住语言选择。即使已筛选，导出仍含全部脱敏记录与复核建议。请先核查再分享。']
};
labels.overlapNote=['After · groups can overlap','后一次 · 分类可重叠'];
labels.processCount=['processes','个进程'];
const key='LXProcAgave.language';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>labels[k]?.[lang==='en'?0:1]??Agave.message(k,lang);
const mib=n=>n===0?'0':Math.abs(n)<10486?(n<0?'−':'')+'<0.01':String(Number((n/1048576).toFixed(2))).replace('-','−');
const signed=n=>(n>0?'+':'')+mib(n);
const point=r=>r.after||r.before;
let data=Agave.example(),report=Agave.compare(data,lang),sample=true,mode='processes',filter='',selected='',pivot='before',shown=[];
let pending=false,dirty=false,draftSample=false,issue=null,timer;
function notify(k){
  clearTimeout(timer);$('live').textContent=t(k);timer=setTimeout(()=>$('live').textContent='',2500);
}
function format(){
  const single={captured:dataExample.before.captured,processes:[dataExample.before.processes[1]]};
  return '<p>'+t('formatHint')+'</p><pre>'+esc(JSON.stringify(single,null,2))+'</pre><p>'+t('tsv')+'</p><pre>captured\tpid\tppid\tstarted\tname\trss\tunit\tproject\n2026-06-18T09:30:00Z\t2168\t1840\t2026-06-18T09:04:00Z\tatlas-mcp\t192\tMiB\tdelta-07</pre>';
}
const dataExample=Agave.example();
function translate(){
  document.documentElement.lang=lang;
  document.title='LXProcAgave · '+t('title');
  document.querySelectorAll('[data-t],[data-i]').forEach(el=>{
    el.innerHTML=(el.dataset.i?icon(el.dataset.i):'')+(el.dataset.t?t(el.dataset.t):'');
  });
  for(const id of ['en','editorEn','zh','editorZh'])$(id).setAttribute('aria-pressed',$(id).lang===lang);
  document.querySelectorAll('.close[data-i]').forEach(b=>b.setAttribute('aria-label',t('close')));
  $('search').placeholder=t('search');$('search').setAttribute('aria-label',t('search'));
  $('glass').innerHTML=icon('search');
  $('format').innerHTML=format();
  $('instructions').innerHTML=['first','how','win','posix','second','mark','third','explain','info','privacy'].map(k=>
    ['first','second','third'].includes(k)?'<h3>'+t(k)+'</h3>':'<p>'+t(k)+'</p>').join('')+
    '<details><summary>'+t('format')+'</summary>'+format()+'</details>';
  $('notice').textContent=t('info');
  $('live').textContent='';
  showProblem();
}
function language(l,persist=true){
  lang=l;
  if(persist)try{localStorage.setItem(key,l)}catch{}
  report=Agave.compare(data,lang);
  translate();render();
}
function flow(){
  const value=(status,side)=>report.rows.reduce((v,r)=>v+(r.status===status?(r[side]?.bytes||0):0),0);
  const scale=90/Math.max(1,report.total.before,report.total.after);
  const a=value('kept','before')*scale,b=value('kept','after')*scale;
  const c=value('ended','before')*scale,d=value('new','after')*scale;
  function band(k,color,x,u,y,v,w,z){
    if(!y&&!z)return '';
    const l=x+(v-x)*.48,r=x+(v-x)*.52;
    return '<defs><linearGradient id="'+k+'"><stop stop-color="'+color+'" stop-opacity="'+(y?.59:.04)+'"/><stop offset="1" stop-color="'+color+'" stop-opacity="'+(z?.64:.04)+'"/></linearGradient></defs>'+
    '<path fill="url(#'+k+')" d="M'+x+' '+u+' C '+l+' '+u+' '+r+' '+w+' '+v+' '+w+' v'+z+' C '+r+' '+(w+z)+' '+l+' '+(u+y)+' '+x+' '+(u+y)+' Z"/>'+
    (y?'<rect x="'+(x-4)+'" y="'+u+'" width="8" height="'+y+'" rx="2" fill="'+color+'"/>':'')+
    (z?'<rect x="'+(v-4)+'" y="'+w+'" width="8" height="'+z+'" rx="2" fill="'+color+'"/>':'');
  }
  const groups=[['candidate','#6aefd0'],['uncertain','#a4bef1'],['context','#54c6c6']];
  const buckets=groups.map(([key,color])=>{
    const kept=report.rows.filter(r=>r.status==='kept'&&r.grade===key);
    const bytes=side=>kept.reduce((n,r)=>n+r[side].bytes,0);
    return {key,color,a:bytes('before'),b:bytes('after')};
  }).filter(g=>g.a||g.b);
  const gap=5*buckets.length;
  let u=(112-a-c-gap)/2,w=(112-b-d-gap)/2;
  let streams='';
  for(const g of buckets){
    const h=g.a*scale,j=g.b*scale;
    streams+='<g><title>'+t(g.key)+' · '+mib(g.a)+' → '+mib(g.b)+' MiB</title>'+band('carry'+g.key,g.color,6,u,h,474,w,j)+'</g>';
    u+=h+5;w+=j+5;
  }
  return '<svg class="flow" viewBox="0 0 480 112" preserveAspectRatio="none" aria-hidden="true">'+streams+
   band('left','#9fb6d1',6,u,c,217,103,0)+band('right','#82afff',263,103,0,474,w,d)+'</svg>';
}
function snap(side){
  const time=new Date(data[side].captured).toISOString();
  return '<div class="snap"><b>'+t(side)+' · '+data[side].processes.length+' '+t('processCount')+'</b><strong>'+mib(report.total[side])+' <small>MiB</small></strong><time title="'+time+'">'+time.slice(0,10)+'<br>'+time.slice(11,19)+' UTC</time></div>';
}
function overview(){
  const s=report.summary,host=data.before.processes.find(p=>p.pid===data.host);
  $('source').textContent=sample?t('sampleData'):t('imported');
  $('scope').innerHTML=[['host','hostName',host.name+' · '+data.host],['session','session',data.session],['cube','toolCount',data.tools.length]].map(([i,k,v])=>
    '<span>'+icon(i)+t(k)+' <b>'+esc(v)+'</b></span>').join('')+'<button class="tagbutton" id="edit">'+icon('edit')+t('scope')+'</button>';
  $('edit').onclick=()=>openEditor(true);
  $('overview').innerHTML='<div class="label">'+icon('ram')+'<h2>'+t('memory')+'</h2><div class="spacer"></div><span class="change">'+t('change')+' &nbsp; '+signed(report.total.delta)+' MiB</span></div>'+
    '<div class="pair">'+snap('before')+flow()+snap('after')+'</div><div class="legend">'+
    [['kept','mint',s.kept],['ended','gray',s.ended],['new','blue',s.new],['reuse','gray',s.reused]].map(([k,color,n])=>'<span>'+(k==='reuse'?icon('reset'):'<i class="'+color+'"></i>')+t(k)+' <b>'+n+'</b></span>').join('')+'</div>';

  $('queue').innerHTML='<div class="label">'+icon('list')+'<h2>'+t('queue')+'</h2><div class="spacer"></div><small>'+t('overlapNote')+'</small></div>'+
    [['candidate','candidates',s.candidates,s.candidateBytes],['uncertain','doubt',s.uncertain,s.uncertainBytes],
    ['missing','lost',s.missingAfter,s.missingBytes]].map(([k,label,count,bytes])=>
    '<button class="queueRow" id="'+k+'" aria-pressed="'+(filter===k)+'"><span class="tile '+k+'">'+icon(k)+'</span><b>'+count+'</b>'+t(label)+'<span>'+mib(bytes)+' MiB</span>'+icon('arrow')+'</button>').join('');
  for(const b of $('queue').querySelectorAll('button')) b.onclick=()=>{
    filter=filter===b.id?'':b.id;mode='processes';selected='';$('search').value='';render();$(b.id).focus({preventScroll:true});
  };
}
function ordered(){
  const located=report.rows.filter(r=>r[pivot]),other=report.rows.filter(r=>!r[pivot]);
  const children=new Map();
  for(const r of located){
    const parent=r[pivot].parent;
    if(!children.has(parent))children.set(parent,[]);
    children.get(parent).push(r);
  }
  const stack=(children.get(0)||[]).slice().reverse(),order=[];
  while(stack.length){
    const r=stack.pop();order.push(r);
    stack.push(...(children.get(r[pivot].pid)||[]).slice().reverse());
  }
  return order.concat(other);
}
const bar=(n,max,old)=>'<span class="track '+(old?'old':'')+'"><i style="width:'+(100*n/(max||1))+'%"></i></span>';
function classify(r){
  if(r.grade!=='context')return r.grade;
  if(r.reused)return 'reuse';
  if(r.flags.includes('cycle'))return 'cycleShort';
  if(r.flags.includes('laterParent'))return 'later';
  if(r.flags.includes('missing'))return 'lost';
  return 'context';
}
labels.cycleShort=['Cycle','循环'];labels.later=['Parent time','父进程时间'];
function badge(r){
  const c=classify(r);
  return '<span class="tag '+(c==='context'?'gray':r.grade==='context'?'blue':c)+'">'+t(c)+'</span>';
}
function groupMembers(g,side){
  return report.rows.filter(r=>{
    const p=r[side];
    if(!p)return false;
    if(mode==='services')return g.name===p.name;
    return p.root===g.pid&&data[side].processes.some(z=>z.pid===p.root&&Date.parse(g.started)===Date.parse(z.started));
  }).map(r=>r[side].pid);
}
function table(){
  const tree=mode==='processes',q=$('search').value.trim().toLowerCase();
  const scroll=$('results').querySelector('.scroller')?.scrollTop||0;
  for(const m of ['processes','services','roots'])$(m).setAttribute('aria-pressed',m===mode);
  $('search').placeholder=mode==='services'?t('service'):t('search');
  if(tree){
    shown=ordered().filter(r=>(!filter||(filter==='missing'?r.after?.flags.includes('missing'):r.grade===filter))&&
      [r.before,r.after].some(p=>p&&(p.name.toLowerCase().includes(q)||String(p.pid).includes(q))));
  }else shown=(mode==='services'?report.services:report.trees).map(g=>({...g,key:mode==='services'?g.name:g.pid+'@'+Date.parse(g.started)}))
    .filter(g=>g.name.toLowerCase().includes(q)||(g.pid&&String(g.pid).includes(q))).sort((a,b)=>b.after-a.after||b.before-a.before);
  if(!shown.some(r=>r.key===selected))selected=(shown.find(r=>r.grade==='candidate')||shown[0])?.key||'';
  const max=Math.max(1,...shown.map(r=>tree?Math.max(r.before?.bytes||0,r.after?.bytes||0):Math.max(r.before,r.after)));
  const cols=tree?['process','PID','status','before','after','Δ','grade']:[mode==='services'?'service':'root','before','after','Δ'];
  const wide=max>99999*1048576||shown.some(r=>tree&&point(r).pid>999999);
  let body='<div class="scroller '+(tree?'':'group')+(wide?' wide':'')+'" tabindex="0" role="region" aria-label="'+t(mode)+'"><table aria-label="'+t(mode)+'"><thead><tr>'+
    cols.map(k=>'<th scope="col" class="'+(['before','after','Δ'].includes(k)?'num':'')+'">'+t(k)+'</th>').join('')+'</tr></thead><tbody>';
  for(const r of shown){
    const p=tree?point(r):r,depth=tree&&!filter&&!q?r[pivot]?.depth||0:0;
    const type=tree?(p.pid===data.host&&r.before?'host':data.tools.includes(p.name)?'cube':'terminal'):mode==='services'?'layers':'tree';
    const title=p.name+(tree?' · '+p.pid:p.pid?' · '+p.pid+' · '+p.started:'');
    body+='<tr data-key="'+esc(r.key)+'" class="'+(selected===r.key?'selected':'')+'"><td><button aria-pressed="'+(selected===r.key)+'" title="'+esc(title)+'">'+
      (depth?'<span class="branch" style="margin-left:'+Math.min(36,7+16*(depth-1))+'px"></span>':'')+
      '<span class="'+(type==='cube'?'mint':'')+'">'+icon(type)+'</span><span class="name">'+esc(p.name+(mode==='roots'?' · '+p.pid:''))+'</span></button></td>';
    if(tree)body+='<td class="mono">'+p.pid+'</td><td><span class="status '+r.status+'"><i></i>'+t(r.status)+'</span></td>';
    for(const side of ['before','after']){
      const n=tree?r[side]?.bytes:r[side];
      body+='<td class="num">'+(n==null?'—':mib(n)+bar(n,max,side==='before'))+'</td>';
    }
    body+='<td class="num '+(r.delta>0?'mint':r.delta<0?'gray':'')+'">'+signed(r.delta)+'</td>'+(tree?'<td>'+badge(r)+'</td>':'')+'</tr>';
  }
  const line='<div class="footline"><span>'+shown.length+' '+(tree?t('rows'):t(mode))+' · MiB</span><div class="spacer"></div>'+
    (filter||q?'<button class="quiet" id="reset">'+t('reset')+' '+icon('close')+'</button>':tree?'<button class="quiet" id="pivot">'+t(pivot==='before'?'origin':'current')+icon('compare')+'</button>':'')+'</div>';
  $('results').innerHTML=(filter||q?line:'')+body+'</tbody></table></div>'+(!shown.length?'<div class="empty">'+t('none')+'</div>':'')+(!filter&&!q?line:'');
  $('results').querySelector('.scroller').scrollTop=scroll;
  if($('reset'))$('reset').onclick=()=>{filter='';$('search').value='';render();$('search').focus()};
  if($('pivot'))$('pivot').onclick=()=>{pivot=pivot==='before'?'after':'before';table();$('pivot').focus()};
  inspect();
}
function inspect(){
  const r=shown.find(r=>r.key===selected),tree=mode==='processes';
  if(!r){$('inspect').innerHTML='<p class="empty">'+t('empty')+'</p>';return}
  const p=tree?point(r):r;
  let h='<div class="label">'+icon('detail')+'<h2>'+t(tree?'inspect':'inspectGroup')+'</h2><div class="spacer"></div>'+(tree?badge(r):'')+'</div>'+
   '<div class="identity"><span class="tile candidate">'+icon(tree?'cube':mode==='services'?'layers':'tree')+'</span><div><h3>'+esc(p.name)+'</h3><span class="mono">'+
   (p.pid?'PID '+p.pid+' &nbsp; · &nbsp; ':'')+(tree?t(r.status):t('total'))+' &nbsp; '+signed(r.delta)+' MiB</span></div></div>';
  const detail=(k,v)=>'<div><dt>'+t(k)+'</dt><dd>'+esc(v)+'</dd></div>';
  if(tree){
    const val=k=>r.before&&r.after&&r.before[k]!==r.after[k]?(r.before[k]??'—')+' → '+(r.after[k]??'—'):p[k]??'—';
    const notes=r.flags.map(k=>'<li>'+Agave.message(k,lang)+'</li>').join('');
    h+='<dl class="facts">'+detail('parent',val('ppid'))+detail('start',p.started)+detail('project',val('project'))+
      detail('memory',(r.before?mib(r.before.bytes):'—')+' → '+(r.after?mib(r.after.bytes):'—')+' MiB')+'</dl>'+
      '<div class="evidence"><h3>'+t('evidence')+'</h3><p>'+r.reason+'</p>'+(notes?'<ul>'+notes+'</ul>':'')+'</div>';
    if(notes||r.grade!=='context')h+='<div class="check"><h3>'+icon('check')+t('step')+'</h3>'+t(r.grade==='candidate'?'verify':'trace')+'</div>';
  }else{
    const max=Math.max(r.before,r.after);
    for(const side of ['before','after'])h+='<div class="barlabel">'+t(side)+'<b>'+mib(r[side])+' MiB</b></div>'+bar(r[side],max,side==='before');
    h+='<h3 style="margin:17px 0 10px">'+t('members')+'</h3><dl class="facts">'+['before','after'].map(side=>detail(side,groupMembers(r,side).join(', ')||'—')).join('')+
      (p.started?detail('start',p.started):'')+'</dl><p class="gray">'+t(mode==='services'?'grouped':'forest')+'</p>';
  }
  $('inspect').innerHTML=h;
}
$('results').addEventListener('click',e=>{
  const row=e.target.closest('[data-key]');if(!row)return;
  const old=$('results').querySelector('.selected');
  old?.classList.remove('selected');old?.querySelector('button').setAttribute('aria-pressed','false');
  row.classList.add('selected');row.querySelector('button').setAttribute('aria-pressed','true');
  selected=row.dataset.key;inspect();
});
function render(){overview();table()}
function showProblem(){
  $('problem').textContent=issue?(issue.code==='read'?t('read'):Agave.describe(issue,lang)):'';
}
function guarded(){return !dirty||confirm(t('draft'))}
function populate(x,synthetic){
  for(const side of ['before','after'])$(side).value=x?JSON.stringify(x[side],null,2):'';
  $('host').value=x?.host??'';$('session').value=x?.session??'';$('tools').value=x?.tools.join(', ')??'';
  dirty=false;draftSample=synthetic;issue=null;showProblem();
}
function openEditor(edit){
  if(edit){
    if(!guarded())return;
    populate(data,sample);
  }else if(!dirty){populate(sample?null:data,false)}
  $('editor').showModal();$(edit?'host':'before').focus();
}
function setData(x,synthetic){
  const next=Agave.compare(x,lang);
  data=x;sample=synthetic;report=next;filter='';selected='';pivot='before';mode='processes';
  $('search').value='';dirty=false;render();
  $('results').querySelector('.scroller').scrollTop=0;
}
for(const [id,l] of [['en','en'],['zh','zh-CN'],['editorEn','en'],['editorZh','zh-CN']])$(id).onclick=()=>language(l);
$('guide').onclick=()=>$('help').showModal();
$('load').onclick=()=>openEditor(false);
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.closest('dialog').close();
$('search').oninput=table;
for(const m of ['processes','services','roots'])$(m).onclick=()=>{
  if(mode!==m||filter){mode=m;filter='';selected='';$('search').value='';render()}
};
$('sample').onclick=()=>{
  if((!sample||dirty)&&!confirm(t('confirm')))return;
  setData(Agave.example(),true);
};
$('fill').onclick=()=>{if(guarded())populate(Agave.example(),true)};
$('clear').onclick=()=>{if(guarded())populate(null,false)};
$('editor').oninput=e=>{
  if(e.target.type==='file')return;
  dirty=true;
  if(e.target.tagName==='TEXTAREA')draftSample=false;
};
function busy(value){
  pending=value;
  for(const el of $('editor').querySelectorAll('button,input,textarea'))el.disabled=value;
}
$('editor').oncancel=e=>{if(pending)e.preventDefault()};
for(const side of ['before','after']){
  const file=$(side+'File'),choose=$(side==='before'?'chooseBefore':'chooseAfter');
  choose.onclick=()=>file.click();
  file.onchange=async()=>{
    const f=file.files[0];file.value='';if(!f)return;
    if(dirty&&$(side).value&&!confirm(t('draft')))return;
    busy(true);choose.textContent=t('reading');
    try{
      if(f.size>1048576)throw new Error();
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      $(side).value=text;issue=null;dirty=true;draftSample=false;
    }catch{issue={code:'read'}}
    finally{busy(false);choose.innerHTML=icon('file')+t('file');showProblem()}
  };
}
$('compare').onclick=async()=>{
  if(pending)return;
  if(!sample&&draftSample&&!confirm(t('confirm')))return;
  busy(true);$('compare').textContent=t('doing');
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  try{
    const x={};
    for(const side of ['before','after']){
      try{x[side]=Agave.parseSnapshot($(side).value)}catch(e){e.side=side;throw e}
    }
    x.host=/^\d+$/.test($('host').value)?Number($('host').value):0;
    x.session=$('session').value.trim();x.tools=$('tools').value.split(/[,，]/).map(s=>s.trim());
    setData(x,draftSample);
    $('editor').close();notify('ready');
  }catch(e){issue=e;showProblem()}
  finally{busy(false);$('compare').innerHTML=icon('compare')+t('compare')}
};
$('save').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({source:sample?t('sampleData'):t('imported'),...report},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.download='LXProcAgave-'+(sample?'sample-':'')+'report.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);notify('saved');
};
language(lang,false);
})();
