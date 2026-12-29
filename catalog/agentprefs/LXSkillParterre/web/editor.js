'use strict';
const $=s=>document.querySelector(s);
const {parseSkill,validate,catalog,limits,validRole}=Parterre;
const key='LXSkillParterre.lang';
let lang='en';
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN';}catch{}
const t=(en,cn)=>lang==='en'?en:cn;
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pairs=[
  ['Source review','来源审阅','Check citations against the original evidence.','核对引用与原始证据是否一致。','For each claim, list the source and the exact evidence. Flag unsupported claims and conflicting accounts.','逐条列出论断、来源和相应证据。标记缺少依据或相互矛盾的内容。','book'],
  ['Note synthesis','笔记整理','Combine related notes into a concise brief.','合并相关笔记，提炼简明摘要。','Group supplied notes by theme. For each theme, give the main point and one open question. Retain the note IDs.','按主题整理所给笔记。每个主题写出要点和一个待解决问题。保留笔记编号。','files'],
  ['Outline builder','提纲编排','Turn a topic into a structured writing plan.','将主题整理为结构清晰的写作提纲。','Start with the audience and purpose. Propose section headings, each with a question and an example.','先明确受众与目的，拟定各节标题，每节列出一个问题和一个例子。','lines'],
  ['Table analysis','表格分析','Find patterns and gaps in tabular data.','识别表格中的趋势和数据缺口。','Identify units and missing cells. Compare like groups and describe outliers. Separate observations from explanations.','核对单位与缺失值。对比同类组并描述离群值，区分观察与解释。','table'],
  ['Style editor','文风校订','Refine tone, clarity and consistency.','校订语气、清晰度与用词一致性。','Keep the meaning and numerical values. Explain any substantial edits. Mark unclear statements for the author.','保持原意与数值不变。解释重大改动，标记需要作者澄清的语句。','pen'],
  ['Code review','代码审阅','Spot logic errors and suggest focused tests.','识别逻辑错误并提出针对性测试。','Read the supplied code without running it. Describe the trigger, effect and one minimal regression test for each issue.','只阅读所给代码，不运行。针对每个问题列出触发条件、影响和最小回归测试。','code'],
  ['Fact check','事实核对','Separate supported facts from assumptions.','区分有依据的事实和假设。','Extract checkable statements. Classify each as supported, disputed or unresolved using only the supplied material.','提取可核查的陈述，仅根据提供的材料将它们分为有依据、有争议或未解决。','shield'],
  ['Release notes','版本说明','Summarize changes for the people affected.','为受影响的用户概述变更。','Group changes by affected workflow. Explain any required steps and keep version numbers unchanged.','按受影响的工作流程归类变更。说明必要步骤，保留版本号。','sample']
];
const profiles=[['Researcher','研究助手','compass',[1,2,4]],['Writer','写作助手','pen',[2,3,5]],['Reviewer','审阅助手','shield',[1,5,7]],['Developer','开发助手','code',[6,8]]];
function roleName(r){
  if(r.name!==undefined)return r.name;
  const base=t(...profiles[r.index]);
  let name=base,suffix=2;
  while(roles.some(other=>other.name===name))name=base+' '+suffix++;
  return name;
}
const current=()=>roles[active];
let roles,library,demo,active,dirty,mode,query,filter,serial,error='',busy=false,timer,focusBack;
const localized=()=>pairs.map(([a,b,c,d,e,f],i)=>({id:'s'+(i+1),name:t(a,b),description:t(c,d),body:t(e,f)}));
function reset(sample,doc){
  demo=sample;
  roles=sample?profiles.map((r,index)=>({index,chosen:new Set(r[3].map(i=>'s'+i))})):
    [{name:doc?.role||t('Assistant','助手'),chosen:new Set(doc?.skills.map(x=>x.id))}];
  library=sample?localized():doc?.skills||[];
  serial=Math.max(0,...library.map(s=>Number(s.id.slice(1))));
  active=0;mode='workspace';dirty=false;clearFilters();
}
function clearFilters(){query='';filter='all';error='';}
function selection(){return library.filter(s=>current().chosen.has(s.id));}
function dup(s){return library.some(o=>o!==s&&o.name===s.name);}
function label(s){return esc(s.name)+(dup(s)?' <small class="id">'+s.id+'</small>':'');}
function status(message){
  clearTimeout(timer);$('#status').textContent=message;
  timer=setTimeout(()=>{$('#status').textContent='';},3500);
}
function button(id,k,title,cls='plain'){
  return `<button id="${id}" class="${cls}">${icon(k)}${title}</button>`;
}
function compact(id,k,title){
  return `<button class="compact" id="${id}" title="${title}" aria-label="${title}">${icon(k)}</button>`;
}
function fail(reason,file=''){
  const reasons={
    metadata:t('Check the name, description and closing --- line.','请检查名称、说明及结尾的 --- 行。'),
    empty:t('Add some text below the header.','请在元数据之后补充正文。'),
    encoding:t('Save the file as UTF-8 text.','请另存为 UTF-8 文本。'),
    large:t('Use up to 100 Markdown files, 256 KiB each, 4 MiB total and 8 MiB per JSON.','最多 100 份 Markdown，每份 256 KiB，合计 4 MiB，JSON 不超过 8 MiB。'),
    invalid:t('Choose Markdown files or open a valid role JSON separately.','请选择 Markdown 文件，或单独打开有效的角色 JSON。'),
    role:t('Check the role name in the catalog.','请检查目录中的角色名。')
  };
  error=(file?file+' · ':'')+(reasons[reason]||reasons.invalid);
  render();
  $('#error').focus();
}
function show(title,body){
  const dialog=$('#dialog');
  if(!dialog.open)focusBack=document.activeElement;
  dialog.innerHTML=`<header><h2 id="dialogHeading">${title}</h2>${compact('close','x',t('Close','关闭'))}</header>${body}`;
  if(!dialog.open)dialog.showModal();
  $('#close').onclick=()=>dialog.close();
}
$('#dialog').onclose=()=>{if(!$('#dialog').open&&focusBack?.isConnected)focusBack.focus();};
function confirmChange(message,action){
  show(t('Confirm change','确认更改'),`<p>${message}</p><footer>${button('cancel','x',t('Cancel','取消'),'border')}${button('confirm','check',t('Continue','继续'),'primary')}</footer>`);
  $('#cancel').onclick=()=>$('#dialog').close();
  $('#confirm').onclick=()=>{$('#dialog').close();action();};
  $('#cancel').focus();
}
function replace(action){
  confirmChange(t('This replaces all roles and skills here. Export each role you want to keep first.','这会替换此处的所有角色和技能。请先逐一导出需要保留的角色。'),action);
}
function header(){
  const nav=(id,k,title)=>`<button id="${id}" aria-pressed="${mode===id}">${icon(k)}${title}</button>`;
  return `<header class="bar"><nav>${nav('workspace','desk',t('Workspace','工作台'))}${nav('compare','compare',t('Compare roles','对照角色'))}</nav>
    <div class="tools">${button('guide','book',t('Guide','使用指南'))}
    <div class="langs"><button id="en" lang="en" aria-pressed="${lang==='en'}">English</button><button id="zh" lang="zh-CN" aria-pressed="${lang==='zh-CN'}">简体中文</button></div></div></header>`;
}
function roster(){
  return `<aside class="roster"><div class="brand"><svg width="34" height="42" viewBox="5 4 52 54" fill="currentColor" aria-hidden="true"><path d="M30 55Q34 33 33 21" stroke="currentColor" stroke-width="2" fill="none"/><path d="M33 26Q22 17 36 6Q44 17 33 26M31 37Q14 37 10 19Q28 19 31 37M34 34Q35 17 55 16Q49 33 34 34M31 49Q15 50 11 36Q25 35 31 49M34 46Q37 33 53 33Q50 47 34 46"/></svg>LXSkillParterre</div>
    <div class="rail"><h2 class="eyebrow">${t('Assistant roles','助手角色')}</h2>
    ${roles.map((r,i)=>`<button class="role" data-role="${i}" aria-pressed="${active===i}">${icon(profiles[r.index]?.[2]||'user',20)}<span>${esc(roleName(r))}</span><b>${r.chosen.size}</b></button>`).join('')}
    ${button('addRole','plus',t('Add role','新建角色'),'add')}</div>
    <div class="engraving">${specimen}</div>
    <div class="sideEnd">${icon('lock',16)}${t('Local only','仅在本机处理')}<span>v0.1.1</span></div></aside>`;
}
function intro(){
  const compare=mode==='compare';
  return `<div class="intro"><div><div class="title"><h1>${compare?t('Compare roles','对照角色'):t('Skill library','技能库')}</h1>
    ${demo?' <span class="sampleTag">'+t('Sample data','示例数据')+'</span>':''}</div>
    <p>${compare?t('Select a role name to edit its skills.','选择角色名即可编辑该角色的技能。'):
      t('Choose the skills available to ','勾选要提供给「')+'<strong>'+esc(roleName(current()))+'</strong>'+t('.','」的技能。')}</p></div>
    <div class="actions">${button('sample','reset',demo?t('Reset sample','重置示例'):t('Load sample','载入示例'),'border')}
    <div class="split">${button('import','upload',t('Import skills','导入技能'),'primary')}<button id="more" class="primary" aria-label="${t('More file options','更多文件选项')}" aria-expanded="false">${icon('down',16)}</button>
    <div class="menu" hidden>${button('blank','plus',t('Empty workspace','清空工作台'))}${button('open','folder',t('Open role JSON','打开角色 JSON'))}</div></div></div></div>`;
}
function list(){
  return `<section class="library" aria-label="${t('Skill list','技能清单')}"><div class="find">
    <label>${icon('search',19)}<input type="search" id="query" value="${esc(query)}" aria-label="${t('Search skills','搜索技能')}" placeholder="${t('Search skills…','搜索技能…')}"></label>
    <label class="select">${icon('filter',17)}<select id="filter" aria-label="${t('Show skills','筛选技能')}">${['all','on','off'].map((v,i)=>`<option value="${v}" ${filter===v?'selected':''}>${t(['All skills','Enabled','Disabled'][i],['全部技能','已启用','未启用'][i])}</option>`).join('')}</select>${icon('down',15)}</label></div>
    <div id="rows">${rows()}</div></section>`;
}
function filtered(){
  const q=query.trim().toLowerCase();
  return library.filter(s=>(filter==='all'||current().chosen.has(s.id)===(filter==='on'))&&
    (s.name+' '+s.description+' '+s.id).toLowerCase().includes(q));
}
function rows(){
  const subset=filtered();
  if(!subset.length)return `<div class="empty">${icon('folder',32)}<h2>${library.length?t('No matching skills','没有匹配的技能'):t('Your library is empty','技能库为空')}</h2>
    ${library.length?button('restore','reset',t('Clear filters','清除筛选'),'border'):t('Import one or more SKILL.md files.','请导入一份或多份 SKILL.md 文件。')}</div>`;
  const all=subset.every(s=>current().chosen.has(s.id));
  return `<div class="listHead"><span>${t('Skills','技能')} <b>${subset.length}</b></span><button class="link" id="bulk">${all?t('Disable shown','停用所示技能'):t('Enable shown','启用所示技能')}</button></div>`+
    subset.map(s=>{
      const i=library.indexOf(s),on=current().chosen.has(s.id);
      return `<div class="skill"><button class="details" data-view="${s.id}">
        <span class="mark tone${i%6}">${icon(demo?pairs[i][6]:'sample',19)}</span>
        <span class="copy"><b>${label(s)}</b><span>${esc(s.description||t('No description','暂无说明'))}</span></span></button>
        <label class="toggle"><input type="checkbox" id="check-${s.id}" data-id="${s.id}" aria-label="${t('Enable','启用')} ${esc(s.name)} ${s.id}" ${on?'checked':''}>${icon('check',16)}</label></div>`;
    }).join('');
}
function preview(){
  const chosen=selection();
  return `<section class="preview" aria-label="${t('Catalog preview','目录预览')}">
    <div class="cover">${sprig}<h2 class="eyebrow">${icon('eye',17)}${t('Catalog preview','目录预览')}</h2>
    <div class="roleTitle"><h3>${esc(roleName(current()))}</h3>${compact('editRole','edit',t('Edit role','编辑角色'))}</div>
    <p>${t(chosen.length+' of '+library.length+' skills enabled','已启用 '+chosen.length+' / '+library.length+' 项技能')}</p></div>
    <div class="pages">${chosen.map((s,i)=>`<button class="previewItem" data-view="${s.id}"><span>${String(i+1).padStart(2,'0')}</span><b>${label(s)}</b>${icon('right',16)}</button>`).join('')||`<p>${t('No skills enabled. This role will receive an empty catalog.','暂无已启用技能。此角色将收到空目录。')}</p>`}</div>
    <div class="publish"><p>${icon('lock',16)}${t('Only enabled skills go into this JSON.','JSON 仅包含此角色已启用的技能。')}</p>
    ${button('export','download',t('Export role JSON','导出角色 JSON'),'primary')}
    ${button('connect','connect',t('Connect to MCP','接入 MCP'),'border')}</div></section>`;
}
function comparison(){
  return `<section class="matrix" tabindex="0" aria-label="${t('Role comparison','角色对照表')}"><table><thead><tr><th scope="col">${t('Skill','技能')}</th>
    ${roles.map((r,i)=>`<th scope="col"><button data-role="${i}">${icon(profiles[r.index]?.[2]||'user')}${esc(roleName(r))}<small>${t(r.chosen.size+' enabled','已启用 '+r.chosen.size+' 项')}</small></button></th>`).join('')}</tr></thead>
    <tbody>${library.map((s,i)=>`<tr><th scope="row"><button data-view="${s.id}"><span class="mark tone${i%6}">${icon(demo?pairs[i][6]:'sample')}</span><b>${label(s)}</b></button></th>${roles.map(r=>r.chosen.has(s.id)?`<td><span class="yes">${icon('check',17)}${t('Enabled','已启用')}</span></td>`:`<td><span class="no" role="img" aria-label="${t('Disabled','未启用')}">—</span></td>`).join('')}</tr>`).join('')}</tbody></table>
    ${!library.length?'<p class="empty">'+t('Import Markdown to compare roles.','导入 Markdown 后即可对照角色。')+'</p>':''}</section>`;
}

