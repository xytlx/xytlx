'use strict';
const $=id=>document.getElementById(id);
const html=(id,value)=>{$(id).innerHTML=value;};
const text=(id,value)=>{$(id).textContent=value;};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
  play:'M6 4L19 12L6 20Z',pause:'M8 5V19M16 5V19',next:'M5 5L15 12L5 19ZM19 5V19',
  finish:'M3 6L11 12L3 18ZM12 6L20 12L12 18Z',reset:'M4 10a8 8 0 1 1 2 8M4 4V10H10',
  edit:'M14 5l5 5M5 14L16 3q1-1 2 0l3 3q1 1 0 2L10 19l-7 2Z',
  down:'M5 9l7 7 7-7',download:'M12 3V15m-5-5 5 5 5-5M4 15v5h16v-5',
  guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6V20',
  compare:'M4 4v16h16M8 14h6M8 9h11M8 4h8',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  running:'M12 3a9 9 0 1 1-9 9M3.6 8.8l.2-.5M6.1 5.2l.5-.4M12 8v4l3 2',
  waiting:'M5 3h14M5 21h14M7 3v4q0 2 5 5-5 3-5 5v4M17 3v4q0 2-5 5 5 3 5 5v4',
  done:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  failed:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6M12 16v.2',
  blocked:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
  robot:'M12 4v3M10 3h4M6 7h12q3 0 3 3v7q0 3-3 3H6q-3 0-3-3v-7q0-3 3-3M8 12v2M16 12v2M1 12v3M23 12v3',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2',
  detail:'M4 4h16v16H4zM14 4v16M7 9h4M7 13h3',
  close:'M6 6l12 12M18 6L6 18',check:'M4 12l5 5L20 6',lanes:'M3 5h11M7 12h14M3 19h14',
  file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 14h6M9 17h5',
  import:'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5'
};
function icon(name,size=17) {
  if(!name)return '';
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+
    (name==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
}
const key='LXSwarmTides.lang';
let zh=false;
try{zh=localStorage.getItem(key)==='zh-CN';}catch{}
const t=(en,cn)=>zh?cn:en;
const seconds=n=>n+t('s',' 秒');
const pad=n=>String(n).padStart(2,'0');
const clock=n=>pad(Math.floor(n/60))+':'+pad(n%60);
const nameOf=i=>'T'+pad(i);
const example=[
  ['Fetch sources','获取源码',6],['Check config','检查配置',9],['Load fixtures','载入样例',11],
  ['Build client','构建前端',18,1],['Build API','构建接口',14,2],['Test schema','检查结构',10,3],
  ['Unit tests','单元测试',12,5],['UI tests','界面测试',15,4],['Scan packages','扫描依赖',13,1,2],
  ['Merge reports','合并报告',8,6,7,8,9],['Bundle files','打包文件',9,8],['Review build','复核构建',9,10,11]
];
function sampleData(){
  return {limit:3,leaseSeconds:60,maxAttempts:2,tasks:example.map(([en,cn,seconds,...deps],i)=>
    ({id:nameOf(i+1),title:t(en,cn),seconds,deps:deps.map(nameOf)}))};
}
let sample=true, sim, selected, filter='All', timer=null, plan;
function title(row){
  return sample?t(...example[Number(row.id.slice(1))-1]):row.title;
}
function definition(){
  const data=structuredClone(sim.queue.definition);
  data.tasks.forEach(row=>row.title=title(row));
  return data;
}
const worker=n=>t('Worker ','执行者 ')+pad(n);
const labelFor=s=>({
  running:t('Running','进行中'),waiting:t('Waiting','等待中'),ready:t('Queued','排队中'),
  done:t('Completed','已完成'),failed:t('Failed','失败'),blocked:t('Blocked','已阻塞'),
  planned:t('Planned','待执行'),timeout:t('Timed out','已超时')
})[s];
const badge=s=>'<span class="badge '+s+'">'+icon(s==='ready'?'waiting':s,14)+labelFor(s)+'</span>';
function button(id,symbol,caption,hint){
  html(id,icon(symbol)+caption);
  if(hint)$(id).title=hint;
}
function iconButton(el,symbol,hint){
  el.innerHTML=icon(symbol);el.title=hint;el.setAttribute('aria-label',hint);
}
function press(id,yes){$(id).setAttribute('aria-pressed',String(yes));}
function translate(){
  document.documentElement.lang=zh?'zh-CN':'en';
  document.title='LXSwarmTides · '+t('Queue simulator','队列模拟器');
  press('en',!zh);press('zh',zh);
  text('product',t('Queue simulator','队列模拟器'));text('offline',t('Local only','仅在本机'));
  button('guide','guide',t('MCP guide','MCP 指南'));
  button('edit','edit',t('Edit tasks','编辑任务'));
  button('export','download',t('Export','导出')+icon('down',14));
  button('definition','file',t('Task definition · JSON','任务定义 · JSON'));
  button('state','list',t('Current state · JSON','当前状态 · JSON'));
  text('chartTitle',t('Worker timeline in simulated seconds','执行者时间轴，单位为模拟秒'));
  text('timeLabel',t('Simulated time','模拟时间'));
  button('next','next',t('Next event','下一事件'),t('Jump to the next completion or timeout','前进至下一次完成或超时'));
  button('finish','finish',t('Finish','推演到底'));
  button('reset','reset',t('Reset','重置'),t('Restart at zero with this definition','使用当前任务定义从零开始'));
  text('cap',t('Concurrency','并发上限'));
  iconButton($('minus'),'minus',t('Lower limit and restart','降低上限并重新开始'));
  iconButton($('plus'),'plus',t('Raise limit and restart','提高上限并重新开始'));
  button('compare','compare',t('Compare','对比上限'));
  html('inspectTitle',icon('detail',20)+t('Task details','任务详情'));
  text('filterAll',t('All','全部'));text('filterWaiting',t('Waiting','等待中'));text('filterProblems',t('Issues','异常'));
  html('cols',[t('Task','任务'),t('Status','状态'),t('Depends on','依赖'),t('Duration','耗时')].map(s=>'<th scope="col">'+s+'</th>').join(''));
  text('empty',t('No matching tasks. Select All to see the queue.','没有符合条件的任务，请选“全部”查看队列。'));
  text('foot',t('Local simulation only. No agents are started. Changing concurrency restarts the timeline.','仅在本机模拟，不启动任何 Agent。更改并发上限会从零重新推演。'));
  document.querySelectorAll('[data-close]:not(#cancel)').forEach(el=>iconButton(el,'close',t('Close','关闭')));
}
function setLanguage(cn){
  zh=cn;
  try{localStorage.setItem(key,zh?'zh-CN':'en');}catch{}
  translate();render();
  if($('editor').open) editorLanguage();
}
function showCounts(status){
  const counts={running:0,waiting:0,done:0,failed:0,blocked:0};
  status.tasks.forEach(row=>counts[row.state==='ready'?'waiting':row.state]++);
  if(!counts.blocked) delete counts.blocked;
  html('counts',Object.entries(counts).map(([s,n])=>'<div class="stat '+s+'">'+icon(s,20)+'<strong>'+n+'</strong>'+labelFor(s)+'</div>').join(''));
  text('clock',clock(sim.time));text('end','/ '+clock(plan.end));
  text('limit',status.limit);
  $('minus').disabled=status.limit<=1;$('plus').disabled=status.limit>=8;
  for(const id of ['play','next','finish'])$(id).disabled=status.terminal;
  button('play',timer?'pause':status.terminal?'check':'play',timer?t('Pause','暂停'):status.terminal?t('Ended','已结束'):t('Run','运行'));
}
function timeline(status){
  const length=Math.max(1,plan.end),pct=n=>100*n/length+'%';
  const slots=Math.min(length,6);
  const ticks=Array.from({length:slots+1},(_,i)=>Math.round(length*i/slots));
  const actual=new Map(sim.log.map(j=>[j.id+'-'+j.attempt,j]));
  let out='<div class="tracks"><div class="axis"><span>'+icon('lanes',16)+t('Timeline','时间轴')+'</span><div class="ticks">';
  out+=ticks.map(x=>Math.abs(x-sim.time)/length<.052?'':'<span style="left:'+pct(x)+'">'+clock(x)+'</span>').join('');
  out+='</div></div><div class="gridlines">'+ticks.map(x=>'<i style="left:'+pct(x)+'"></i>').join('')+
    '<div class="cursor" style="left:'+pct(sim.time)+'"><span>'+clock(sim.time)+'</span></div></div>';
  for(let lane=1;lane<=status.limit;lane++){
    const color=['#bbaaff','#87eedd','#ffbc93','#efd1ff'][(lane-1)%4];
    out+='<div class="lane"><div class="owner"><i style="--agent:'+color+'">'+icon('robot',21)+'</i>'+worker(lane)+'</div><div class="rail">';
    for(const entry of plan.log.filter(j=>j.lane===lane)){
      const {id,start,end,attempt}=entry;
      const job=actual.get(id+'-'+attempt), state=job?job.outcome||'running':'planned';
      const span=end-start;
      if(!span)continue;
      const row=status.tasks.find(x=>x.id===id);
      const name=esc(title(row));
      const hint=id+' · '+name+' · '+labelFor(state)+' · '+clock(start)+' – '+clock(end);
      const current=id===selected && row.attempt===attempt;
      const width=100*span/length;
      const style='left:calc('+pct(start)+' + 3px);width:max(2px, calc('+pct(span)+' - 6px));--at:'+100*(sim.time-start)/span+'%;'+(width<10?'padding:0 3px;':'');
      out+='<button data-task="'+id+'" class="block '+state+(current?' current':'')+'" style="'+style+'" aria-label="'+hint+'" title="'+hint+'">'+
        (width>12?icon(state==='done'?'check':state==='running'?'play':state==='planned'?'':'failed',14):'')+
        '<span>'+(width<9?esc(id):name)+'</span>'+(width>=18?'<small>'+seconds(span)+'</small>':'')+'</button>';
    }
    out+='</div></div>';
  }
  html('chart',out+'</div>');
}
const waiting=row=>['waiting','ready'].includes(row.state);
const problem=row=>['blocked','failed'].includes(row.state);
function list(status){
  const rows=status.tasks.filter(row=>filter==='All'||(filter==='Waiting'?waiting(row):problem(row)));
  const priority={running:0,ready:1,waiting:2,failed:3,blocked:4,done:5};
  rows.sort((a,b)=>priority[a.state]-priority[b.state]);
  for(const f of ['All','Problems','Waiting'])press('filter'+f,filter===f);
  html('listTitle',icon('list',20)+t('Task queue','任务队列')+'<small>'+rows.length+'</small>');
  html('rows',rows.map(row=>'<tr class="'+(selected===row.id?'selected':'')+'"><td><button class="nameBtn" data-task="'+row.id+'" aria-pressed="'+(selected===row.id)+'"><small>'+row.id+'</small>'+esc(title(row))+'</button></td><td>'+badge(row.state)+'</td><td class="deps">'+(row.deps.join(', ')||'—')+'</td><td>'+seconds(row.seconds)+'</td></tr>').join(''));
  $('empty').hidden=!!rows.length;
}
function inspect(status){
  const row=status.tasks.find(x=>x.id===selected);
  text('taskId',selected);
  const active=row.state==='running';
  const duration=active?sim.time-row.claimedAt/1000:0;
  const reason={
    running:t('Lease remaining','租期剩余')+' '+seconds(active?row.expiresAt/1000-sim.time:0),
    done:t('Completed. Dependent tasks can proceed once all inputs are ready.','任务已完成。后续任务在所有依赖就绪后可以领取。'),
    failed:t('Attempt limit reached. Reset to try again.','已用尽尝试次数。可重置后重试。'),
    blocked:t('Blocked by failed tasks','上游失败')+' · '+row.failedRoots.join(', '),
    ready:t('All workers are busy. Waiting for an open slot.','并发已满，正在等待空闲执行者。'),
    waiting:t('Waiting for','等待依赖')+' · '+row.waitingOn.join(', ')
  }[row.state];
  const line=(k,v)=>'<dt>'+k+'</dt><dd>'+v+'</dd>';
  const links=ids=>ids.map(id=>'<button class="link" data-task="'+id+'">'+id+'</button>').join('')||t('None','无');
  const prev=row.lastFailure?labelFor(row.lastFailure):'';
  html('detail','<div class="taskTitle"><h3>'+esc(title(row))+'</h3>'+badge(row.state)+'</div>'+
    (active?'<meter min="0" max="'+row.seconds+'" value="'+duration+'" aria-label="'+t('Elapsed time','已耗时')+'"></meter>':'')+
    '<p>'+(active?seconds(duration)+' / '+seconds(row.seconds)+' &nbsp;·&nbsp; ':'')+reason+'</p><dl>'+
    (active?line(t('Assigned to','执行者'),worker(row.worker.slice(1))):'')+
    line(t('Attempt','尝试次数'),row.attempt+' / '+status.maxAttempts)+
    (prev?line(t('Last issue','上次异常'),prev):'')+
    line(t('Depends on','依赖任务'),links(row.deps))+
    line(t('Unlocks','后续任务'),links(status.tasks.filter(x=>x.deps.includes(row.id)).map(x=>x.id)))+
    '</dl>'+(active?'<button id="fail">'+icon('failed')+t('Simulate failure','模拟失败')+'</button>':''));
}
function render(){
  const active=document.activeElement;
  const status=sim.status();
  text('name',sample?t('Release pipeline','发布流水线'):t('Custom queue','自定义队列'));
  text('sampleTag',sample?t('Sample','示例'):'');
  showCounts(status);timeline(status);list(status);inspect(status);
  if(active && !active.isConnected){
    const newFocus=active.id==='fail'?$('fail'):document.querySelector(
      (active.classList.contains('block')?'#chart ':'#rows ')+'[data-task="'+active.dataset.task+'"]');
    (newFocus||$('reset')).focus({preventScroll:true});
  }
}
function pause(){
  clearInterval(timer);timer=null;
}
function update(){
  plan=sim.forecast();
  if(!sim.running.length)pause();
  render();
  if(!timer)text('announce',$('counts').innerText+' '+clock(sim.time));
}
function start(data,isSample,preview=false){
  const fresh=new Simulator(data);
  pause();sim=fresh;sample=isSample;
  if(preview)while(sim.time<14)sim.tick();
  selected=sim.running[0].id;filter='All'; update();
  document.querySelector('.tableScroll').scrollTop=0;
}
function restart(limit=sim.queue.definition.limit){start({...definition(),limit},sample);}
$('en').onclick=()=>setLanguage(false);$('zh').onclick=()=>setLanguage(true);
$('minus').onclick=()=>restart(sim.queue.definition.limit-1);
$('plus').onclick=()=>restart(sim.queue.definition.limit+1);
$('play').onclick=()=>{
  if(timer)pause();
  else timer=setInterval(()=>{sim.tick();update();},300);
  render();
};
$('next').onclick=()=>{pause();sim.step();update();};
$('finish').onclick=()=>{pause();while(sim.running.length)sim.step();update();};
$('reset').onclick=()=>restart();
for(const f of ['All','Problems','Waiting'])$('filter'+f).onclick=()=>{filter=f;render();};
document.querySelector('main').addEventListener('click',e=>{
  const item=e.target.closest('[data-task]')||e.target.closest('tr')?.querySelector('[data-task]');
  if(item) {selected=item.dataset.task;render();}
  if(e.target.closest('#fail')){pause();sim.fail(selected);update();}
});
function openDialog(id){pause();render();$(id).showModal();}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('compare').onclick=()=>{
  text('compareTitle',t('Compare concurrency limits','对比并发上限'));
  text('compareNote',t('Simulated finish time from zero, using the same tasks and lease rules. Manual failures are excluded.','从零开始，使用同一组任务和租约规则比较模拟结束时间，不计手动失败。'));
  const times=Array.from({length:8},(_,i)=>{
    const run=new Simulator({...definition(),limit:i+1});
    while(run.running.length)run.step();
    return {time:run.time,failed:run.status().tasks.some(problem)};
  });
  html('choices',times.map(({time,failed},i)=>{
    const current=i+1===sim.queue.definition.limit;
    return '<button data-limit="'+(i+1)+'" class="'+(current?'chosen':'')+'" aria-pressed="'+current+'"><span>'+ (i+1)+t(i?' workers':' worker',' 个执行者')+'</span><span class="track"><i style="width:'+100*time/Math.max(...times.map(x=>x.time))+'%"></i></span><strong>'+clock(time)+(failed?' !':'')+'</strong></button>';
  }).join(''));
  text('compareHelp',(times.some(x=>x.failed)?t('! Some tasks timed out. ','! 部分任务超时。'):'')+
    t('Select a row to restart with that limit. Close to keep the current run.','选择一行，用该上限重新开始。关闭此窗口可保留当前进度。'));
  openDialog('comparison');
};
$('choices').onclick=e=>{
  const b=e.target.closest('button');if(b){$('comparison').close();restart(Number(b.dataset.limit));}
};
function download(state){
  const status=sim.status();
  status.tasks.forEach(row=>row.title=title(row));
  const data=state?{...status,clock:'simulation-ms',historySeconds:sim.log}:definition();
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
  const a=document.createElement('a');
  a.download=state?'queue-state.json':'queue-definition.json';a.href=url;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
  text('announce',t('Download requested','已请求下载')+' '+a.download);
  toggleExport(false);$('export').focus();
}
function toggleExport(open){
  $('downloads').hidden=!open;$('export').setAttribute('aria-expanded',String(open));
}
$('definition').onclick=()=>download(false);$('state').onclick=()=>download(true);
$('export').onclick=()=>toggleExport($('downloads').hidden);
document.addEventListener('click',e=>{if(!e.target.closest('.exportBox'))toggleExport(false);});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('downloads').hidden){toggleExport(false);$('export').focus();}
});

