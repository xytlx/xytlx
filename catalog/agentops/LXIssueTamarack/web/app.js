'use strict'
const $=s=>document.querySelector(s)
const esc=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const icons={
  flag:'M5 21V4m0 1h15l-4 5 4 5H5',
  import:'M3 15v5h18v-5M12 15V3m-5 5 5-5 5 5',
  export:'M3 15v5h18v-5M12 3v12m-5-5 5 5 5-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
  calendar:'M3 5h18v16H3zM3 10h18M7 3v4m10-4v4',
  edit:'M4 6h5m4 0h7M4 17h9m4 0h3M9 3v6h4V3zm4 11v6h4v-6z',
  down:'M6 9l6 6 6-6',next:'M9 6l6 6-6 6',
  alert:'M12 3 2 21h20L12 3zm0 6v5m0 3h.01',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
  close:'M5 5l14 14M5 19 19 5',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  repo0:'M3 4h18v16H3zM3 9h18M9 9v11',
  repo1:'m12 2 10 5-10 5L2 7zm-10 10 10 5 10-5M2 17l10 5 10-5',
  repo2:'M2 4h20v13H2zM12 17v4m-5 0h10',
  repo3:'M5 20V4h14v16zm0-4h14M9 8h6m-6 4h4',
  open:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v2m-1-1h2',
  done:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
  back:'M4 9a9 9 0 1 1 0 7m0-12v6h6',
  history:'M4 9a9 9 0 1 1 0 7m0-12v6h6m2-3v5l3 2',
  pin:'M2 12 12 3l10 9-10 9zM12 8v8',
  shield:'M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM8 12l3 3 5-6'
}
const icon=(name,n=18)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
const storageKey='LXIssueTamarack.lang'
let zh=false
try{zh=localStorage.getItem(storageKey)==='zh-CN'}catch{}
const t=(en,cn)=>zh?cn:en
const lang=()=>t('en','zh-CN')
const dialog=$('dialog')
let w=example(),demo=true,r,tab='gaps',filter='',query='',limit=60,dirty=false,timer
const mark=()=>{dirty=true}
const groups=()=>Tamarack.groups(w)
function announce(msg){
  clearTimeout(timer)
  $('#status').textContent=msg
  timer=setTimeout(()=>$('#status').textContent='',3500)
}
function asDate(value){
  if(!value)return '—'
  return new Date(value).toLocaleDateString(lang(),{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
}
const now=()=>new Date().toISOString().slice(0,10)
function showHeader(){
  document.documentElement.lang=lang()
  document.title='LXIssueTamarack · '+t('Release board','跨仓库里程碑看板')
  $('header').innerHTML=`<div class="wrap bar">
    <a class="skip" href="#main">${t('Skip to board','跳至看板')}</a>
    <div class="brand"><span aria-hidden="true">${brand}</span>LXIssueTamarack</div>
    <div class="tools">
      <button id="sample" class="plain">${demo?t('Reset sample','重置示例'):t('Load sample','载入示例')}</button>
      <button id="help" class="plain">${icon('help')}${t('Help','帮助')}</button>
      <div class="language"><button id="en" lang="en" aria-pressed="${!zh}">English</button><button id="zh" lang="zh-CN" aria-pressed="${zh}">简体中文</button></div>
      <button id="import" class="primary">${icon('import')}${t('Import data','导入数据')}</button>
      <button id="export">${icon('export')}${t('Export','导出')}${icon('down',14)}</button>
    </div></div>`
}
function dial(){
  const ticks=Array.from({length:60},(_,i)=>`<path d="M90 4v${i%5?3:6}" transform="rotate(${i*6} 90 90)"/>`).join('')
  return `<div class="dial"><svg viewBox="0 0 180 180" aria-hidden="true"><g stroke="#6c8190" stroke-width="1.4">${ticks}</g>
    <circle cx="90" cy="90" r="72" fill="none" stroke="var(--track)" stroke-width="10"/>
    <circle cx="90" cy="90" r="72" fill="none" stroke="var(--mint)" stroke-width="10" pathLength="100" stroke-dasharray="${r.total?100*r.closed/r.total:0} 100" transform="rotate(-90 90 90)"/></svg>
    <div><strong>${r.percent==null?'—':r.percent+'%'}</strong><span>${t('Closed','已关闭')}</span></div></div>`
}
function lanes(){
  return `<div class="lanes">
    <div class="lane labels"><span>${t('Repository','仓库')}</span><span>${t('Issue progress','议题进度')}${icon('flag',17)}</span><span>${t('Closed','已关闭')}</span><span>${t('Left','剩余')}</span><span></span></div>
    <div class="rail">${r.repos.map((l,index)=>`<button class="lane" data-lane="${index}" aria-pressed="${filter===l.repo}" aria-label="${esc(l.repo+' · '+l.open+' '+t('remaining','项未结'))}">
      <span><i class="repo c${index%4}">${icon('repo'+index%4,17)}</i>${esc(l.repo)}</span>
      <span class="track"><i style="width:${l.total?l.closed*100/l.total:0}%"></i></span>
      <span>${l.closed} <small>/ ${l.total}</small></span><b>${l.open}</b>${icon('next',16)}</button>`).join('')||
    `<p>${t('Select a milestone or add issues from Outside scope.','请选择里程碑，或从“范围外”添加议题。')}</p>`}</div></div>`
}
function paint(){
  r=Tamarack.report(w)
  showHeader()
  const repos=[...new Set([...w.issues,...w.milestones].map(i=>i.repo))]
  const tabs={gaps:t('Remaining','未结议题'),done:t('Closed','已关闭'),out:t('Outside scope','范围外'),prs:t('Pull requests','拉取请求'),events:t('Changes','状态变化')}
  if(!r.events.length){delete tabs.events;if(tab==='events')tab='gaps'}
  $('main').innerHTML=`<div class="wrap">
    <section class="heading" aria-labelledby="title">
      <div><div class="title"><span class="flag">${icon('flag',30)}</span>
      <h1 id="title">${esc(w.target.name||t('New release','新发布目标'))}</h1>
      <span class="tag">${demo?t('Sample data','示例数据'):t('Local data','本地数据')}</span></div>
      <div class="meta">${icon('calendar',16)} ${t('Target','目标日期')} ${asDate(w.target.due)}
      ${w.target.due&&w.target.due<now()&&r.open?`<span class="warn">${t('Past due','已逾期')}</span>`:''}
      <em></em>${r.repos.length} ${t(r.repos.length===1?'repository':'repositories','个仓库')}<em></em>${w.target.selected.length} ${t(w.target.selected.length===1?'milestone':'milestones','个里程碑')}</div></div>
      <div class="actions">${r.conflict?`<button class="plain warn" id="dates">${icon('alert')}${t('Dates differ','日期不一致')}</button>`:''}
      <button id="scope">${icon('edit')}${t('Edit scope','调整范围')}</button></div>
    </section>
    ${!r.hasIssues?`<p class="warn notice">${icon('alert')}${t('No issue records yet. Append issue exports to calculate progress.','缺少议题明细。请追加议题导出文件以计算进度。')}</p>`:''}
    <section class="map" aria-label="${t('Release progress','发布进度')}">
      <div class="overview">${dial()}<div><div class="remaining"><strong id="count">${r.hasIssues?r.open:'—'}</strong> ${t('remaining','项未结')}</div>
      <div class="subtitle">${r.closed} / ${r.total} ${t('issues closed','项议题已关闭')}</div></div></div>
      ${lanes()}
    </section>
    <section class="register" aria-label="${t('Issue list','议题列表')}">
      <div class="toolbar"><div class="tabs">${Object.entries(tabs).map(([k,name])=>`<button id="tab-${k}" class="plain" data-tab="${k}" aria-pressed="${tab===k}">${name}<span>${r[k].length}</span></button>`).join('')}</div>
      <div class="filters"><label class="search">${icon('search',16)}<input type="search" id="query" value="${esc(query)}" placeholder="${t('Find issues','搜索议题')}" aria-label="${t('Find issues','搜索议题')}"></label>
      <select id="filter" aria-label="${t('Filter repositories','按仓库筛选')}"><option value="">${t('All repositories','全部仓库')}</option>${repos.map(k=>`<option ${k===filter?'selected':''}>${esc(k)}</option>`).join('')}</select></div></div>
      <div id="rows"></div>
    </section>
    <footer>${icon('shield',16)} ${t('Offline · Export JSON to keep your work.','离线运行 · 导出 JSON 可保留当前工作。')}
      <span>${t('Repeated issue records','重复议题记录')} · ${r.duplicates}</span></footer>
    </div>`
  $('#query').oninput=e=>{query=e.target.value;limit=60;rows()}
  $('#filter').onchange=e=>{filter=e.target.value;limit=60;paint();$('#filter').focus({preventScroll:true})}
  rows()
}
let shown=[]
function rows(){
  const history=tab==='events'
  const lookup=history?new Map([...r.gaps,...r.done].map(x=>[x.key,x])):null
  const list=history?r.events.map(e=>({...lookup.get(e.key),time:e.time,state:e.to,reopened:e.to==='open'})):r[tab]
  const match=query.trim().toLowerCase()
  const matches=i=>(!filter||i.repo===filter)&&[i.title,i.key,i.milestone].some(s=>s.toLowerCase().includes(match))
  shown=list.filter(matches)
  const byKey=new Map([...r.gaps,...r.done].map(x=>[x.key,x]))
  for(const b of document.querySelectorAll('[data-tab]')){
    const group=b.dataset.tab
    b.querySelector('span').textContent=r[group].filter(i=>matches(group==='events'?byKey.get(i.key):i)).length
  }
  const fields=[t('Issue','议题'),t('Repository','仓库'),t('Milestone','里程碑'),history?t('Observed (UTC)','观测时间（UTC）'):t('Due date','截止日期'),t('Scope','范围')]
  $('#rows').innerHTML=!shown.length?`<div id="empty"><p>${filter||query?t('No matching items.','无匹配事项。'):t('No items in this view.','此视图暂无事项。')}</p>
    ${filter||query?`<button id="clear">${t('Clear filters','清除筛选')}</button>`:`<button id="adjust">${t('Edit scope','调整范围')}</button>`}</div>`:
    (history?`<div id="trend"><strong>${t('Observed changes · current scope','已观测变化 · 当前范围')}</strong>
      ${Tamarack.trend(shown.map(i=>({time:i.time,to:i.state}))).map(day=>`<div>${day.day}　${t('Closed','关闭')} ${day.closed}　${t('Reopened','重开')} ${day.reopened}　${t('Net open','未结净变化')} ${day.net>0?'+':''}${day.net}</div>`).join('')}</div>`:'')+
    `<table><thead><tr>${fields.map(f=>`<th scope="col">${f}</th>`).join('')}</tr></thead><tbody>${shown.slice(0,limit).map((i,index)=>{
      const state=i.reopened?t('Reopened','重开'):i.state==='open'?t('Open','未结'):t('Closed','已关闭')
      const act=i.included?t('Exclude','移出'):t('Include','加入')
      const glyph=i.reopened?'back':i.state==='open'?'open':'done'
      return `<tr>
        <td><button class="plain item" data-item="${index}"><span class="${glyph}" title="${state}">${icon(glyph,18)}<span class="sr">${state}</span></span>
        <span class="issue">${esc(i.title)} <small>#${i.number}</small>${i.reopened?`<span class="tag warn">${state}</span>`:''}</span></button></td>
        <td>${esc(i.repo)}</td><td><span class="milestone">${icon('pin',14)}${esc(i.milestone||t('Unassigned','未分配'))}</span></td>
        <td class="${!history&&i.deadline&&i.deadline<now()&&i.state==='open'?'warn':''}">${history?i.time.slice(0,16).replace('T',' '):asDate(i.deadline)}</td>
        <td>${history||tab==='prs'?'—':`<button class="plain toggle" data-toggle="${index}" aria-label="${act+' '+esc(i.key)}" title="${act}">${icon(i.included?'minus':'plus')}</button>`}</td></tr>`
    }).join('')}</tbody></table>
    ${shown.length>limit?`<button id="more">${t('Show more','显示更多')} · ${limit}/${shown.length}</button>`:''}`
}
let renderDialog
function switchLanguage(next){
  zh=next
  try{localStorage.setItem(storageKey,lang())}catch{}
  announce('');paint()
}
function translateDialog(){
  const fields=[...dialog.querySelectorAll('input,textarea,select')]
  const values=fields.map(el=>el.type==='file'?el.files:el.type==='checkbox'?el.checked:el.value)
  const y=dialog.scrollTop,innerY=$('.choices')?.scrollTop
  switchLanguage(!zh)
  renderDialog()
  dialog.querySelectorAll('input,textarea,select').forEach((el,index)=>{
    if(el.type==='file')el.files=values[index]
    else if(el.type==='checkbox')el.checked=values[index]
    else el.value=values[index]
  })
  $('#mode')?.onchange()
  $('#targetName')?.oninput()
  if($('.choices'))$('.choices').scrollTop=innerY
  $('#switchDialog').focus({preventScroll:true})
  dialog.scrollTop=y
}
function modal(title,content,actions=''){
  dialog.innerHTML=`<div class="modal-head"><h2 id="modalTitle">${title}</h2><button id="switchDialog" lang="${t('zh-CN','en')}" class="plain">${t('简体中文','English')}</button><button id="close" class="plain" aria-label="${t('Close','关闭')}">${icon('close')}</button></div>
    <div class="body">${content}<div role="alert" id="error"></div></div>
    ${actions?`<div class="modal-foot"><button id="cancel">${t('Cancel','取消')}</button>${actions}</div>`:''}`
  if(!dialog.open)dialog.showModal()
}
function fail(err){
  const msg={
    repo:t('Use owner/repository in the data or enter a default repository.','请填写默认仓库，或在数据中指定 owner/repository。'),
    empty:t('Choose a file or paste issue records first.','请先选择文件或粘贴议题。'),
    date:t('Use a valid YYYY-MM-DD date or ISO timestamp.','请使用有效的 YYYY-MM-DD 日期或 ISO 时间戳。'),
    state:t('Use open or closed for the issue state.','议题状态应为 open 或 closed。'),
    csv:t('Check the CSV quotes, headers and column count.','请检查 CSV 引号、表头和列数。'),
    json:t('Check your JSON for missing quotes or brackets.','请检查 JSON 是否缺少引号或括号。'),
    mapping:t('Check the selected milestones and issue keys in the mapping.','请检查映射中的里程碑和议题主键。'),
    limit:t('Use up to 4 MiB and 10,000 records. Reduce the number of files or rows.','最多 4 MiB、10,000 条记录。请减少文件或记录数量。')
  }[err.message]
  $('#error').textContent=msg||t('Check the input format, title, state and positive issue number.','请检查输入格式、标题、状态和正整数议题编号。')
  $('#error').scrollIntoView({block:'nearest'})
}
function scope(){
  renderDialog=scope
  const gs=groups()
  const a=w.target
  const ids=new Set(a.selected)
  modal(t('Edit release scope','调整发布范围'),`
    <div class="pair"><label>${t('Release name','目标名称')}<input id="targetName" maxlength="120" value="${esc(a.name)}"></label>
    <label>${t('Target date','目标日期')}<input type="date" id="due" value="${a.due}"></label></div>
    <h3>${t('Linked milestones','关联里程碑')}</h3>
    <p>${t('Select the milestones that belong to this release. Dates come from your files.','选择本次发布包含的里程碑。日期来自导入文件。')}</p>
    <div class="choices">${gs.map((g,index)=>`<label class="choice"><input type="checkbox" value="${index}" ${ids.has(g.id)?'checked':''}>
      <span><strong>${esc(g.title)}</strong><small>${esc(g.repo)}</small></span>
      <span>${g.dates.map(asDate).join(' / ')||'—'}</span></label>`).join('')||t('No milestones. Add individual issues from Outside scope.','没有里程碑。请从“范围外”逐项加入议题。')}</div>
    <p id="forecast"></p>
    ${a.include.length+a.exclude.length?`<label class="reset"><input id="overrides" type="checkbox">${t('Clear individual overrides','清除单项调整')} (+${a.include.length} / −${a.exclude.length})</label>`:''}
    `,`<button class="primary" id="apply">${t('Apply changes','应用修改')}</button>`)
  function draft(){
    const selected=[...dialog.querySelectorAll('.choice input:checked')].map(c=>gs[c.value].id)
    const target={...a,selected,name:$('#targetName').value.trim(),due:$('#due').value}
    if($('#overrides')?.checked){target.include=[];target.exclude=[]}
    return {...w,target}
  }
  function forecast(){
    const f=Tamarack.report(draft())
    $('#forecast').innerHTML=`<b>${f.open} ${t('remaining out of','项未结，共')} ${f.total} ${t('issues','项议题')}</b>${f.conflict?`<span class="warn">${icon('alert',16)} ${t('Dates differ','日期不一致')}</span>`:''}`
  }
  dialog.querySelectorAll('input').forEach(input=>input.oninput=forecast)
  forecast()
  $('#apply').onclick=()=>{
    try{
      if(!$('#due').reportValidity())return
      w=Tamarack.parse(draft());mark();dialog.close();resetView()
      announce(t('Scope updated.','已更新发布范围。'))
    }catch(err){fail(err)}
  }
}
function inspect(i){
  renderDialog=()=>inspect(i)
  const data=[
    [t('Repository','仓库'),i.key],[t('State','状态'),i.reopened?t('Reopened','重开'):i.state==='open'?t('Open','未结'):t('Closed','已关闭')],
    [t('Milestone','里程碑'),i.milestone||t('Unassigned','未分配')],[t('Due date','截止日期'),asDate(i.deadline)],
    [t('In scope','在范围内'),i.type==='pr'?t('PR · counted separately','PR · 单独统计'):i.included?t('Yes','是'):t('No','否')]
  ]
  const history=w.issues.filter(x=>x.repo===i.repo&&x.number===i.number).sort((a,b)=>b.updated.localeCompare(a.updated))
  modal(t('Issue details','事项详情'),`<h3>${esc(i.title)}</h3><dl>${data.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <h3>${t('Source snapshots','来源快照')} · ${history.length}</h3>
    ${history.map(x=>`<p>${x.updated||t('Undated','无日期')} · ${x.state==='open'?t('Open','未结'):t('Closed','已关闭')}</p>`).join('')}`)
}
function resetView(){filter='';query='';limit=60;tab='gaps';paint()}
function replace(next,isSample){
  w=next;demo=isSample;dirty=!isSample;dialog.close();resetView()
  announce(demo?t('Sample loaded.','示例已载入。'):t('Import complete. Review the release scope.','导入完成，请核对发布范围。'))
}
function sample(){
  renderDialog=sample
  if(demo&&!dirty)return replace(example(),true)
  modal(t('Replace this workspace?','替换当前工作区？'),`<p>${t('Loading the sample removes current data from this tab. Export JSON first to keep it.','载入示例会移除当前标签页的数据。请先导出 JSON 保存工作。')}</p>`,
    `<button id="confirm" class="primary">${t('Load sample','载入示例')}</button>`)
  $('#confirm').onclick=()=>replace(example(),true)
}
function importing(){
  renderDialog=importing
  modal(t('Import data','导入数据'),`
    <p>${t('Choose GitHub issue or milestone JSON, a saved workspace, or UTF-8 CSV. Files stay in this tab.','选择 GitHub 议题或里程碑 JSON、已保存的工作区或 UTF-8 CSV。文件仅在当前标签页中处理。')}</p>
    <label>${t('Local files','本地文件')}<input id="files" type="file" accept=".json,.csv" multiple></label>
    <label>${t('Or paste JSON or CSV','或粘贴 JSON 或 CSV')}<textarea id="paste" rows="4" placeholder="repo,number,title,state,milestone&#10;atlas/ui,7,Layout,open,v2" spellcheck="false"></textarea></label>
    <label>${t('Default repository for rows without one','未指定仓库时使用')}<input id="repo" placeholder="owner/repository" maxlength="201"></label>
    <p>${t('Up to 4 MiB. Import saved workspaces alone. With fresh data, all milestones start selected. If none exist, all issues start included.','上限 4 MiB。工作区请单独导入。新数据默认全选里程碑，若无里程碑则纳入全部议题。')}</p>
    ${demo&&!dirty?'':`<label>${t('Current work','当前工作')}<select id="mode">${demo?'':`<option value="add">${t('Append and keep current mapping','追加并保留现有映射')}</option>`}<option value="replace">${t('Replace current workspace','替换当前工作区')}</option></select></label>
      <label id="protection" class="reset"><input id="replace" type="checkbox">${t('I understand this replaces current work.','我确认替换当前工作。')}</label>`}`,
    `<button class="primary" id="load">${t('Import','导入')}</button>`)
  const mode=$('#mode')
  if(mode){mode.onchange=()=>$('#protection').hidden=mode.value==='add';mode.onchange()}
  const btn=$('#load')
  btn.onclick=async()=>{
    $('#error').textContent=''
    if(mode?.value==='replace'&&!$('#replace').checked){
      $('#error').textContent=t('Confirm replacement or cancel and export JSON first.','请确认替换，或取消并先导出 JSON。');return
    }
    const sw=$('#switchDialog')
    sw.disabled=true
    btn.disabled=true;btn.textContent=t('Reading…','读取中…')
    try{
      const files=[...$('#files').files],paste=$('#paste').value,fallback=$('#repo').value.trim(),add=mode?.value==='add'
      if(files.length>100||files.reduce((n,f)=>n+f.size,new TextEncoder().encode(paste).length)>Tamarack.limit)throw Error('limit')
      const inputs=await Promise.all(files.map(async f=>new TextDecoder('utf8',{fatal:true}).decode(await f.arrayBuffer())))
      if(!btn.isConnected||!dialog.open)return
      if(paste.trim())inputs.push(paste)
      if(!inputs.length)throw Error('empty')
      if((add||inputs.length>1)&&inputs.some(x=>/^\s*\{/.test(x)&&/"target"\s*:/.test(x)))throw Error('mapping')
      const parts=inputs.map(text=>Tamarack.parse(text,fallback))
      if(add)parts.unshift(w)
      replace(Tamarack.merge(parts,add),false)
    }catch(err){fail(err)}
    finally{sw.disabled=false;btn.disabled=false;btn.textContent=t('Import','导入')}
  }
}
function exportsPanel(){
  renderDialog=exportsPanel
  modal(t('Export release','导出发布目标'),`
    <p>${t('Exports cover the whole release, regardless of filters. Review the data before sharing.','导出包含完整发布范围，不受筛选影响。请在分享前检查内容。')}</p>
    <button id="json">${icon('export')} ${t('Save workspace · JSON','保存工作区 · JSON')}</button>
    <p>${t('Includes all normalized records, PRs, dates, history and scope rules. Reopen with Import data.','包含全部规范化记录、PR、日期、历史与范围规则。通过“导入数据”恢复。')}</p>
    <button id="md">${icon('export')} ${t('Remaining work · Markdown','未结清单 · Markdown')}</button>
    <p>${t('Share repository counts and the outstanding issue checklist in English.','以简体中文导出各仓库统计和未结事项清单。')}</p>`)
  function save(text,ext){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([text],{type:ext==='json'?'application/json':'text/markdown'}))
    a.download='LXIssueTamarack.'+ext;a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    if(ext==='json')dirty=false
  }
  $('#json').onclick=()=>save(JSON.stringify(w),'json')
  $('#md').onclick=()=>save(Tamarack.markdown(r,lang()),'md')
}
function help(){
  renderDialog=help
  modal(t('Using the board','看板使用方法'),`
    <h3>${t('1. Import your exports','1. 导入文件')}</h3>
    <p>${t('Use JSON arrays with repository URLs, or supply a default owner/repository per batch. For CSV, start with these columns.','可用带仓库网址的 JSON 数组。缺少仓库时请分批填写 owner/repository。CSV 可从以下列开始。')}</p>
    <code>repo,number,title,state,milestone,milestone_due,updated_at,type</code>
    <p>${t('States are open and closed. Use YYYY-MM-DD or an ISO timestamp with timezone. PRs stay separate.','状态用 open 或 closed。日期用 YYYY-MM-DD 或含时区的 ISO 时间戳。PR 单独统计。')}</p>
    <h3>${t('2. Define the release','2. 设置发布范围')}</h3>
    <p>${t('Edit scope links local milestones by repository and title. Use + or − for individual issues. Select a repository lane to filter. Issue dates take priority over milestone and target dates.','调整范围时按仓库和标题关联本地里程碑。用 + 或 − 调整单项议题。选择仓库泳道即可筛选。截止日按议题、里程碑、发布目标的顺序取值。')}</p>
    <h3>${t('3. Read changes and save','3. 查看变化并保存')}</h3>
    <p>${t('For each repository and number the latest timestamp wins, then the last row. Changes show observed state transitions only for current scope. Export JSON before closing. Only language is remembered.','同仓库同编号取最新时间，时间相同取最后一行。仅当前范围有历史状态变化时显示变化记录。关闭前请导出 JSON。程序只记忆语言。')}</p>`)
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const id=b.id,d=b.dataset
  if(id==='zh'||id==='en'){
    switchLanguage(id==='zh');$('#'+id).focus({preventScroll:true})
  }else if(id==='switchDialog')translateDialog()
  else if(id==='scope'||id==='dates'||id==='adjust')scope()
  else if(id==='cancel'||id==='close')dialog.close()
  else if(id==='sample')sample()
  else if(id==='import')importing()
  else if(id==='export')exportsPanel()
  else if(id==='help')help()
  else if(id==='clear'){filter='';query='';paint();$('#query').focus()}
  else if(id==='more'){limit+=60;rows();document.querySelectorAll('.item')[limit-60]?.focus()}
  else if(d.tab){tab=d.tab;limit=60;paint();$('#'+id).focus({preventScroll:true})}
  else if(d.lane!=null){
    const repo=r.repos[d.lane].repo
    filter=filter===repo?'':repo;tab='gaps';query='';limit=60;paint()
    document.querySelector('[data-lane="'+d.lane+'"]').focus({preventScroll:true})
  }else if(d.item!=null)inspect(shown[d.item])
  else if(d.toggle!=null){
    const i=shown[d.toggle],a=w.target
    const target={...a,include:a.include.filter(k=>k!==i.key),exclude:a.exclude.filter(k=>k!==i.key)}
    target[i.included?'exclude':'include'].push(i.key)
    try{w=Tamarack.parse({...w,target})}catch{announce(t('Workspace is too large.','工作区过大。'));return}
    mark();paint()
    const controls=document.querySelectorAll('.toggle')
    ;(controls[Math.min(controls.length-1,Number(d.toggle))]||$('#tab-'+tab)).focus({preventScroll:true})
    announce(i.key+' · '+(i.included?t('Excluded. Restore from Outside scope.','已移出，可从“范围外”重新加入。'):t('Included.','已加入。')))
  }
})
window.addEventListener('beforeunload',e=>{if(dirty&&!demo){e.preventDefault();e.returnValue=true}})
paint()