function render(focus){
  document.documentElement.lang=lang;
  document.title='LXSkillParterre · '+t('Role catalogs','分角色启用技能');
  $('#app').innerHTML=roster()+`<div class="surface">${header()}<main>${intro()}${error?`<div id="error" tabindex="-1" role="alert">${icon('alert')}${esc(error)}${compact('dismiss','x',t('Dismiss','关闭'))}</div>`:''}
  ${mode==='workspace'?'<div class="work">'+list()+preview()+'</div>':comparison()}</main></div>`;
  if(focus)$('#'+focus)?.focus({preventScroll:true});
}
function edit(adding){
  if(adding&&roles.length>=limits.roles)return status(t('You can keep up to 32 roles.','最多可保留 32 个角色。'));
  show(adding?t('Add role','新建角色'):t('Edit role','编辑角色'),
    `<form><label for="roleName">${t('Role name','角色名')}</label>
    <input id="roleName" required maxlength="48" autocomplete="off" value="${adding?'':esc(roleName(current()))}" aria-describedby="roleError">
    <p id="roleError" role="alert"></p><footer>${!adding&&roles.length>1?'<button type="button" class="danger" id="delete">'+icon('bin')+t('Delete role','删除角色')+'</button>':''}
    <button class="primary">${icon('check')}${t('Save role','保存角色')}</button></footer></form>`);
  $('#roleName').select();
  $('#dialog form').onsubmit=e=>{
    e.preventDefault();
    const name=$('#roleName').value.trim();
    if(!validRole(name))return $('#roleError').textContent=t('Start with a letter or number. Use letters, numbers, spaces, periods, _ or -.','以字母、汉字或数字开头，可含空格、点、下划线或短横线。');
    if(roles.some((r,i)=>(adding||i!==active)&&roleName(r)===name))return $('#roleError').textContent=t('Choose a different role name.','请换一个未用过的角色名。');
    if(adding){roles.push({name,chosen:new Set()});active=roles.length-1;}
    else current().name=name;
    $('#dialog').close();dirty=true;clearFilters();mode='workspace';render('editRole');
  };
  if($('#delete'))$('#delete').onclick=()=>confirmChange(t('Delete this role and its selection? The library stays intact.','删除这个角色及其选择？技能库会保留。'),()=>{
    roles.splice(active,1);active=0;dirty=true;render('editRole');
  });
}
function detail(s){
  show(label(s),`<p>${esc(s.description||t('No description','暂无说明'))}</p><h3>${t('Instructions','技能正文')} · ${s.id}</h3><pre>${esc(s.body)}</pre>
    <footer>${!demo?button('remove','bin',t('Remove from library','从技能库移除'),'danger'):''}${button('done','check',t('Done','完成'),'primary')}</footer>`);
  $('#done').onclick=()=>$('#dialog').close();
  if($('#remove'))$('#remove').onclick=()=>confirmChange(t('Remove this skill from the library and every role? The original file stays intact.','从技能库和全部角色中移除此技能？原始文件会保留。'),()=>{
    library=library.filter(x=>x!==s);roles.forEach(r=>r.chosen.delete(s.id));dirty=true;render('query');
  });
}
function guide(){
  show(t('Using the workspace','使用工作台'),t(
    '<ol><li>Try the sample, or import Markdown files. The first import replaces the sample with a new library. Later imports add to it.</li><li>Select a role. Check skills to enable them, or click a title to read it. The pencil edits the role. Compare roles to check the differences.</li><li>Export one JSON per role before closing. Only selected skills are saved. Use the arrow beside Import skills to reopen one catalog or start fresh.</li></ol><p>Use UTF-8 Markdown with optional name and description inside --- lines. Up to 100 files, 256 KiB each, 4 MiB total. The editor reads plain text only. Only the language preference is stored automatically.</p>',
    '<ol><li>可先试用示例，或导入 Markdown 文件。首次导入会用新的技能库替换示例，后续导入会追加到技能库。</li><li>选择角色，勾选技能即可启用。点击名称查看原文，点铅笔编辑角色。使用“对照角色”核对差异。</li><li>关闭前请逐个角色导出 JSON。文件只保留已选技能。点击导入按钮旁的箭头可打开单个目录或清空工作台。</li></ol><p>使用 UTF-8 Markdown，可在两行 --- 之间提供 name 和 description。最多 100 份，每份 256 KiB，合计 4 MiB。编辑器仅读取纯文本，只自动保存语言偏好。</p>'));
}
function filename(){return 'role-'+roleName(current())+'.json';}
function connect(){
  const args=['/path/main.cjs','--catalog','/path/'+filename(),'--role',roleName(current()),'--lang',lang];
  show(t('Connect to MCP','接入 MCP'),`<ol><li>${t('Export this role. Unzip the adapter and use Node.js 20 or newer.','导出当前角色。解压适配器，使用 Node.js 20 或更高版本。')}</li>
    <li>${t('In your client, add a stdio server. Replace both example paths with absolute paths to the script and your exported file.','在客户端手动添加 stdio 服务。把两处示例路径分别替换为脚本和导出文件的绝对路径。')}</li></ol>
    <pre>${esc(JSON.stringify({command:'node',args},null,2))}</pre>
    <p>${t('Restart after changes. Use list_skills and read_skill. Only this service is limited to the fixed role. Your client may share content with a model. Review it first.','修改后重启，使用 list_skills 和 read_skill。角色限制只适用于本服务。客户端可能将内容发送给模型，请先核对。')}</p>`);
}
function exportRole(){
  try{
    const doc=catalog(roleName(current()),library,current().chosen);
    const a=document.createElement('a');
    a.download=filename();a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)+'\n'],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    status(t('Download requested · ','已请求下载 · ')+a.download);
  }catch(e){fail(e.message);}
}
async function readFiles(input,opening){
  const files=Array.from(input.files);input.value='';
  if(busy||!files.length)return;
  let file='';
  busy=true;
  $('#app').inert=true;
  $('#app').setAttribute('aria-busy','true');
  status(t('Reading files…','正在读取文件…'));
  try{
    if(opening?files.length!==1:files.length+(demo?0:library.length)>limits.count)throw Error('large');
    const records=[];
    let next=demo?0:serial;
    let size=0;
    for(const f of files){
      file=f.name;
      if(!(opening?/\.json$/i:/\.md$/i).test(file)) throw Error('invalid');
      size+=f.size;
      if(opening?size>limits.json:f.size>limits.file||size>limits.total)throw Error('large');
      const bytes=await f.arrayBuffer();
      let raw;
      try{raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw Error('encoding');}
      if(opening){
        const doc=JSON.parse(raw);
        validate(doc,doc?.role);
        records.push(doc);
      }else{
        do {next=next%999999+1;} while(!demo&&library.some(s=>s.id==='s'+next));
        records.push(parseSkill(raw,file,'s'+next));
      }
    }
    if(!opening)validate({version:1,role:'Import',skills:[...(demo?[]:library),...records]},'Import');
    const apply=()=>{
      if(opening)reset(false,records[0]);
      else {
        if(demo)reset(false);
        library.push(...records);serial=next;clearFilters();mode='workspace';dirty=true;
      }
      render('query');
      status(opening?t('Catalog opened','目录已打开'):t('Imported '+records.length+' · Check skills to enable them.','已导入 '+records.length+' 项，勾选即可启用。'));
    };
    status('');
    if((opening||demo)&&(dirty||!demo))replace(apply);else apply();
  }catch(e){status('');fail(e.message,file);}
  finally{busy=false;$('#app').inert=false;$('#app').removeAttribute('aria-busy');}
}
$('#files').onchange=e=>readFiles(e.target,false);
$('#openFile').onchange=e=>readFiles(e.target,true);
function chooseLanguage(value,save){
  lang=value;
  if(save)try{localStorage.setItem(key,value);}catch{}
  if(demo)library=localized();
  error='';status('');render(lang==='en'?'en':'zh');
}
window.addEventListener('storage',e=>{
  if(e.key===key&&!$('#dialog').open)chooseLanguage(e.newValue==='zh-CN'?'zh-CN':'en',false);
});
function closeMenu(){
  if($('.menu')){$('.menu').hidden=true;$('#more').setAttribute('aria-expanded','false');}
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('.menu')&&!$('.menu').hidden){closeMenu();$('#more').focus();}
});
document.addEventListener('click',e=>{
  if(!e.target.closest('#more'))closeMenu();
});
$('#app').oninput=e=>{
  if(e.target.id==='query'){query=e.target.value;$('#rows').innerHTML=rows();}
};
$('#app').onchange=e=>{
  const el=e.target;
  if(el.id==='filter'){filter=el.value;render('filter');}
  if(el.dataset.id){
    current().chosen[el.checked?'add':'delete'](el.dataset.id);
    dirty=true;render(el.id);
    if(!$('#'+el.id))$('#filter').focus();
  }
};
$('#app').onclick=e=>{
  const b=e.target.closest('button');
  if(!b||busy)return;
  const {role,view}=b.dataset;
  if(role!==undefined){active=Number(role);mode='workspace';render();$('.role[aria-pressed=true]').focus({preventScroll:true});return;}
  if(view)return detail(library.find(x=>x.id===view));
  switch(b.id){
    case 'en':case 'zh':chooseLanguage(b.id==='zh'?'zh-CN':'en',true);break;
    case 'workspace':case 'compare':mode=b.id;render(mode);break;
    case 'guide':guide();break;
    case 'addRole':edit(true);break;
    case 'editRole':edit(false);break;
    case 'sample':replace(()=>{reset(true);render('sample');});break;
    case 'blank':replace(()=>{reset(false);render('import');});break;
    case 'more':$('.menu').hidden=!$('.menu').hidden;b.setAttribute('aria-expanded',String(!$('.menu').hidden));break;
    case 'open':$('#openFile').click();break;
    case 'import':$('#files').click();break;
    case 'restore':clearFilters();render('query');break;
    case 'dismiss':error='';render('import');break;
    case 'bulk':{
      const visible=filtered(),to=current().chosen;
      const action=visible.every(x=>to.has(x.id))?'delete':'add';
      for(const s of visible)to[action](s.id);
      dirty=true;render('bulk');break;
    }
    case 'export':exportRole();break;
    case 'connect':connect();break;
  }
};
window.addEventListener('beforeunload',e=>{if(dirty&&!demo){e.preventDefault();e.returnValue=true;}});
reset(true);
render();