let jsonMode=false, invalid='', draftSample=false;
function invalidMessage(code=''){
  invalid=code;
  text('invalid',code?(errors[code]||errors.json)[Number(zh)]:'');
}
function mode(json){
  jsonMode=json;$('source').hidden=!json;$('gridMode').hidden=json;
  press('tableMode',!json);press('jsonMode',json);
  invalidMessage();
}
function labels(){
  return {limit:t('Concurrency','并发上限'),leaseSeconds:t('Lease (s)','租期（秒）'),maxAttempts:t('Attempts','尝试上限'),
    id:'ID',title:t('Title','标题'),deps:t('Dependencies','依赖 ID'),seconds:t('Time (s)','耗时（秒）')};
}
function editorLanguage(){
  text('editorTitle',t('Edit tasks','编辑任务'));text('toggleEditor',t('简体中文','English'));
  text('tableMode',t('Table','表格'));text('example',t('Load sample','载入示例'));
  button('import','import',t('Import JSON','导入 JSON'));button('add','plus',t('Add task','添加任务'));
  text('syntax',t('Use unique IDs and comma-separated dependency IDs. A task must finish before its lease expires. Applying restarts the simulation.','ID 必须唯一，多个依赖 ID 用英文逗号分隔。任务须在租约到期前完成。应用后从零开始模拟。'));
  text('cancel',t('Cancel','取消'));text('apply',t('Apply & restart','应用并重启'));
  $('source').setAttribute('aria-label',t('Task definition JSON','任务定义 JSON'));
  $('openFile').setAttribute('aria-label',t('Import JSON','导入 JSON'));
  const names=labels();
  document.querySelectorAll('[data-field]').forEach(s=>s.textContent=names[s.dataset.field]);
  document.querySelectorAll('.entry button').forEach((b,i)=>iconButton(b,'close',t('Remove task ','移除任务 ')+(i+1)));
  invalidMessage(invalid);
}
function field(k,v){
  const numeric=['maxAttempts','seconds','leaseSeconds','limit'].includes(k);
  return '<label><span data-field="'+k+'">'+labels()[k]+'</span><input name="'+k+'" type="'+(numeric?'number':'text')+'" value="'+esc(v)+'"></label>';
}
function entry(row){
  const el=document.createElement('div');el.className='entry';
  el.innerHTML=field('id',row.id)+field('title',row.title)+field('deps',row.deps.join(', '))+field('seconds',row.seconds)+'<button></button>';
  const b=el.querySelector('button');
  b.onclick=()=>{el.remove();draftSample=false;editorLanguage();$('add').focus();};
  $('taskFields').append(el);
}
function fillGrid(def){
  html('config',['limit','leaseSeconds','maxAttempts'].map(k=>field(k,def[k])).join(''));
  $('taskFields').replaceChildren();def.tasks.forEach(entry);
  mode(false);editorLanguage();
}
function fromForm(root){
  const row={};
  root.querySelectorAll('input').forEach(input=>{
    row[input.name]=input.type==='number'?Number(input.value):input.value;
  });
  if('deps' in row)row.deps=row.deps.trim()?row.deps.split(',').map(s=>s.trim()):[];
  return row;
}
function readEditor(){
  let data;
  if(jsonMode){
    try{data=JSON.parse($('source').value);}catch{throw new Error('json');}
  }else data={...fromForm($('config')),tasks:Array.from(document.querySelectorAll('.entry'),fromForm)};
  return new Queue(data).definition;
}
$('edit').onclick=()=>{
  draftSample=sample;fillGrid(definition());openDialog('editor');
};
$('toggleEditor').onclick=()=>setLanguage(!zh);
$('editor').oninput=()=>{draftSample=false;invalidMessage();};
$('add').onclick=()=>{
  const used=Array.from(document.querySelectorAll('input[name="id"]'),el=>el.value);
  if(used.length>=64){invalidMessage('tasks');return;}
  let i=1;while(used.includes(nameOf(i)))i++;
  entry({id:nameOf(i),title:nameOf(i),deps:[],seconds:5});
  draftSample=false;editorLanguage();$('taskFields').lastElementChild.querySelector('[name=title]').select();
};
$('jsonMode').onclick=()=>{
  if(jsonMode)return;
  const data={...fromForm($('config')),tasks:Array.from(document.querySelectorAll('.entry'),fromForm)};
  $('source').value=JSON.stringify(data,null,2);mode(true);
};
$('tableMode').onclick=()=>{
  if(!jsonMode)return;
  try{fillGrid(readEditor());}catch(e){invalidMessage(e.message);}
};
$('apply').onclick=()=>{
  try{start(readEditor(),draftSample);$('editor').close();}
  catch(e){invalidMessage(e.message);}
};
$('example').onclick=()=>{draftSample=true;fillGrid(sampleData());};
$('import').onclick=()=>$('openFile').click();
$('openFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  if(file.size>262144){invalidMessage('file');return;}
  try{
    const content=await file.text();
    if(!$('editor').open)return;
    draftSample=false;mode(true);$('source').value=content;
  }catch{invalidMessage('file');}
};
$('guide').onclick=()=>{
  text('helpTitle',t('Simulator & MCP guide','模拟与 MCP 使用指南'));
  const parts=[
    [t('Explore the sample','体验示例'),t('The sample opens paused at 14 seconds. Run advances one simulated second every 0.3 seconds. Next event jumps to a completion or timeout. Reset starts at zero.','示例暂停在第 14 秒。运行时每 0.3 秒推演 1 秒。“下一事件”前进到完成或超时，“重置”回到零点。')],
    [t('Read the timeline','阅读时间轴'),t('Check marks show finished tasks. Mint bars are leased. Dashed bars forecast future work. Select a task to see dependencies or simulate failure. Each failure or timeout uses one attempt.','对勾表示完成，薄荷色表示在途，虚线表示预测。选择任务可查看依赖或模拟失败。失败与超时均消耗一次尝试。')],
    [t('Move a definition to MCP','将定义用于 MCP'),t('Export the task definition. Extract the adapter ZIP. In a trusted MCP client with Node.js 20+, set the command to node and pass the absolute path of main.cjs as one argument. Use one connection for all workers.','导出任务定义并解压适配器。安装有 Node.js 20+ 时，在可信 MCP 客户端中将命令设为 node，用一个参数传入 main.cjs 的绝对路径。所有执行者共用一个连接。')],
    [t('Coordinate explicitly','显式协作'),t('Pass the definition to submit. Call claim with a distinct worker name, then complete or fail with id and receipt. Use status to inspect blockers. Reap runs on access or via reap. Closing the server discards state.','用定义调用 submit。以唯一 worker 名调用 claim，凭 id 和 receipt 调用 complete 或 fail。用 status 查询阻塞。操作时或调用 reap 回收到期租约。进程关闭后状态消失。')],
    [t('Keep local copies','保留本地副本'),t('The page never connects to the server. Only a language choice is saved. Import a definition to start over. Current state is a report, not a resumable queue. No commands are run.','网页不连接服务器，只保存手动选择的语言。导入任务定义可重开模拟，当前状态仅供查看，不能续跑。不会执行命令。')]
  ];
  html('instructions',parts.map(([a,b])=>'<h3>'+a+'</h3><p>'+b+'</p>').join(''));openDialog('help');
};
translate();start(sampleData(),true,true);
