'use strict'
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s))
const {iso,num,dow,expand,check}=Plover
const langKey='LXRoutinePlover.lang'
let lang='en'
try{if(localStorage.getItem(langKey)==='zh-CN')lang='zh-CN'}catch{}
const T=(en,zh)=>lang==='en'?en:zh,L=k=>Plover.label(k,lang)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
 cal:'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2',
 stack:'m3 7 9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4',
 move:'M3 8h17l-4-4 M21 16H4l4 4',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',down:'m6 9 6 6 6-6',
 find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3l-1 1v1 M12 17h.1',
 plus:'M5 12h14 M12 5v14',up:'M4 15v5h16v-5 M12 15V3 M7 8l5-5 5 5',out:'M4 15v5h16v-5 M12 3v12 M7 10l5 5 5-5',
 list:'M4 6h1 M9 6h11 M4 12h1 M9 12h11 M4 18h1 M9 18h11',week:'M3 5h18v14H3z M9 5v14 M15 5v14',
 alert:'M12 3 2 20h20Z M12 9v4 M12 16v.2',done:'m4 12 5 5L20 6',close:'M5 5l14 14M5 19 19 5',
 pencil:'M4 16 17 3l4 4L8 20l-5 1z M14 6l4 4',undo:'M4 10h11a5 5 0 0 1 0 10h-3M9 5l-5 5 5 5',
 folder:'M3 5h7l3 3h8v12H3z',bars:'M4 5h10 M4 12h16 M4 19h6',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M2 12h20 M12 2q-9 10 0 20 9-10 0-20',
 mail:'M3 5h18v14H3z M3 6l9 7 9-7',code:'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 4l-4 16',
 pulse:'M2 12h5l3-8 4 16 3-8h5',note:'M5 3h10l4 4v14H5z M9 11h6 M9 15h6 M14 3v5h5',
 cube:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
 moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12z'
}
const I=k=>k?`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`:''
const btn=(a,label,icon='',cls='',extra='')=>`<button type="button" class="${cls}" data-a="${a}" ${extra}>${I(icon)}${label}</button>`
const mini=(a,label,icon,extra='')=>btn(a,'',icon,'mini',`aria-label="${esc(label)}" title="${esc(label)}" ${extra}`)
const segment=(k,label,icon,current)=>btn(k,label,icon,current===k?'on':'','aria-pressed="'+(current===k)+'"')
const days=()=>T(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],['周一','周二','周三','周四','周五','周六','周日'])
function sample(){
 const wd=[1,2,3,4,5],all=[...wd,6,7]
 const tasks=[
  ['digest','Morning digest','08:30','09:00','Mira','Owen',wd],
  ['queue','Queue triage','09:15','10:00','Owen','Mira',all],
  ['review','Review sweep','09:45','10:30','Jin','Nia',[1,3,5]],
  ['metrics','Metric watch','12:00','12:30','Nia','Jin',wd],
  ['notes','Release notes','15:30','16:15','Mira','Jin',[2,4,5]],
  ['wrap','Evening brief','17:00','17:30','Owen','Nia',[1,2,3,4,5,6]]
 ].map(([id,title,start,end,owner,backup,days])=>({id,title,start,end,owner,backup,days}))
 return {from:'2027-01-04',until:'2027-01-10',tasks,
  leave:[{person:'Mira',from:'2027-01-05',until:'2027-01-05'},{person:'Owen',from:'2027-01-09',until:'2027-01-09'},{person:'Nia',from:'2027-01-09',until:'2027-01-09'}],
  handoffs:[{task:'queue',date:'2027-01-07',from:'Owen',to:'Nia'},{task:'notes',date:'2027-01-08',from:'Mira',to:''}],
  exceptions:[{task:'review',date:'2027-01-06',owner:'Owen'}]}
}
let plan=sample(),source='sample',view='planner',mode='week',page=0,offset=0,historyStack=[],report,people
const colors=['blue','teal','purple','cyan']
const tone=name=>colors[people.indexOf(name)%4]||'blue'
const short=(d,full=false)=>new Intl.DateTimeFormat(lang,{month:'short',day:'numeric',year:full?'numeric':undefined,timeZone:'UTC'}).format(num(d)*86400000)
const span=(a,b)=>a===b?short(a,true):lang==='zh-CN'||a.slice(0,4)!==b.slice(0,4)?short(a,true)+' – '+short(b,lang==='en'||a.slice(0,4)!==b.slice(0,4)):short(a)+' – '+short(b,true)
const routineName=id=>plan.tasks.find(t=>t.id===id)?.title||id
const flags=r=>r.issues.map(L).join(' · ')
const alertText=r=>flags(r)||L(r.role)
const indexAttr=i=>'data-i="'+i+'"'
const flagList=()=>report.rows.filter(r=>r.issues.length)
const addText=()=>T('Add routine','添加任务')
const changesText=()=>T('Leave & handoffs','休假与交接')
const langLabel=()=>T('简体中文','English')
function render(){
 document.documentElement.lang=lang
 document.title='LXRoutinePlover · '+T('Duty planner','团队助手值守计划')
 report=expand(plan)
 people=[...new Set([...plan.tasks.flatMap(t=>[t.owner,t.backup]),...report.rows.map(r=>r.assigned)].filter(Boolean))]
 $('nav').innerHTML=segment('planner',T('Schedule','值守计划'),'cal',view)+segment('routines',T('Routines','周期任务'),'stack',view)+segment('changes',T('Changes','人员与例外'),'move',view)
 $('#utility').innerHTML=btn('find',T('Find','查找')+' <kbd>Alt /</kbd>','find','ghost')+mini('help',T('Help','帮助'),'help')+btn('lang',langLabel(),'globe','ghost')
 const sampleLabel=source==='sample'?T('Sample plan','示例计划'):source==='edited'?T('Edited sample','已改示例'):T('My plan','我的计划')
 const count=report.rows.length
 $('#app').innerHTML=`<section class="lead"><div><div class="row"><h1>${view==='planner'?T('Duty schedule','团队值守计划'):view==='routines'?T('Recurring routines','周期任务'):T('Schedule changes','排班变更')}</h1>
 ${btn('plans',sampleLabel+I('down'),'folder','plan')}</div>
 <div class="summary">${I('lock')} ${T('Offline','离线')} <i></i> ${count} ${T('duties','次值守')} <i></i> ${count-report.rows.filter(r=>!r.assigned).length} ${T('assigned','次已安排')} <i></i> ${T('Save as JSON before closing','关闭前请导出 JSON 保存')}</div></div>
 <div class="actions">${historyStack.length?mini('undo',T('Undo last change','撤销上次变更'),'undo'):''}
 ${btn('import',T('Import','导入'),'up')}${btn('export',T('Export','导出'),'out')}${btn('add',addText(),'plus','primary')}</div></section>
 ${view==='planner'?planner():view==='routines'?routines():changesView()}`
}
function planner(){
 const total=num(plan.until)-num(plan.from)+1
 const a=num(plan.from)+offset,b=Math.min(a+6,num(plan.until))
 const rangeLabel=mode==='week'?span(iso(a),iso(b)):span(plan.from,plan.until)
 const tabs=segment('week',T('Week','周历'),'week',mode)+segment('agenda',T('Agenda','清单'),'list',mode)+segment('review',T('Review','待检查')+' <strong>'+report.flagged+'</strong>','alert',mode)
 return `<section class="panel"><div class="tools"><div class="row">
 ${mode==='week'?mini('prev',T('Previous week','前一周'),'left')+mini('next',T('Next week','后一周'),'right'):''}
 ${btn('range',rangeLabel+I('down'),'cal','dateBtn','title="'+T('Change planning range','设置计划区间')+'"')}
 ${mode==='week'&&total>7?`<small>${offset/7+1} / ${Math.ceil(total/7)}</small>`:''}</div>
 <div class="seg">${tabs}</div></div>
 ${plan.tasks.length===0?empty():mode==='week'?grid(a,b):agenda()}</section>
 ${mode==='week'&&plan.tasks.length?insights():''}`
}
const empty=()=>`<div class="empty"><h2>${T('Start with one routine','从一个周期任务开始')}</h2><p>${T('Choose a time and assign an owner and backup.','选择时段，填写负责人和替补。')}</p>${btn('add',addText(),'plus','primary')}</div>`
function grid(a,b){
 const dates=Array.from({length:b-a+1},(_,i)=>iso(a+i))
 const cells=new Map(report.rows.map((r,i)=>[r.task+'/'+r.date,i]))
 const heads=dates.map(d=>`<th class="${dow(num(d))>5?'rest':''}">${days()[dow(num(d))-1]} <b>${d.slice(-2)}</b></th>`).join('')
 const rows=plan.tasks.map((t,i)=>{
 const icon=['mail','stack','code','pulse','note','moon'][i%6]
 return `<tr><th scope="row">${btn('edit',`<span class="symbol ${colors[i%4]}">${I(icon)}</span><span class="title">${esc(t.title)}<small>${t.start} – ${t.end}</small></span>`,'','task',indexAttr(i))}</th>`+dates.map(d=>{
  const index=cells.get(t.id+'/'+d),r=report.rows[index]
  const ex=plan.exceptions?.findIndex(x=>x.task===t.id&&x.date===d)??-1
  const content=r?duty(r,index):ex>=0?btn('editChange',T('Skipped','已跳过'),'','ghost','data-kind="exceptions" '+indexAttr(ex)):'<span class="dash">·</span>'
  return `<td class="${dow(num(d))>5?'rest':''}">${content}</td>`
 }).join('')+'</tr>'
 }).join('')
 const legend=[['primary','blue'],['backup','teal'],['handoff','cyan'],['override','purple']].map(([k,c])=>`<span class="key ${c}"><em></em>${L(k)}</span>`).join('')
 return `<div class="scroll" tabindex="0" role="region" aria-label="${T('Weekly schedule','周值守表')}"><table class="week"><thead><tr><th>${L('title')} <small>${plan.tasks.length}</small></th>${heads}</tr></thead><tbody>${rows}</tbody></table></div>
 <div class="legend">${legend}<span>${I('alert')}${T('Needs review','待检查')}</span><small>${T('Select a duty to inspect or reassign it.','选择一次值守，查看详情或临时改派。')}</small></div>`
}
function duty(r,i){
 const type={primary:'blue',backup:'teal',handoff:'cyan',override:'purple',unassigned:'void'}[r.role]
 const name=esc(r.assigned||L('unassigned'))
 const desc=esc([r.date,r.title,r.start,r.end,r.assigned,L(r.role),flags(r)].join(' '))
 const mark=r.role==='handoff'?'move':r.role==='backup'?'undo':r.role==='override'?'pencil':''
 return btn('detail',I(mark)+'<span>'+name+'</span>'+(r.issues.length?I('alert'):''),'','duty '+type,`${indexAttr(i)} aria-label="${desc}" title="${desc}"`)
}
function insights(){
 const data=new Map()
 for(const r of report.rows)if(r.assigned)data.set(r.assigned,(data.get(r.assigned)||0)+1)
 const pairs=[...data].sort((a,b)=>b[1]-a[1])
 const bars=pairs.map(([name,n])=>`<div class="barline"><span>${esc(name)}</span><div><div style="width:${100*n/pairs[0][1]}%"></div></div><b>${n}</b></div>`).join('')
 const list=flagList().slice(0,4).map(r=>btn('detail',`<time>${short(r.date)}</time><b>${esc(r.title)}</b><span>${flags(r)}</span>${I('right')}`,'','flag',indexAttr(report.rows.indexOf(r)))).join('')
 return `<div class="insights"><section class="panel"><h2>${I('bars')}${T('Workload','值守分布')}<small>${T('Duties per person','每人值守次数')}</small></h2><div class="bars">${bars||T('No assignments','暂无安排')}</div></section><section class="panel">
 <h2>${I('alert')}${T('Needs review','需要检查')} ${btn('review',T('View all','查看全部')+I('right'),'','link')}</h2>
 ${list||`<p>${T('No issues in this range.','此区间未发现问题。')}</p>`}</section></div>`
}
function table(headers,rows){
 return `<div class="scroll"><table class="records"><thead><tr>${headers.map(s=>'<th>'+s+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
}
function agenda(){
 const items=mode==='review'?flagList():report.rows
 const rows=items.slice(page*60,page*60+60).map(r=>[r.date,r.start+' – '+r.end,esc(r.title),esc(r.assigned||'—'),L(r.role),btn('detail',(flags(r)||T('Details','详情'))+I('right'),'','link',indexAttr(report.rows.indexOf(r)))])
 return !items.length?`<p class="empty">${T('No matching duties in this range.','此区间没有符合条件的值守。')}</p>`:table([L('dateCol'),T('Hours','时间'),L('title'),L('assigned'),L('role'),L('issues')],rows)+(items.length>60?`<div class="tools">${btn('backPage',T('Previous','上一页'),'left')} ${page+1} / ${Math.ceil(items.length/60)} ${btn('nextPage',T('Next','下一页'),'right')}</div>`:'')
}
const editButtons=(i,kind)=>btn(kind?'editChange':'edit',T('Edit','编辑'),'pencil','',indexAttr(i)+(kind?' data-kind="'+kind+'"':''))
function routines(){
 const rows=plan.tasks.map((t,i)=>[esc(t.title)+'<small>'+esc(t.id)+'</small>',t.start+' – '+t.end,t.days.map(x=>days()[x-1]).join(' · ')+'<small>'+T('Week interval ','间隔周数 ')+(t.every||1)+'</small>',esc(t.owner||'—'),esc(t.backup||'—'),editButtons(i)])
 return '<section class="panel">'+(rows.length?table([L('title'),T('Hours','时间'),T('Repeat','重复'),L('primary'),L('backup'),T('Action','操作')],rows):empty())+'</section>'
}
const kindName=k=>({leave:T('Leave','休假'),handoffs:L('handoff'),exceptions:T('Exception','单日例外')})[k]
function changesView(){
 const types=['leave','handoffs','exceptions']
 const buttons=types.map(k=>btn('newChange',kindName(k),'plus','','data-kind="'+k+'"')).join('')
 const rows=types.flatMap(k=>(plan[k]||[]).map((x,i)=>[kindName(k),x.date||x.from,x.until||'—',esc(routineName(x.task)||'—'),k==='leave'?esc(x.person):k==='handoffs'?esc(x.from||'—')+' → '+esc(x.to||L('gap')):esc(x.owner||T('Skip','跳过')),editButtons(i,k)]))
 return `<section class="panel"><div class="tools"><h2>${changesText()}</h2><div class="actions">${buttons}</div></div>${rows.length?table([T('Type','类型'),T('Effective','生效日'),T('Through','截至'),L('title'),T('Assignment','人员'),T('Action','操作')],rows):'<p class="empty">'+T('No changes yet. Add a record above or import a file.','暂无变更。可在上方添加记录或导入文件。')+'</p>'}</section>`
}
