const $=id=>document.getElementById(id);
const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pref='LXEffortLinnet.language';
let language='en';
try{if(localStorage.getItem(pref)==='zh-CN')language='zh-CN';}catch{}
const t=(en,zh)=>language==='zh-CN'?zh:en;
const tier=e=>Router.tier(e,language);
const num=n=>!Number.isFinite(n)?'—':n.toLocaleString('en-US');
const pad=n=>String(n).padStart(2,'0');
const example=()=>({
  models:[
    {name:'Kite Mini',available:true,context:32000,quota:128,cost:1,efforts:['low','medium'],tags:['code','docs'],features:['tools']},
    {name:'Cedar Pro',available:true,context:128000,quota:42,cost:2,efforts:['low','medium','high'],tags:['code','docs'],features:['tools','vision']},
    {name:'Atlas Max',available:true,context:256000,quota:86,cost:4,efforts:['medium','high','xhigh'],tags:['code','docs','design'],features:['tools','vision']},
    {name:'Slate Vision',available:true,context:64000,quota:24,cost:3,efforts:['medium','high'],tags:['design','docs'],features:['vision']}
  ],
  tasks:[
    {name:'Review API changes',complexity:4,tokens:18600,units:3,tags:['code'],features:['tools']},
    {name:'Format release notes',complexity:1,tokens:2400,units:1,tags:['docs'],features:[]},
    {name:'Check layout screenshots',complexity:3,tokens:8200,units:2,tags:['design'],features:['vision']},
    {name:'Plan database migration',complexity:5,tokens:48000,units:4,tags:['code'],features:['tools']}
  ],
  rules:structuredClone(Router.defaults)
});
let data=example(), index=0, source='sample', output, error='', timer;
const active=()=>data.tasks[index];
const icons={
  route:'M4 5h4l8 14h4 M4 19h4l8-14h4 M17 2l3 3-3 3 M17 16l3 3-3 3',
  cube:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5 M12 12v10 M7 5l9 5',
  tune:'M3 7h4m4 0h10M3 17h10m4 0h4 M7 4h4v6H7z M13 14h4v6h-4z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3v.2',
  reload:'M4 6v6h6 M4 12a8 8 0 1 1 2 6',
  up:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',down:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
  save:'M4 3h13l4 4v14H4zM8 21v-8h9v8M8 3v6h8V3',
  plus:'M5 12h14M12 5v14',next:'m9 5 7 7-7 7',close:'M6 6l12 12M18 6 6 18',
  edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',check:'m4 12 5 5L20 6',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',
  compare:'M3 7h17l-4-4M21 17H4l4 4',pin:'M14 3l7 7-4 1-4 5-1 4-8-8 4-1 5-4zM8 16l-5 5',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  file:'M6 3h8l5 5v13H6zM14 3v6h5M9 15h7m-3-3v6',
  task:'M5 4h14v17H5zM9 4V2h6v2M9 10h6M9 15h4',
  dot:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
};
const icon=k=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const btn=(id,label,ic,cl='',attrs='')=>`<button type="button" id="${id}" class="${cl}" ${attrs}>${ic?icon(ic):''}${label}</button>`;
const named=(label)=>`aria-label="${h(label)}" title="${h(label)}"`;
const field=(id,label,val='',type='text',extra='')=>`<label>${label}<input id="${id}" type="${type}" value="${h(val)}" ${extra}></label>`;
const pick=(id,label,options,v)=>`<label>${label}<select id="${id}">${options.map(([a,b])=>`<option value="${h(a)}" ${a===v?'selected':''}>${h(b)}</option>`).join('')}</select></label>`;
const tierChip=e=>e?`<span class="tier"><span class="bars" aria-hidden="true">${Router.levels.map((_,i)=>`<i class="${i<=Router.levels.indexOf(e)?'on':''}"></i>`).join('')}</span>${h(tier(e))}</span>`:'—';
function notify(text){
  clearTimeout(timer);$('notice').textContent=text;
  timer=setTimeout(()=>$('notice').textContent='',3700);
}
function mark(){if(source==='sample')source='modified';}
function confirmReplace(){
  return source==='sample'||(!data.tasks.length&&!data.models.length)||confirm(t('Replace this workspace? Download your setup first to keep it.','替换当前工作区？如需保留数据，请先下载配置。'));
}
function saveJSON(object,name){
  const url=URL.createObjectURL(new Blob([JSON.stringify(object,null,2)+'\n'],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='LXEffortLinnet-'+name+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  notify(t('Download requested. Check your browser downloads.','已请求下载，请查看浏览器下载列表。'));
}
function menu(){
  $('menu').innerHTML=`<nav>
    ${btn('workspace',t('Workspace','工作区'),'route','nav active','aria-current="page"')}
    ${btn('models',t('Models','模型')+`<span class="count">${data.models.length}</span>`,'cube','nav')}
    ${btn('rules',t('Rules','规则'),'tune','nav')}
    </nav><div class="tools">${btn('help',t('Guide','使用指南'),'help','plain')}
    <div class="lang">${btn('en','English',null,'',`lang="en" aria-pressed="${language==='en'}"`)}
    ${btn('zh','简体中文',null,'',`lang="zh-CN" aria-pressed="${language==='zh-CN'}"`)}</div></div>`;
}
function constraints(){
  const a=active();
  return `<section class="side entry"><div class="line"><h2>${icon('task')}${t('Task constraints','任务约束')}</h2>
    ${btn('removeTask','','trash','plain small',named(t('Delete task','删除任务')))}</div>
    ${field('name',t('Task name','任务名称'),a.name)}
    <div><div class="line"><span class="label">${t('Complexity','复杂度')}</span><b id="floor"></b></div>
    <div class="steps">${[1,2,3,4,5].map(n=>btn('level'+n,n,null,'',`data-level="${n}" aria-pressed="${n===a.complexity}" ${named(t('Complexity ','复杂度 ')+n)}`)).join('')}</div></div>
    <div class="pair">${field('tokens',t('Input tokens','输入词元数'),a.tokens,'number','min="0"')}${field('units',t('Requests','请求次数'),a.units??1,'number','min="1"')}</div>
    ${field('tags',t('Task tags','任务标签'),(a.tags||[]).join(', '),'text',`placeholder="${t('Comma-separated','用英文逗号分隔')}"`)}
    ${field('features',t('Required features','必需功能'),(a.features||[]).join(', '),'text',`placeholder="${t('Comma-separated','用英文逗号分隔')}"`)}
    ${btn('pin',a.pin?t('Edit manual choice','修改手动指定'):t('Override selection','手动指定'),'pin','outline wide')}</section>`;
}
function track(candidates,winner){
  const n=candidates.length;
  const pos=i=>n===1?98:22+152*i/(n-1);
  const routes=candidates.map((c,i)=>{
    const y=pos(i),d=y-98,k=Math.min(Math.abs(d)*.48,38);
    const bend=133+Math.min(26,Math.abs(d)*.34);
    const path=`M36 98H${bend} L${bend+k} ${98+Math.sign(d)*k} H${258-k} L${258-k+Math.abs(d)-k} ${y} H351`;
    const selected=c.model===winner;
    return `<path d="${path}" stroke="${selected?'#a5f5bd':c.eligible?'#64bfbd':'#7b9f9d'}" fill="none" stroke-width="${selected?4:2}" ${!c.eligible?'stroke-dasharray="5 6"':''} stroke-linejoin="round"/>`;
  });
  const selectedIndex=candidates.findIndex(c=>c.model===winner);
  if(selectedIndex>=0)routes.push(routes.splice(selectedIndex,1)[0]);
  return `<div class="tracks">
  <svg aria-hidden="true" viewBox="0 0 400 196">
    <g fill="none" stroke="#609d93" opacity=".32"><path d="M36 16V180M116 16V180M196 16V180M276 16V180M356 16V180" stroke-dasharray="2 6"/></g>
    ${routes.join('')}
    <circle cx="36" cy="98" r="21" fill="#0c4849" stroke="#608e85"/><circle cx="36" cy="98" r="13" fill="${winner?'#a5f5bd':'#c9d9fa'}"/>
    <path d="M30 98h11m-5-5 5 5-5 5" fill="none" stroke="#0b3b3a" stroke-width="2"/>
    ${candidates.map((c,i)=>`<g transform="translate(350 ${pos(i)})"><circle r="6" fill="${c.model===winner?'#affac8':'#103f42'}" stroke="${c.eligible?'#91e8c4':'#a6bfbb'}" stroke-width="2"/></g>`).join('')}
  </svg>
  ${candidates.map((c,i)=>`<button class="station ${c.model===winner?'selected':''}" style="top:${pos(i)/1.96}%" data-candidate="${data.models.findIndex(m=>m.name===c.model)}" aria-label="${h(c.model)}"><span>${pad(data.models.findIndex(m=>m.name===c.model)+1)}</span><span class="tip">${h(c.model)} · ${h(c.reasons.join(' / ')||tier(c.effort))}</span></button>`).join('')}</div>`;
}
function result(r){
  const c=r.candidates,eligible=c.filter(x=>x.eligible),shown=c.length<=5?c:c.filter(x=>x.model===r.model||x.rank<=4).slice(0,5);
  for(const x of c)if(shown.length<Math.min(5,c.length)&&!shown.includes(x))shown.push(x);
  const blocked=r.status==='stopped';
  return `<div class="signal"><div class="line"><span class="over">${r.status==='manual'?t('Manual choice','手动指定'):t('Recommended model','推荐模型')}</span>
    <span class="live">${icon(blocked?'close':'check')}${blocked?t('Stopped','已停止'):t('Matched','已匹配')}</span></div>
    <div class="winnerLine"><h2 id="winner">${h(r.model??t('No match','没有合适的模型'))}</h2>${tierChip(r.effort)}</div></div>
    ${track(shown,r.model)}
    <div class="why"><strong>${t('Decision','推荐依据')}</strong><p>${h(r.reason)}</p>
    <div class="backup">${icon('route')}${t('Fallback','备选')}<b>${r.fallback?h(r.fallback.model)+' · '+tier(r.fallback.effort):t('None','无')}</b></div></div>`;
}
function candidates(r){
  return `<div class="line"><h2>${icon('cube')}${t('Model shortlist','候选模型')}</h2><b class="badge">${r.candidates.filter(x=>x.eligible).length}/${r.candidates.length} ${t('eligible','符合')}</b></div>
    <div class="cList">${r.candidates.map((c,i)=>`<button class="candidate ${c.model===r.model?'chosen':''}" data-candidate="${i}">
      <span class="num">${pad(i+1)}</span><span class="cInfo"><strong>${h(c.model)}</strong>
      <small>${c.eligible?t('Cost ','成本 ')+c.cost+t(' · ',' · ')+num(c.quota)+t(' left',' 次可用'):h(c.reasons[0])}</small></span>
      <span class="status">${c.model===r.model?icon('check')+t('Selected','已选'):c.eligible?t('Eligible','符合'):t('Excluded','淘汰')}</span>${icon('next')}</button>`).join('')}</div>
    ${btn('manage',t('Edit model table','编辑模型表'),'edit','plain wide')}`;
}
function queue(){
  const a=data.tasks;
  return `<div class="line queueHead"><h2>${icon('list')}${t('Task queue','任务队列')} <span class="count">${a.length}</span></h2>
    <div class="tools">${btn('compare',t('Compare rules','比较规则'),'compare','outline',output?'':'disabled')}
    ${btn('addTask',t('Add task','添加任务'),'plus','outline',error||a.length>=100?'disabled':'')}</div></div>
    ${a.length?`<div class="row labels"><span>${t('Task','任务')}</span><span>${t('Complexity','复杂度')}</span><span>${t('Input tokens','输入词元数')}</span><span>${t('Model','模型')}</span><span>${t('Effort','推理强度')}</span><span>${t('Status','状态')}</span></div><div class="rows">${a.map((task,i)=>{
      const r=output?.routes[i];
      return `<div class="row taskRow ${index===i?'current':''}">
      <button class="pickTask plain" data-task="${i}" ${error?'disabled':''} aria-pressed="${index===i}"><span class="num">${pad(i+1)}</span>${h(task.name)||'—'}</button>
      <span class="meter">${task.complexity} ${[1,2,3,4,5].map(n=>`<i class="${n<=task.complexity?'on':''}"></i>`).join('')}</span>
      <span>${num(task.tokens)}</span><strong>${h(r?.model??'—')}</strong>${tierChip(r?.effort)||'—'}
      <span class="state ${r?.status}">${r?({stopped:t('Stopped','已停止'),manual:t('Manual','手动指定'),routed:t('Routed','已推荐')})[r.status]:'—'}</span></div>`;
    }).join('')}</div>`:`<p class="empty">${t('Add your first task or import a setup.','请添加第一项任务或导入配置。')}</p>`}`;
}
function render(){
  document.documentElement.lang=language;
  document.title='LXEffortLinnet · '+t('Task router','任务路由');
  menu();
  $('main').innerHTML=`<div class="line title"><div><div class="heading"><h1>${t('Task router','任务路由')}</h1><span id="source"></span></div>
    <p>${t('Adjust constraints to see which model and effort fit each task.','调整任务约束，即时查看每项任务适用的模型与推理强度。')}</p></div>
    <div class="tools actions">${btn('sample',t('Load sample','载入示例'),'reload','plain')}${btn('new',t('New setup','新建配置'),'file','plain')}
    ${btn('import',t('Import JSON','导入 JSON'),'up','outline')}${btn('save',t('Save setup','保存配置'),'save','outline')}
    ${btn('export',t('Export routes','导出路由'),'down','primary')}</div></div>
    <div class="board">${active()?constraints():`<section class="side"><h2>${t('Task constraints','任务约束')}</h2><p>${t('Add a task to begin.','添加任务以开始。')}</p>${btn('first',t('Add task','添加任务'),'plus','outline')}</section>`}
    <section id="result" aria-live="polite" aria-label="${t('Route map','路由图')}"></section><section id="list" class="side"></section></div>
    <section id="queue"></section><footer>${icon('lock')}${t('Offline · Recommendations only. Request balances are checked independently for each task.','本地离线 · 仅提供建议。每项任务独立核对额度。')}</footer>`;
  if(active())for(const [id,value] of Object.entries(raw))$(id).value=value;
  update();
}
function update(){
  output=null;error='';
  const a=active();
  try{
    if(a)Router.validate(data.tasks,Router.schema.properties.tasks,language,'tasks');
    if(a&&data.models.length) output=Router.route(data,language);
  }catch(e){error=e.message;}
  if(a){
    if(!Number.isFinite(a.tokens)||!Number.isFinite(a.units??1))error=t('Enter whole numbers for input tokens and requests.','请在输入词元数和请求次数中填写整数。');
    else if(!a.name.trim())error=t('Enter a task name.','请填写任务名称。');
  }
  const r=output?.routes[index];
  $('source').textContent={sample:t('Sample data','示例数据'),modified:t('Edited sample','已修改示例'),user:t('Your setup','自填配置')}[source];
  $('export').disabled=$('save').disabled=!output;
  $('rules').disabled=$('models').disabled=!!error;
  if(a){
    $('floor').textContent=t('Min. ','最低 ')+tier((data.rules?.floors||Router.defaults.floors)[a.complexity-1]);
    $('pin').disabled=!output;
  }
  $('result').dataset.status=r?.status||'empty';
  $('result').innerHTML=r?result(r):`<div class="empty"><h2>${error?t('Check the task','检查任务'):t('Ready to route','准备路由')}</h2><p>${h(error||t('Add at least one model and one task.','请至少添加一个模型和一项任务。'))}</p></div>`;
  $('list').innerHTML=r?candidates(r):`<h2>${t('Models','模型')} · ${data.models.length}</h2>${btn('manage',t('Edit model table','编辑模型表'),'edit','outline',error?'disabled':'')}`;
  $('queue').innerHTML=queue();
}
