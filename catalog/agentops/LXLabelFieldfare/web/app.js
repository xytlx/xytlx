'use strict'
const $=id=>document.getElementById(id)
const key='LXLabelFieldfare.language'
let lang='en'
try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'} catch {}
const t=(en,zh)=>lang==='zh-CN'?zh:en
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icons={
  board:'M3 4h18v16H3z M9 4v16M15 4v16',
  rules:'M3 6h8m4 0h6M3 18h4m4 0h10M3 12h12m4 0h2 M11 4h4v4h-4zM7 16h4v4H7zM15 10h4v4h-4z',
  compare:'M3 7h17l-4-4M21 17H4l4 4',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2.2L12 13v1M12 17h.01',
  upload:'M4 14v6h16v-6M12 15V3M7 8l5-5 5 5',
  down:'M4 14v6h16v-6M12 3v12m-5-5 5 5 5-5',
  play:'M6 3l14 9-14 9z',arrow:'M4 12h16m-6-6 6 6-6 6',
  loop:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  danger:'M12 3 1 21h22L12 3zM12 9v5m0 3h.01',
  fork:'M4 5h2c7 0 5 14 12 14h3m-4-4 4 4-4 4M4 19h2c7 0 5-14 12-14h3m-4-4 4 4-4 4',
  open:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  closed:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
  plus:'M5 12h14M12 5v14',x:'M6 6l12 12M6 18 18 6',
  check:'M4 12l5 5L20 6',tag:'M3 3h9l10 10-9 9L3 12zM9 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  activity:'M2 12h5l3-9 4 18 3-9h5',
  sliders:'M4 8h16M4 16h16M8 5v6M16 13v6',
  data:'M4 6a8 3 0 1 1 16 0 8 3 0 1 1-16 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0',
  edit:'M4 16l12-12 4 4L8 20l-5 1zM13 7l4 4',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${k==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`
const btn=(id,label,i='',cl='',extra='')=>`<button type="button" id="${id}" class="${cl}" ${extra}>${i?icon(i):''}${label}</button>`
const pressed=v=>'aria-pressed="'+!!v+'"'
const labels=()=>({
  add:t('Add label','添加标签'),remove:t('Remove label','移除标签'),move:t('Move to','移至'),close:t('Close issue','关闭议题'),reopen:t('Reopen issue','重开议题'),
  apply:t('Applied','已应用'),conflict:t('Priority tie','同分冲突'),override:t('Overridden','优先级覆盖'),overwrite:t('Rewritten','连续改写'),
  duplicate:t('Duplicate','重复动作'),repeat:t('Repeat','重复触发'),unmatched:t('Unmatched','未匹配'),cycle:t('Loop','循环'),limit:t('Limit reached','达到上限'),settled:t('No further matches','无后续匹配'),
  open:t('Open','开启'),closed:t('Closed','已关闭'),has:t('Has','含'),lacks:t('Lacks','不含'),status:t('Column','所在列'),state:t('State','议题状态')
})
const action=e=>labels()[e.type]+(e.value!==undefined?' <strong>'+esc(e.value)+'</strong>':'')
const guard=g=>Object.entries(g||{}).map(([k,v])=>labels()[k]+' '+(k==='state'?labels()[v]:esc(v))).join(' · ')||t('Any issue','任意议题')
const risk=c=>c.findings.some(x=>['override','conflict','overwrite'].includes(x))
const arrow=()=>icon('arrow')
const clone=structuredClone
let data=clone(sample),baseline=clone(data.rules),source='sample',report,tab='board',filter='all',side='after',selected=0,editing=0,draft,dirty=false,notice
let changed=false
const form=()=>draft||data.rules[editing]
const baselineOf=()=>({...data,baseline})
function compute(){report=Board.replay(baselineOf(),lang)}
function toast(msg){
  $('message').textContent=msg
  clearTimeout(notice)
  notice=setTimeout(()=>{$('message').textContent=''},3000)
}
function render(){
  const focus=document.activeElement?.id
  const scroll=[...document.querySelectorAll('.scroll')].map(n=>[n.scrollLeft,n.scrollTop])
  document.documentElement.lang=lang
  document.title='LXLabelFieldfare · '+t('Issue rule simulator','议题规则预演')
  $('en').setAttribute('aria-pressed',lang==='en')
  $('zh').setAttribute('aria-pressed',lang==='zh-CN')
  $('offline').innerHTML='<i></i>'+t('Offline','离线')
  $('help').innerHTML=icon('help')
  $('help').setAttribute('aria-label',t('Help','帮助'))
  $('help').title=t('Help','帮助')
  const tabs={board:t('Board','看板'),rules:t('Rules','规则'),compare:t('Compare','对比')}
  $('tabs').innerHTML=Object.entries(tabs).map(([id,name])=>btn(id,name+(id==='rules'?` <small>${data.rules.length}</small>`:''),id,'',pressed(tab===id))).join('')
  const title={board:t('Board replay','看板预演'),rules:t('Automation rules','自动化规则'),compare:t('Rule comparison','规则对比')}[tab]
  $('tools').innerHTML=`<div class="heading"><h1>${title}</h1>${btn('sample',source==='sample'?t('Sample issues','示例议题'):t('Load sample','载入示例'),'data','sample',`title="${t('Reload the example project','重新载入示例项目')}"`)}
  ${source==='own'?`<span class="local">${t('Imported','已导入')}</span>`:''}</div>
  <div class="actions">${btn('import',t('Import','导入'),'upload')}${btn('export',t('Export','导出'),'down')}${btn('run',t('Run replay','运行预演'),'play','primary')}</div>`
  const m=report.summary
  const options=[['all',t('All issues','全部议题'),'list',m.issues],['moved',t('Moved','已移动'),'arrow',m.moved],['conflicts',t('Conflicts','冲突'),'fork',m.conflicts],['cycles',t('Loops','循环'),'loop',m.cycles],['unmatched',t('Unmatched','未匹配'),'help',m.unmatched]]
  $('metrics').innerHTML=tab==='board'?`<div class="filters">${options.map(([k,name,i,n])=>`<button data-filter="${k}" id="filter-${k}" ${pressed(filter===k)}>${icon(i)}${name}<b>${n}</b></button>`).join('')}</div>
  <div class="switch">${btn('before',t('Before','预演前'),'','',pressed(side==='before'))}${btn('after',t('After','预演后'),'','',pressed(side==='after'))}</div>`:
  tab==='rules'?`<span>${t('Higher priority wins. Ties follow list order.','优先级高者先执行，同分按列表顺序。')}</span>${btn('newRule',t('New rule','新建规则'),'plus')}`:
  `<span>${t('Same history, two sets of rules. Trace changes count even when the final column is unchanged.','在相同历史上对比两组规则，最终列不变时也会标明过程差异。')}</span><div class="actions">${btn('restore',t('Restore baseline','恢复基线'),'loop')}${btn('pin',t('Set baseline','设为基线'),'check')}</div>`
  $('view').innerHTML=tab==='board'?board():tab==='rules'?rulesView():compare()
  document.querySelectorAll('.scroll').forEach((n,i)=>{if(scroll[i])n.scrollTo(...scroll[i])})
  if(focus && $(focus)) $(focus).focus({preventScroll:true})
}
const palette=['#91baff','#7fe1ce','#e6b8ff','#ffc681','#ffa8a8']
function tags(list){
  return list.map((s,i)=>`<span class="tag" style="--color:${palette[[...s].reduce((a,b)=>a+b.codePointAt(0),0)%palette.length]}">${esc(s)}</span>`).join('')
}
function ticket(c,i){
  const s=c[side], danger=risk(c),loop=c.findings.includes('cycle'),cap=c.findings.includes('limit')
  const flag=loop?labels().cycle:cap?labels().limit:danger?t('Conflict','冲突'):''
  const from=c.before.status, to=c.after.status
  return `<button class="ticket" id="ticket-${i}" data-card="${i}" data-status="${esc(s.status)}" ${pressed(i===selected)}>
   <span class="meta"><span class="id ${s.state}" title="${labels()[s.state]}">${icon(s.state)}<span class="sr">${labels()[s.state]}</span>#${esc(s.id)}</span>
   ${flag?`<span class="warn">${icon(loop?'loop':'fork')}${flag}</span>`:c.moved?`<span class="move">${side==='before'?arrow()+esc(to):esc(from)+arrow()}</span>`:''}</span>
   <span class="subject">${esc(s.title)}</span>
   <span class="tags">${tags(s.labels.slice(0,3))}${s.labels.length>3?' +'+(s.labels.length-3):''}</span></button>`
}
function board(){
  const cols=[...new Set([...data.issues.map(c=>c.status),...report.cards.map(c=>c.after.status)])]
  const visible=report.cards.map((c,i)=>({c,i})).filter(({c})=>filter==='all'||(filter==='moved'?c.moved:filter==='conflicts'?risk(c):c.findings.includes(filter==='cycles'?'cycle':'unmatched')))
  if(visible.length&&!visible.some(v=>v.i===selected))selected=visible[0].i
  const empty=t('No issues here','此列暂无议题')
  const lanes=cols.map((name,index)=>{
    const inLane=visible.filter(({c})=>c[side].status===name)
    return `<section class="lane"><h2><i style="--dot:${['#99adcb','#64c1fc','#64ddbd','#e2b1fa'][index%4]}"></i>${esc(name)} <small>${inLane.length}</small></h2>
    ${inLane.map(({c,i})=>ticket(c,i)).join('')||`<p class="empty">${empty}</p>`}</section>`
  }).join('')
  return `<div class="workspace"><div class="canvas">
    ${visible.length?`<div class="lanes scroll" role="region" aria-label="${t('Board columns','看板列')}" tabindex="0">${lanes}</div>`:`<div class="empty">${t('No matching issues.','没有符合筛选条件的议题。')}${btn('allAgain',t('Show all','显示全部'))}</div>`}
    <div class="foot">${icon('activity')}${report.summary.events} ${t('events','个事件')} <span>·</span> ${t('Round limit','轮次上限')} ${report.limit} <span>·</span> ${t('Read-only simulation','只读预演')}</div>
   </div><aside id="inspect">${visible.length?inspect(report.cards[selected]):`<h2>${t('Select an issue to inspect its trace.','选择议题查看过程。')}</h2>`}</aside></div>`
}
function traceStep(step){
  const l=labels(), rows=step.decisions
  const bad=rows.some(d=>d.winner)
  const derived=step.round>1?`<p class="muted">${step.events.map(action).join(' · ')}</p>`:''
  if(!rows.length) return derived+`<div class="terminal ${['settled','unmatched'].includes(step.reason)?'':'warn'}">${icon(step.cycleTo?'loop':'check')}${l[step.reason]}${step.cycleTo?t(' back to round ','，回到第 ')+step.cycleTo+t('',' 轮'):''}</div>`
  return derived+`<div class="round"><div class="roundHead">${t('Round','第')} ${step.round}${t('',' 轮')} <span></span>${bad?icon('fork'):''}</div>
    <div class="paths ${bad?'collide':''}">${rows.map(d=>`<button class="decision ${d.result==='apply'?'ok':'alert'}" data-edit="${data.rules.findIndex(r=>r.id===d.rule)}">
    <span class="ruleId">${esc(d.rule)}<small>P${d.priority}</small></span>
    <span class="wire"></span>
    <span class="target">${action(d.action)}<small>${icon(d.result==='apply'?'check':'danger')}${d.result==='repeat'?t('Already set','已是目标值'):l[d.result]}${d.winner?' · '+esc(d.winner)+' '+t('wins','优先'):''}${d.overwrites?' · '+l.overwrite+' '+esc(d.overwrites):''}${d.retriggered?' · '+l.repeat:''}</small></span>
    </button>`).join('')}</div></div>`
}
function inspect(c){
  const s=c[side],l=labels()
  const important=['cycle','limit','conflict','override','overwrite'].find(k=>c.findings.includes(k))||c.findings[0]
  return `<div class="asideBar"><h2>${icon('activity')}${t('Event trace','事件追踪')}</h2><span class="id">#${esc(c.id)}</span></div>
  <div class="trace">
   <h3>${esc(s.title)}</h3>
   <div class="trip"><span>${esc(c.before.status)}</span>${arrow()}<strong>${esc(c.after.status)}</strong><span class="state">${icon(s.state)}${l[s.state]}</span></div>
   ${s.labels.length>3?`<div class="tags">${tags(s.labels)}</div>`:''}
   ${c.history.map(h=>`<div class="history"><div class="event">${icon('tag')}<span>${action(h.event)}</span><small>${t('Event','事件')} ${h.index}</small></div>
   ${h.steps.map(traceStep).join('')}</div>`).join('')||`<p>${t('No events for this issue.','此议题没有事件。')}</p>`}
   ${important?`<div class="advice"><b>${icon('danger')}${l[important]}</b><p>${esc(Board.advice(important,lang))}</p></div>`:''}
   ${btn('review',t('Review rules','检查规则'),'rules','wide')}
   <details><summary>${t('All findings & state changes','全部提示和状态变化')}</summary>
    ${c.findings.map(k=>`<p><b>${l[k]}</b> · ${Board.advice(k,lang)}</p>`).join('')}
    ${c.history.map(h=>`<p>${t('Event','事件')} ${h.index} · ${stateText(h.before)} → ${stateText(h.after)}</p>`).join('')}
   </details>
  </div>`
}
const stateText=s=>[esc(s.status),labels()[s.state],...s.labels.map(esc)].join(' · ')

function rulesView(){
  const l=labels()
  const findings=new Set()
  for(const c of report.cards) for(const h of c.history) for(const s of h.steps)
    for(const d of s.decisions) if(d.winner) {findings.add(d.rule); findings.add(d.winner)}
  const rules=data.rules.map((r,i)=>`<button id="rule-${i}" data-rule="${i}" class="rule ${r.enabled===false?'off':''}" ${pressed(i===editing)}>
     <span class="ruleId">${esc(r.id)}<small>${r.enabled===false?t('Off','已停用'):'P'+r.priority}</small></span>
     <span>${action(r.on)}</span><span class="joins">${arrow()}</span>
     <span>${guard(r.if)}</span><span class="joins ${findings.has(r.id)?'warn':''}">${icon(findings.has(r.id)?'fork':'arrow')}</span>
     <span>${action(r.then)}</span></button>`).join('')
  const r=form()
  const input=(id,name,val,extra='')=>`<label>${name}<input id="${id}" value="${esc(val)}" ${extra}></label>`
  const select=(id,name,keys,val)=>`<label>${name}<select id="${id}">${keys.map(k=>`<option value="${k}" ${val===k?'selected':''}>${l[k]||t('Any','任意')}</option>`).join('')}</select></label>`
  const editor=r?`<div class="editor">
    <div class="pair">${input('ruleId',t('Rule ID','规则编号'),r.id)}${input('priority',t('Priority · 0–999','优先级 · 0–999'),r.priority,'type="number" min="0" max="999"')}</div>
    <div class="pair">${select('when',t('When','触发事件'),Board.types,r.on.type)}${input('whenVal',t('Value · blank for any','匹配值 · 留空不限'),r.on.value)}</div>
    <fieldset><legend>${t('Only if all match','同时满足以下条件')}</legend>
      <div class="pair">${input('has',t('Has label','含标签'),r.if?.has)}${input('lacks',t('Missing label','不含标签'),r.if?.lacks)}</div>
      <div class="pair">${input('column',t('Column','所在列'),r.if?.status)}${select('state',t('Issue state','议题状态'),['','open','closed'],r.if?.state)}</div>
    </fieldset>
    <div class="pair">${select('then',t('Then','执行动作'),Board.types,r.then.type)}${input('thenVal',t('Target value','目标值'),r.then.value)}</div>
    <div class="order"><label class="inline"><input type="checkbox" id="enabled" ${r.enabled!==false?'checked':''}>${t('Rule enabled','启用规则')}</label>
    ${editing>0&&editing<data.rules.length?btn('earlier',t('↑ Earlier','↑ 上移')):''}
    ${editing<data.rules.length-1?btn('later',t('↓ Later','↓ 下移')):''}</div>
    <div class="error" id="formError" role="alert"></div>
    <div class="actions">${btn('apply',t('Apply & replay','应用并预演'),'play','primary')}${btn('discard',t('Cancel','取消'))}
    ${editing<data.rules.length?btn('delete',icon('trash'),'','',`aria-label="${t('Delete rule','删除规则')}"`):''}</div>
    <p class="muted">${t('Edits stay in this tab. Export the project to keep your work.','编辑仅保留在当前标签页。请导出项目以保存工作。')}</p>
  </div>`:`<p class="trace">${t('Create a rule to start.','新建一条规则以开始。')}</p>`
  return `<div class="workspace"><div class="ruleList">
  <div class="rule labels"><span>${t('Rule','规则')}</span><span>${t('When','触发事件')}</span><span></span><span>${t('Condition','条件')}</span><span></span><span>${t('Action','执行动作')}</span></div>
  ${rules||`<div class="empty">${t('No rules yet. Events still replay in order.','暂无规则，事件仍按顺序回放。')}</div>`}
  <div class="legend"><span class="warn">${icon('fork')}${t('Competing rules','争用规则')}</span> ${t('Select a row to edit it.','选择一行以编辑。')}</div></div>
  <aside><div class="asideBar"><h2>${icon('edit')}${editing<data.rules.length?t('Edit rule','编辑规则'):t('New rule','新建规则')}</h2>${r?`<span class="id">${esc(r.id)}</span>`:''}</div>${editor}</aside></div>`
}
function compare(){
  const a=report.baselineSummary,b=report.summary,l=labels()
  const diff=report.comparison.filter(x=>x.changed)
  const changes=h=>h.map(e=>`<p>${t('Event','事件')} ${e.index} · ${action(e.event)}</p>${e.steps.map(s=>s.decisions.map(d=>`<p>${esc(d.rule)} · P${d.priority} · ${action(d.action)} · ${l[d.result]}</p>`).join('')+(s.reason?`<p>${l[s.reason]}</p>`:'')).join('')}`).join('')
  const row=(s,k)=>`<div>${stateText(s)}<div class="warn">${k.map(v=>l[v]).join(' · ')}</div></div>`
  return `<div class="workspace"><div id="changes">
    <div class="compare labels"><span>${t('Changed issues','存在差异')} · ${diff.length}</span><span>${t('Baseline','基线')}</span><span>${t('Current','当前')}</span></div>
    ${diff.map(d=>`<div class="compare"><button class="link" data-jump="${report.cards.findIndex(c=>c.id===d.id)}">#${esc(d.id)} ${esc(d.after.title)}${arrow()}</button>${row(d.before,d.oldFindings)}${row(d.after,d.newFindings)}
    <details class="comparisonTrace"><summary>${t('Compare steps','对比步骤')}</summary><div class="pair">
    <div><b>${t('Baseline','基线')}</b>${changes(d.previousTrace)}</div><div><b>${t('Current','当前')}</b>${changes(report.cards.find(c=>c.id===d.id).history)}</div></div></details></div>`).join('')||`<div class="empty">${t('No replay differences. Edit a rule to compare it with the baseline.','预演结果一致。编辑规则后即可与基线对比。')}${btn('toRules',t('Edit rules','编辑规则'),'rules')}</div>`}
  </div><aside><div class="asideBar"><h2>${icon('compare')}${t('Impact','影响范围')}</h2></div>
  <div class="trace">${[['moved',t('Moved','移动')],['conflicts',t('Conflicts','冲突')],['cycles',t('Loops','循环')],['limited',l.limit],['unmatched',l.unmatched],['repeated',l.repeat]].map(([k,v])=>`<p class="delta"><span>${v}</span>${a[k]} ${arrow()} <strong>${b[k]}</strong></p>`).join('')}
  <h3>${t('Safety checklist','保护清单')}</h3>${report.guards.map(g=>`<p class="guard">${icon('check')}${g}</p>`).join('')}</div></aside></div>`
}
function showDialog(id){
  const title={help:t('How replay works','预演说明'),import:t('Import or edit data','导入或编辑数据'),export:t('Export files','导出文件')}[id]
  const content={
    help:`<p>${t('Start with the sample board. Select a card to trace its events. Select a rule in the trace to change it, apply it and compare the result.','先在示例看板选一张卡片，查看它的事件链。点击过程中的规则进行修改，应用后对比结果。')}</p>
    <p>${t('Import a CSV history or version 1 JSON project. A history without rules uses your current rules. A rules file keeps the history. Export a project before leaving.','可导入 CSV 历史或版本 1 JSON 项目。无规则的历史沿用当前规则。单独导入规则时保留历史。离开前请导出项目。')}</p>
    <h3>${t('Resolution','判定方式')}</h3><p>${t('Events run in input order. After each change, every matching rule proposes one action. For each field, higher priority wins, then the first listed rule. Only changes trigger another round. A loop or round limit stops that chain.','按输入顺序处理事件。每次变更后，匹配的规则各提出一个动作。每个字段选择优先级最高者，同分时采用排序靠前的规则。只有实际变化才触发下一轮。循环或达到上限会停止当前链。')}</p>
    <p>${t('Moved counts final column differences. Conflicts include ties, overrides and successive rewrites. Filters highlight affected issues. Before and After change the displayed snapshot. Traces always describe the full run.','移动按最终列是否变化计数。冲突包括同分争用、优先级覆盖和连续改写。筛选按议题统计。预演前后切换卡片快照，事件追踪始终展示完整回放。')}</p>
    <p>${t('Works offline. No board is updated. Only the language preference is stored when available. Review exports for private data.','离线运行，不更新线上看板。仅在可用时保存语言偏好。分享导出文件前请检查隐私。')}</p>`,
    import:`<p>${t('Use a version 1 project, a rules file, or a CSV history. History alone keeps current rules. A rules file keeps the existing issues.','可使用版本 1 项目、规则文件或 CSV 历史。单独导入历史会保留当前规则，导入规则文件会保留原议题。')}</p>
    <div class="actions">${btn('pick',t('Choose file','选择文件'),'upload')}${btn('current',t('Edit current JSON','编辑当前 JSON'),'edit')}${btn('csvExample',t('CSV example','CSV 示例'))}</div>
    <input type="file" id="file" accept=".json,.csv" hidden>
    <label>${t('Paste JSON or CSV · up to 1 MiB','粘贴 JSON 或 CSV · 上限 1 MiB')}<textarea spellcheck="false" id="raw" rows="9"></textarea></label>
    <details><summary>${t('CSV format & limits','CSV 格式和上限')}</summary><code>${Board.header}</code>
    <p>${t('Use | between labels. On later rows for the same ID leave columns 2–5 blank. State is open or closed. Use add, remove, move, close or reopen. Leave value empty for close and reopen.','标签用 | 分隔。同一编号的后续行留空第 2 至 5 列。状态为 open 或 closed。事件使用 add、remove、move、close 或 reopen。后两种的 value 留空。')}</p>
    <p>${t('100 issues, 200 events, 50 rules. JSON limit sets 1–32 rounds per input.','最多 100 个议题、200 个事件、50 条规则。JSON 的 limit 可设每条输入 1 至 32 轮。')}</p></details>
    <div role="alert" id="inputError" class="error"></div>${btn('load',t('Import & replay','导入并预演'),'play','primary')}`,
    export:`<p>${t('Choose a JSON download. Files may contain your private issue data.','请选择要下载的 JSON 文件，文件可能包含私人议题数据。')}</p>
    ${btn('saveProject',t('Project · history, rules and baseline','项目 · 历史、规则和基线'),'down','wide')}
    ${btn('saveRules',t('Rules · version 1','规则 · 版本 1'),'down','wide')}
    ${btn('saveReport',t('Report · traces, comparison and safety checklist','报告 · 追踪、对比和保护清单'),'down','wide')}`
  }[id]
  const m=$('modal')
  m.innerHTML=`<div class="asideBar"><h2 id="modalTitle">${title}</h2>${btn('dismiss',icon('x'),'','',`aria-label="${t('Close','关闭')}"`)}</div><div class="body">${content}</div>`
  m.showModal()
  if(id==='import') {
    $('file').onchange=async e=>{
      const f=e.target.files[0]
      if(!f)return
      if($('raw').value&&!confirmChange()){e.target.value='';return}
      try{
        if(f.size>Board.MAX)throw Error()
        const s=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())
        if(!e.target.isConnected)return
        $('raw').value=s
        $('inputError').textContent=''
      } catch {if($('inputError'))$('inputError').textContent=t('Choose a UTF-8 file up to 1 MiB.','请选择不超过 1 MiB 的 UTF-8 文件。')}
      e.target.value=''
    }
    $('raw').focus()
  }
}
function save(id){
  const parts={saveProject:['project',baselineOf()],saveRules:['rules',{version:1,limit:report.limit,rules:data.rules}],saveReport:['report',report]}
  const [name,value]=parts[id]
  const a=document.createElement('a')
  a.download='LXLabelFieldfare-'+name+'-v1.json'
  a.href=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  $('modal').close()
  toast(t('Download requested. Check your downloads.','已请求下载，请查看下载目录。'))
}
function confirmChange(){
  return confirm(t('Replace your current work? Cancel to export a copy first.','要替换当前工作吗？可取消并先导出副本。'))
}
function replace(next,sampleMode=false,rulesOnly=false){
  const {baseline:base=clone(next.rules),...project}=next
  const result=Board.replay({...project,baseline:base},lang)
  if((changed||dirty||source==='own')&&!confirmChange())return
  data=project;baseline=base;report=result
  tab='board';side='after';source=rulesOnly?source:sampleMode?'sample':'own';filter='all'
  selected=editing=0;draft=null;dirty=false;changed=!sampleMode
  $('modal').close()
  render()
}
function load(){
  try{
    let x=Board.parse($('raw').value,lang)
    let rulesOnly=false
    if(x && !Array.isArray(x) && typeof x==='object'){
      if(!Object.hasOwn(x,'events')&&!Object.hasOwn(x,'issues')&&Object.hasOwn(x,'rules')){
        rulesOnly=true
        x={issues:data.issues,events:data.events,baseline,limit:data.limit??16,...x}
      }
      else if(!Object.hasOwn(x,'rules'))x={rules:data.rules,baseline,limit:data.limit??16,...x}
    }
    replace(x,false,rulesOnly)
  } catch(e){$('inputError').textContent=e instanceof TypeError?t('Check the JSON fields.','请核对 JSON 字段。'):e.message}
}
function readForm(){
  const event=(type,value)=>['close','reopen'].includes(type)||!value?{type}:{type,value}
  const cond={has:$('has').value,lacks:$('lacks').value,status:$('column').value,state:$('state').value}
  draft={id:$('ruleId').value,priority:$('priority').value===''?'':Number($('priority').value),enabled:$('enabled').checked,
    on:event($('when').value,$('whenVal').value),then:event($('then').value,$('thenVal').value),
    if:Object.fromEntries(Object.entries(cond).filter(([,v])=>v))}
  dirty=true
}
function syncInputs(){
  if(!$('when'))return
  for(const k of ['when','then']) $(k+'Val').disabled=['close','reopen'].includes($(k).value)
}
function changeRules(rules){
  const result=Board.replay({...data,rules,baseline},lang)
  data={...data,rules};report=result;changed=true;draft=null;dirty=false
  editing=Math.max(0,Math.min(editing,rules.length-1))
  render();syncInputs()
}
function discardOK(){return !dirty||confirm(t('Discard unapplied rule edits?','放弃未应用的规则编辑吗？'))}
function go(where){
  if(!discardOK())return
  draft=null;dirty=false;tab=where
  editing=Math.max(0,Math.min(editing,data.rules.length-1))
  render();syncInputs()
}
document.addEventListener('input',e=>{
  if(e.target.closest('.editor')){readForm();syncInputs();$('formError').textContent=''}
})
window.addEventListener('beforeunload',e=>{
  if(dirty||changed){e.preventDefault();e.returnValue=true}
})
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const id=b.id, ds=b.dataset
  if(id==='en'||id==='zh'){
    lang=id==='zh'?'zh-CN':'en'
    try {localStorage.setItem(key,lang)} catch {}
    $('message').textContent=''
    compute();render();syncInputs();return
  }
  if(['board','rules','compare'].includes(id))return go(id)
  if(['help','import','export'].includes(id)){
    if(id==='export'&&dirty)return toast(t('Apply or cancel rule edits before exporting.','请先应用或取消规则编辑再导出。'))
    return showDialog(id)
  }
  if(id==='dismiss')return $('modal').close()
  if(id==='pick')return $('file').click()
  if(id==='current'||id==='csvExample'){
    if($('raw').value&&!confirmChange())return
    $('raw').value=id==='current'?JSON.stringify(baselineOf(),null,2):Board.header+'\n73,Review release,Queue,open,docs,add,ready\n73,,,,,move,Done'
    $('inputError').textContent='';return
  }
  if(id==='load')return load()
  if(id.startsWith('save'))return save(id)
  if(id==='sample')return replace(clone(sample),true)
  if(id==='run'){
    if(dirty)return toast(t('Apply the rule first to include edits.','请先应用规则以包含编辑。'))
    b.disabled=true;b.textContent=t('Replaying…','预演中…')
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      compute();filter='all';side='after';go('board')
      toast(t('Replay complete. No online changes.','预演完成，未修改线上数据。'))
    }));return
  }
  if(id==='before'||id==='after')side=id
  if('filter' in ds||id==='allAgain')filter=ds.filter||'all'
  if('card' in ds)selected=Number(ds.card)
  if('jump' in ds){selected=Number(ds.jump);filter='all';side='after';return go('board')}
  if(id==='review'||'edit' in ds||id==='toRules'){
    const first=report.cards[selected]?.history.flatMap(h=>h.steps).flatMap(s=>s.decisions)[0]
    editing=Number(ds.edit??data.rules.findIndex(r=>r.id===first?.rule))
    return go('rules')
  }
  if('rule' in ds){
    if(!discardOK())return
    editing=Number(ds.rule);draft=null;dirty=false
  }
  if(id==='newRule'){
    if(!discardOK())return
    let n=data.rules.length+1
    while(data.rules.some(r=>r.id==='R'+String(n).padStart(2,'0'))) n++
    editing=data.rules.length
    draft={id:'R'+String(n).padStart(2,'0'),priority:50,on:{type:'add'},then:{type:'move'}}
    dirty=true
  }
  if(id==='discard'){
    draft=null;dirty=false;editing=Math.max(0,Math.min(editing,data.rules.length-1))
  }
  if(id==='earlier'||id==='later'){
    if(dirty)return toast(t('Apply or cancel edits before reordering.','排序前请先应用或取消编辑。'))
    const rules=clone(data.rules)
    const index=editing+(id==='earlier'?-1:1)
    rules.splice(index,0,...rules.splice(editing,1))
    const previous=editing
    editing=index
    try{return changeRules(rules)}catch(err){editing=previous;$('formError').textContent=err.message;return}
  }
  if(id==='apply'||id==='delete'){
    try{
      const rules=clone(data.rules)
      if(id==='delete'){
        if(!confirm(t('Remove this rule from the current set?','从当前规则组删除这条规则吗？')))return
        rules.splice(editing,1)
      }else{readForm();rules[editing]=draft}
      changeRules(rules)
      return
    }catch(err){$('formError').textContent=err.message;return}
  }
  if(id==='pin'||id==='restore'){
    if(!confirmChange())return
    try {
      if(id==='pin'){
        const result=Board.replay({...data,baseline:data.rules},lang)
        baseline=clone(data.rules);changed=true;report=result
      } else return changeRules(clone(baseline))
    } catch(err){return toast(err.message)}
  }
  render();syncInputs()
  if(id==='newRule')$('ruleId').focus()
})
compute()
render()
