const panel=$('panel');
const split=value=>value.trim()?value.split(',').map(x=>x.trim()):[];
const number=id=>$(id).value===''?NaN:Number($(id).value);
const getRules=()=>({...Router.defaults,...data.rules});
const priorities=()=>[['cost',t('Lowest cost','成本最低')],['quota',t('Most requests left','剩余额度最多')],['fit',t('Closest effort','强度最接近')]];
const efforts=()=>Router.levels.map(e=>[e,tier(e)]);
let view='',target=-1,dirty=false,raw={},payloadReading=false;
function dialog(title,body,action){
  panel.innerHTML=`<div class="drawerHeader"><h2 id="heading">${title}</h2><div class="tools">${btn('swap',t('简体中文','English'),null,'plain')}${btn('close','','close','plain',named(t('Close','关闭')))}</div></div>
  <div class="inside">${body}</div>
  <div class="drawerFooter"><p id="problem" role="alert"></p>${action?btn('cancel',t('Cancel','取消'),null,'outline')+btn('apply',action,'check','primary'):btn('done',t('Done','完成'),'check','primary')}</div>`;
  if(!panel.open)panel.showModal();
  panel.querySelector('input:not([type=hidden]),select,textarea,#addModel')?.focus();
}
function modelList(){
  dialog(t('Model table','模型能力表'),`<p>${t('Enter model limits yourself. Cost is a relative tier from 1 (cheapest) to 9. Quota is the remaining number of requests.','请自行填写模型上限。成本为 1（最便宜）至 9 的相对等级。额度指剩余请求次数。')}</p>
    <div class="tools">${btn('addModel',t('Add model','添加模型'),'plus','primary',data.models.length>=24?'disabled':'')}
    ${btn('importModels',t('Import models','导入模型'),'up','outline')}</div>
    ${data.models.map((m,i)=>`<article class="modelRow"><div class="line"><strong>${h(m.name)}</strong>
    <div class="tools">${btn('modify'+i,t('Edit','编辑'),'edit','editModel outline',`data-edit="${i}"`)}
    ${btn('delete'+i,'','trash','plain',`data-delete="${i}" ${named(t('Delete ','删除 ')+m.name)}`)}</div></div>
    <p>${m.available?t('Available','可用'):t('Unavailable','不可用')} · ${num(m.context)} ${t('tokens','词元')} · ${num(m.quota)} ${t('left','次可用')} · ${t('Cost ','成本 ')}${m.cost}</p>
    <p>${m.efforts.map(tier).join(' / ')} · ${h([...(m.tags||[]),...(m.features||[])].join(', '))}</p></article>`).join('')}`);
}
function modelForm(){
  const m=data.models[target]||{available:true,efforts:[],cost:1};
  dialog(target<0?t('Add model','添加模型'):t('Edit model','编辑模型'),`<div class="form">
  ${field('modelName',t('Model name','模型名称'),m.name)}
  <div class="pair">${field('context',t('Context limit (tokens)','上下文上限（词元）'),m.context,'number','min="1"')}
  ${field('quota',t('Requests left','剩余请求次数'),m.quota,'number','min="0"')}</div>
  ${field('cost',t('Cost tier (1–9)','成本等级（1–9）'),m.cost,'number','min="1" max="9"')}
  <fieldset><legend>${t('Supported effort levels','支持的推理强度')}</legend><div class="tools">${efforts().map(([key,name])=>`<label class="check"><input id="effort-${key}" type="checkbox" ${m.efforts.includes(key)?'checked':''}>${name}</label>`).join('')}</div></fieldset>
  ${field('modelTags',t('Allowed tags (comma-separated)','支持的标签（英文逗号分隔）'),m.tags?.join(', '))}
  ${field('modelFeatures',t('Features (comma-separated)','功能（英文逗号分隔）'),m.features?.join(', '))}
  <label class="check"><input id="available" type="checkbox" ${m.available?'checked':''}>${t('Available for routing','可用于路由')}</label></div>`,t('Save model','保存模型'));
}
function manual(){
  const pin=active().pin;
  const names=data.models.map(m=>m.name);
  if(pin&&!names.includes(pin.model))names.push(pin.model);
  dialog(t('Manual selection','手动指定'),`<div class="form"><p>${t('All constraints still apply. An ineligible choice stops this task until you clear or change it.','所有约束仍然生效。指定不合条件的选项会停止此任务，直至取消或修改指定。')}</p>
    ${pick('pinModel',t('Model','模型'),[['',t('Automatic selection','自动选择')],...names.map(n=>[n,n])],pin?.model)}
    <div id="pinField"></div><p id="pinHint"></p></div>`,t('Apply selection','应用选择'));
  pinChoices(pin?.effort);
}
function pinChoices(value){
  const id=$('pinModel').value;
  const c=output.routes[index].candidates.find(x=>x.model===id);
  const allowed=c?.allowed.slice()||[];
  if(value&&!allowed.includes(value))allowed.push(value);
  $('pinField').innerHTML=pick('pinEffort',t('Effort','推理强度'),[['',t('Lowest sufficient level','满足要求的最低档')],...allowed.map(e=>[e,tier(e)])],value);
  $('pinEffort').disabled=!id;
  $('pinHint').textContent=!id?'':!c?t('Model not found.','找不到该模型。'):c.reasons.join(' · ');
}
const pairText=x=>x.model?h(x.model)+' · '+tier(x.effort):t('Stopped','已停止');
function ruleInputs(){
  return {priority:$('priority').value,maxCost:number('maxCost'),reserve:number('reserve'),floors:[1,2,3,4,5].map(n=>$('floor'+n).value)};
}
function ruleForm(){
  const r=getRules();
  dialog(t('Compare routing rules','比较路由规则'),`<div class="form">
    ${pick('priority',t('Ranking priority','排序优先级'),priorities(),r.priority)}
    <div class="pair">${field('maxCost',t('Cost ceiling (1–9)','最高成本（1–9）'),r.maxCost,'number','min="1" max="9"')}
    ${field('reserve',t('Requests to reserve','最低保留请求次数'),r.reserve,'number','min="0"')}</div>
    <fieldset><legend>${t('Minimum effort by complexity','各复杂度对应的最低推理强度')}</legend>
    <div class="floors">${r.floors.map((e,i)=>pick('floor'+(i+1),pad(i+1),efforts(),e)).join('')}</div></fieldset>
    <p id="rankHelp"></p>
    <div id="comparison" aria-live="polite"></div>
    ${data.previousRules?btn('previous',t('Load previous rules','载入上次规则'),'reload','outline'):''}</div>`,t('Apply rules','应用规则'));
  previewRules();
}
function previewRules(){
  const r=ruleInputs();
  $('rankHelp').textContent={
    cost:t('Cost → effort → remaining requests → table order','成本 → 强度 → 剩余额度 → 表格顺序'),
    fit:t('Effort → cost → remaining requests → table order','强度 → 成本 → 剩余额度 → 表格顺序'),
    quota:t('Remaining requests → cost → effort → table order','剩余额度 → 成本 → 强度 → 表格顺序')
  }[r.priority];
  try{
    Router.validate(r,Router.schema.properties.rules,language,'rules');
    $('apply').disabled=false;$('problem').textContent='';
    if(!output)return;
    const {comparison}=Router.route({...data,previousRules:getRules(),rules:r},language);
    const n=comparison.filter(x=>x.changed).length;
    $('comparison').innerHTML=`<div class="line"><h3>${t('Batch preview','批量预览')}</h3><b class="badge">${n} / ${comparison.length} ${t('changed','变化')}</b></div>
      <div class="compareRow labels"><span>${t('Task','任务')}</span><span>${t('Current','当前')}</span><span>${t('Proposed','拟应用')}</span></div>
      ${comparison.map(x=>`<div class="compareRow ${x.changed?'changed':''}"><span>${h(x.task)}</span><span>${pairText(x.before)}</span><b>${x.changed?'↗ ':''}${pairText(x.after)}</b></div>`).join('')}`;
  }catch(e){$('problem').textContent=e.message;$('comparison').textContent='';$('apply').disabled=true;}
}
function details(){
  const r=output.routes[index],c=r.candidates[target],m=data.models[target];
  dialog(h(c.model),`<div class="form">
    <h3>${c.eligible?t('Eligible · rank ','符合条件 · 排名 ')+c.rank:t('Excluded','已淘汰')}</h3>
    ${c.reasons.map(x=>`<div class="warning">${h(x)}</div>`).join('')}
    <div>${[[t('Task','任务'),active().name],[t('Input / context limit','输入 / 上下文上限'),num(active().tokens)+' / '+num(c.context)],
    [t('Needed incl. reserve / left','所需（含预留）/ 剩余'),r.needed+' / '+c.quota],[t('Cost / ceiling','成本 / 上限'),c.cost+' / '+getRules().maxCost],
    [t('Minimum effort','最低强度'),tier(r.floor)],[t('Supported levels','支持的强度'),m.efforts.map(tier).join(' · ')],
    [t('Tags','标签'),m.tags?.join(', ')||'—'],[t('Features','功能'),m.features?.join(', ')||'—']].map(([k,v])=>`<div class="detail line"><span>${k}</span><b>${h(v)}</b></div>`).join('')}</div>
    ${btn('editOne',t('Edit model','编辑模型'),'edit','outline')}</div>`,c.eligible?t('Use this model','指定此模型'):null);
}
function importer(only){
  dialog(only?t('Import models','导入模型'):t('Import JSON','导入 JSON'),`<div class="form">
    <p>${only?t('Load a models array or setup. Tasks and rules stay unchanged.','导入模型数组或配置。现有任务和规则保持不变。'):t('Select a setup saved here or paste JSON with models and tasks. Route reports are output only.','选择已保存的配置，或粘贴含 models 和 tasks 的 JSON。路由报告仅供查看。')}</p>
    <p>${t('UTF-8 · up to 1 MiB. Data stays in this tab.','UTF-8 · 最大 1 MiB。数据保留在此标签页中。')}</p>
    <label class="fileLabel">${t('Choose JSON file','选择 JSON 文件')}<input type="file" id="file" accept=".json,application/json"></label>
    <label>${t('JSON text','JSON 文本')}<textarea id="payload" spellcheck="false" rows="13"></textarea></label></div>`,t('Import','导入'));
}
function guide(){
  dialog(t('Quick guide','使用指南'),`<div class="guide">
    <h3>${t('1. Start with your data','1. 准备数据')}</h3><p>${t('The first workspace is fictional. Choose New setup, add models and tasks, or edit the sample. Separate tags and features with commas. All must match exactly, including case.','首屏使用虚构示例。新建配置后添加模型和任务，或直接编辑示例。标签和功能用英文逗号分隔，要求全部匹配，区分大小写。')}</p>
    <h3>${t('2. Check a recommendation','2. 核对推荐')}</h3><p>${t('Select a task in the queue. Edits update the result immediately. Each request counts as one unit. A model must fit the input, reserve and cost ceiling. The lowest supported effort at or above the minimum wins for that model.','从队列选择任务。修改后立即更新结果。每次请求占一份额度。模型需满足输入长度、预留额度和成本限制。每个模型取其支持且达到最低要求的最小强度。')}</p>
    <p>${t('Bright route = selection. Thin = eligible. Dashed = excluded. The map shows up to five models. Open any row for details. Manual choices never bypass constraints.','亮线为已选，细实线为符合条件，虚线为淘汰。图上最多显示五个模型。点开模型行查看详情，手动指定也要满足所有约束。')}</p>
    <h3>${t('3. Compare and save','3. 比较与保存')}</h3><p>${t('Compare rules previews this batch with proposed changes. Applying keeps one previous rule set. Save setup downloads editable JSON for import or the adapter. Export routes downloads decisions and any comparison.','比较规则可预览整批变化。应用后保留上一版规则。保存配置可下载用于导入或适配器的 JSON，导出路由可下载推荐和已有对比。')}</p>
    <p>${t('Up to 24 models and 100 tasks. Only language is remembered. Save before closing. No model calls, automatic switching or usage tracking.','最多 24 个模型、100 项任务。仅记住语言，请在关闭前保存。不调用模型、不自动切换、不记账。')}</p></div>`);
}
function openPanel(mode,i=-1){
  $('notice').textContent='';view=mode;target=i;dirty=false;
  if(mode==='models') modelList();
  if(mode==='model') modelForm();
  if(mode==='rules') ruleForm();
  if(mode==='candidate') details();
  if(mode==='import'||mode==='importModels') importer(mode==='importModels');
  if(mode==='pin') manual();
  if(mode==='help') guide();
  if(mode==='task') dialog(t('Add task','添加任务'),`<div class="form">${field('taskName',t('Task name','任务名称'))}
    <p>${t('Set complexity, tokens and required features in the workspace.','创建后在工作区设置复杂度、输入词元数和必需功能。')}</p></div>`,t('Add task','添加任务'));
}
function closePanel(force=false){
  if(!force&&dirty&&!confirm(t('Discard these unapplied edits?','放弃尚未应用的修改？')))return;
  view='';dirty=false;panel.close();
}
function switchLang(to){
  const fields=Array.from(panel.querySelectorAll('input:not([type=file]),textarea,select'),el=>[el.id,el.value,el.checked]);
  const before=dirty,scroll=panel.querySelector('.inside')?.scrollTop;
  language=to;
  try{localStorage.setItem(pref,to);}catch{}
  $('notice').textContent='';render();
  if(view){
    openPanel(view,target);
    for(const [id,value,checked] of fields){
      $(id).value=value;
      if($(id).type==='checkbox')$(id).checked=checked;
      if(id==='pinModel')pinChoices(fields.find(a=>a[0]==='pinEffort')?.[1]);
    }
    if(view==='rules')previewRules();
    panel.querySelector('.inside').scrollTop=scroll;dirty=before;
    $('swap').focus({preventScroll:true});
  }else $(to==='en'?'en':'zh').focus({preventScroll:true});
}
function apply(){
  let message=t('Changes applied.','修改已应用。');
  if(view==='model'){
    const model={name:$('modelName').value,context:number('context'),quota:number('quota'),cost:number('cost'),available:$('available').checked,
      efforts:Router.levels.filter(e=>$('effort-'+e).checked),tags:split($('modelTags').value),features:split($('modelFeatures').value)};
    const models=data.models.slice();models[target<0?models.length:target]=model;
    Router.validate(models,Router.schema.properties.models,language,'models');
    const old=data.models[target]?.name;
    if(old)for(const task of data.tasks)if(task.pin?.model===old)task.pin.model=model.name;
    data.models=models;mark();render();openPanel('models');return;
  }else if(view==='task'){
    const tasks=[...data.tasks,{name:$('taskName').value,complexity:1,tokens:0,units:1,tags:[],features:[]}];
    Router.validate(tasks,Router.schema.properties.tasks,language,'tasks');
    index=tasks.length-1;data.tasks=tasks;raw={};
  }else if(view==='candidate')active().pin={model:data.models[target].name};
  else if(view==='pin'){
    const model=$('pinModel').value,effort=$('pinEffort').value;
    if(model)active().pin=effort?{model,effort}:{model};
    else delete active().pin;
  }else if(view==='rules'){
    const rules=ruleInputs();Router.validate(rules,Router.schema.properties.rules,language);
    data.previousRules=getRules();data.rules=rules;
  }else if(view==='import'||view==='importModels'){
    const text=$('payload').value;
    if(new Blob([text]).size>1048576)throw Error(t('Split the file into batches under 1 MiB.','请拆分为小于 1 MiB 的文件。'));
    let parsed;
    try{parsed=JSON.parse(text);}catch{throw Error(t('Invalid JSON. Check quotes, commas and brackets.','JSON 无效，请检查引号、逗号和括号。'));}
    const only=view==='importModels';
    if(only)Router.validate(Array.isArray(parsed)?parsed:parsed?.models,Router.schema.properties.models,language,'models');
    else Router.validate(parsed,Router.schema,language);
    if(!confirmReplace())return;
    if(only){data.models=Array.isArray(parsed)?parsed:parsed.models;}
    else{data=parsed;index=0;raw={};source='user';}
    message=t('Imported. Review the new recommendations.','已导入，请核对新建议。');
  }
  mark();closePanel(true);render();notify(message);
}
panel.addEventListener('cancel',e=>{e.preventDefault();closePanel();});
panel.addEventListener('input',e=>{
  dirty=true;$('problem').textContent='';
  if(view==='rules')previewRules();
  if(e.target.id==='pinModel')pinChoices();
});
panel.addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file||payloadReading)return;
  payloadReading=true;
  $('problem').textContent=t('Reading file…','正在读取文件…');
  const box=$('payload'),applyButton=$('apply'),picker=$('file');
  box.disabled=applyButton.disabled=picker.disabled=$('swap').disabled=true;
  try{
    if(file.size>1048576)throw Error();
    box.value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(box.isConnected)$('problem').textContent='';
  }catch{if(box.isConnected)$('problem').textContent=t('Choose a UTF-8 JSON file up to 1 MiB.','请选择不大于 1 MiB 的 UTF-8 JSON 文件。');}
  finally{
    payloadReading=false;picker.value='';
    if(box.isConnected)box.disabled=applyButton.disabled=picker.disabled=$('swap').disabled=false;
  }
});
$('main').addEventListener('input',e=>{
  const el=e.target,k=el.id;
  if(!['tokens','name','units','features','tags'].includes(k))return;
  raw[k]=el.value;
  active()[k]=el.type==='number'?number(k):k==='name'?el.value:split(el.value);
  mark();update();
});
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||b.disabled)return;
  const id=b.id,d=b.dataset;
  if(id==='en'||id==='zh'||id==='swap')return switchLang(id==='en'||id==='swap'&&language==='zh-CN'?'en':'zh-CN');
  if(['close','cancel','done'].includes(id))return closePanel();
  if(id==='workspace')return $('name')?.focus();
  if(['models','manage','rules','compare','pin','help','import','importModels','addModel','addTask','first'].includes(id))
    return openPanel(({manage:'models',compare:'rules',addModel:'model',addTask:'task',first:'task'})[id]||id);
  if(id==='apply'){try{apply();}catch(e){$('problem').textContent=e.message;}return;}
  if(id==='save'||id==='export')return saveJSON(id==='save'?data:output,id==='save'?'setup':'routes');
  if(d.candidate!==undefined)return openPanel('candidate',+d.candidate);
  if(d.edit!==undefined||id==='editOne')return openPanel('model',id==='editOne'?target:+d.edit);
  if(d.delete!==undefined){
    if(confirm(t('Remove this model? Tasks pinned to it will stop.','移除此模型？指定该模型的任务将停止。'))){
      data.models.splice(+d.delete,1);mark();render();openPanel('models');
    }return;
  }
  if(id==='previous'){
    const r={...Router.defaults,...data.previousRules};
    for(const key of ['priority','maxCost','reserve'])$(key).value=r[key];
    r.floors.forEach((e,i)=>$('floor'+(i+1)).value=e);
    dirty=true;previewRules();return;
  }
  if(id==='sample'||id==='new'){
    if(!confirmReplace())return;
    data=id==='sample'?example():{models:[],tasks:[],rules:structuredClone(Router.defaults)};
    source=id==='sample'?'sample':'user';raw={};index=0;render();return;
  }
  if(id==='removeTask'&&confirm(t('Delete the selected task?','删除所选任务？'))){
    data.tasks.splice(index,1);index=Math.max(0,index-1);raw={};mark();render();return;
  }
  if(d.level){active().complexity=+d.level;mark();render();$(id).focus({preventScroll:true});return;}
  if(d.task!==undefined){
    index=+d.task;raw={};render();$('name').focus({preventScroll:true});
    if($('name').getBoundingClientRect().top<0)$('main').scrollIntoView();
  }
});
render();
