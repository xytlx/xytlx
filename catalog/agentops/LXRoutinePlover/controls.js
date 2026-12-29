'use strict'
const dialog=$('dialog')
let modal='',context={},timer,focusBefore,dirty=false
const field=(k,title,value='',type='text',extra='')=>`<label>${title}<input name="${k}" type="${type}" value="${esc(value)}" ${extra}></label>`
const dateField=(k,title,value)=>field(k,title,value,'date','min="1900-01-01" max="2099-12-31"')
const nameField=(k,title,value)=>field(k,title,value,'text','list="names" maxlength="48"')
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>'
const details=rows=>'<dl>'+rows.map(([name,v])=>'<dt>'+name+'</dt><dd>'+esc(v||'—')+'</dd>').join('')+'</dl>'
const hint=s=>'<p class="hint">'+s+'</p>'
const choice=(key,name,desc,icon)=>btn(key,'<span><b>'+name+'</b><small>'+desc+'</small></span>'+I('right'),icon,'choice')
const records=k=>plan[k]||[]
const transfer=(task,date)=>records('handoffs').filter(h=>h.task===task&&h.date<=date).sort((a,b)=>b.date.localeCompare(a.date))[0]
const upload=()=>`<label>${T('Choose a local file','选择本地文件')}<input type="file" accept=".json,.csv,text/plain"></label><label>${T('Or paste text','或粘贴文本')}<textarea name="raw" spellcheck="false" rows="6"></textarea></label>`
function notice(s){
 clearTimeout(timer);$('#notice').textContent=s
 timer=setTimeout(()=>$('#notice').textContent='',3500)
}
function issue(e){context.error=e;$('#error').textContent=Plover.problem(e,lang)}
function closeModal(){
 dialog.close();dialog.innerHTML='';modal='';context={}
}
function openModal(key,ctx={}){
 clearTimeout(timer);$('#notice').textContent=''
 if(!dialog.open)focusBefore=document.activeElement
 context=ctx;modal=key
 redraw()
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
 dialog.querySelector('input:not([readonly]),textarea,select,.choice,.primary')?.focus()
}
function redraw(){
 const {i,kind,row}=context
 let title,content='',save='',remove=false
 const apply=T('Apply','应用')
 switch(modal){
 case 'plans':
  title=T('Plan files','计划文件')
  content=choice('blank',T('New blank plan','新建空白计划'),T('Start with the current week.','从本周开始。'),'plus')+
   choice('open',T('Open plan','打开计划'),T('Restore an editable JSON file.','从 JSON 恢复可编辑计划。'),'folder')+
   choice('json',T('Save plan','保存计划'),T('Download a JSON copy with all changes.','下载含全部变更的 JSON 副本。'),'out')+
   choice('sample',T('Load sample','载入示例'),T('Explore a fictional team schedule.','查看虚构团队的值守安排。'),'cal')
  break
 case 'confirm':
  title=context.deleting?T('Remove this record?','移除此记录？'):T('Replace this plan?','替换当前计划？')
  content=hint(context.deleting?T('Removing a routine also removes its handoffs and exceptions.','删除任务会同时移除该任务的交接与例外。'):T('Save a JSON copy first if needed. The new plan will replace the current view.','如需保留，请先导出 JSON。新计划将替换当前视图。'))+
   hint(T('You can undo this change while the page stays open.','页面保持打开时可撤销本次操作。'))+
   btn('json',T('Save current JSON','保存当前 JSON'),'out')
  save=T('Confirm','确认');break
 case 'range':
  title=T('Planning range','计划区间')
  content=pair(dateField('from',T('From','起始日'),plan.from),dateField('until',T('Through','截至日'),plan.until))+hint(T('Include both dates, up to 366 days. Week arrows page through this range or shift a single week.','包含首尾两日，最多 366 天。箭头可在区间内翻周，单周计划则整体平移。'))
  save=apply;break
 case 'task':{
  const t=plan.tasks[i]||{id:nextId(),days:[1,2,3,4,5],start:'09:00',end:'10:00'}
  title=i==null?addText():T('Edit routine','编辑周期任务')
  content=pair(field('title',L('title'),t.title,'text','maxlength="96"'),field('id',L('task'),t.id,'text',i==null?'maxlength="32"':'readonly'))+
   pair(nameField('owner',L('primary'),t.owner),nameField('backup',L('backup'),t.backup))+
   pair(field('start',L('start'),t.start,'time'),field('end',L('end'),t.end,'time'))+
   `<fieldset><legend>${T('Repeat on','重复日期')}</legend><div class="days">${days().map((s,n)=>`<label><input type="checkbox" name="days" value="${n+1}" ${t.days.includes(n+1)?'checked':''}><span>${s}</span></label>`).join('')}</div></fieldset>`+
   field('every',T('Repeat every (weeks)','每隔多少周重复'),t.every||1,'number','min="1" max="12"')+
   pair(dateField('from',T('First date (optional)','起始日（可选）'),t.from),dateField('until',T('Last date (optional)','截至日（可选）'),t.until))+
   hint(T('Set a first date for intervals above one week. Blank owners are allowed for coverage checks.','间隔超过一周时须指定起始日。负责人可留空以检查缺岗。'))
  save=T('Save routine','保存任务');remove=i!=null;break
 }
 case 'detail':{
  const r=row,h=transfer(r.task,r.date),away=records('leave').filter(x=>[r.appointed,r.backup].includes(x.person)&&x.from<=r.date&&x.until>=r.date)
  const others=report.rows.filter(x=>x!==r&&x.date===r.date&&x.assigned&&x.assigned===r.assigned&&x.start<r.end&&x.end>r.start)
  title=T('Duty details','值守详情')
  const info=[[L('primary'),r.owner],[L('backup'),r.backup],[L('assigned'),r.assigned||L('unassigned')],[L('role'),L(r.role)]]
  if(h)info.push([L('handoff'),h.date+' · '+(h.from||'—')+' → '+(h.to||'—')])
  if(away.length)info.push([kindName('leave'),away.map(x=>x.person).join(', ')])
  content=`<div class="preview"><b>${esc(r.title)}</b><span>${r.date} · ${r.start} – ${r.end}</span></div>`+details(info)
  if(r.issues.length)content+=`<div class="warning">${I('alert')}<div><b>${flags(r)}</b>${others.map(x=>'<small>'+esc(x.title)+' · '+x.start+' – '+x.end+'</small>').join('')}${r.issues.includes('gap')?hint(T('Check the outgoing name and name a successor.','请核对交出人并指定接任人。')):''}${!r.assigned?hint(T('Assign an available person for this date.','请为当天改派可用人员。')):''}</div></div>`
  content+=`<div class="actions">${btn('except',T('Change this duty','调整当天值守'),'pencil','primary')}${btn('edit',T('Edit routine','编辑周期任务'),'','',indexAttr(plan.tasks.findIndex(t=>t.id===r.task)))}${h?btn('editChange',T('Edit handoff','编辑交接'),'','','data-kind="handoffs" '+indexAttr(records('handoffs').indexOf(h))):''}</div>`
  break
 }
 case 'change':{
  title=kindName(kind)
  const x=records(kind)[i]||{},task=x.task||row?.task||plan.tasks[0]?.id,d=x.date||row?.date||plan.from
  if(kind==='leave')content=nameField('person',T('Who is away?','休假人员'),x.person)+pair(dateField('from',T('From','起始日'),x.from||d),dateField('until',T('Through','截至日'),x.until||d))
  else{
   content=pair(`<label>${L('title')}<select name="task">${plan.tasks.map(t=>`<option value="${t.id}" ${task===t.id?'selected':''}>${esc(t.title)} · ${t.id}</option>`).join('')}</select></label>`,dateField('date',L('dateCol'),d))
   if(kind==='handoffs')content+=pair(nameField('from',T('Outgoing owner','交出人'),x.from??plan.tasks[0]?.owner),nameField('to',T('New owner','接任人'),x.to))+hint(T('Effective from this day. A mismatch or blank successor opens a gap. To resume after a gap, leave the outgoing owner empty.','当天起生效。交出人不符或接任人为空会形成缺口。缺口后恢复交接时，交出人留空。'))
   else content+=nameField('owner',T('Substitute for this date','当天改派给'),x.owner)+hint(T('Leave blank to skip this occurrence. Applies only to scheduled dates.','留空则跳过这一次。仅对排班日生效。'))
  }
  save=apply;remove=i!=null;break
 }
 case 'import':
  title=T('Import leave & handoffs','导入休假与交接')
  content=hint(T('Append CSV or changes JSON. Match names exactly and use IDs from Routines.','追加 CSV 或变更 JSON。请准确匹配姓名，使用周期任务页中的编号。'))+
   '<pre>'+Plover.header+'\nleave,,2027-01-05,Mira,2027-01-06,\nhandoff,queue,2027-01-07,Owen,,Nia</pre>'+upload()+
   btn('open',T('Open a full JSON plan instead','打开完整 JSON 计划'),'folder','link')
  save=T('Append records','追加记录');break
 case 'open':
  title=T('Open a JSON plan','打开 JSON 计划')
  content=upload();save=T('Check plan','检查计划');break
 case 'export':
  title=T('Export plan','导出计划')
  content=hint(span(plan.from,plan.until)+' · '+report.rows.length+T(' duties, ',' 次值守，')+report.flagged+T(' flagged. Includes names.',' 次待检查。含人员姓名。'))+
   choice('ics',T('Calendar · ICS','共享日历 · ICS'),T('Local clock times. Flagged events are tentative.','使用本地钟面时间，待检查事件标为暂定。'),'cal')+
   choice('csv',T('Duty roster · CSV','值守计划表 · CSV'),T('All duties and issues in the selected range.','所选区间的全部值守与问题。'),'list')+
   choice('json',T('Editable plan · JSON','可编辑计划 · JSON'),T('Includes leave dates. Reopen to continue editing.','包含休假日期，可重新打开继续编辑。'),'folder')
  break
 case 'help':
  title=T('Plan a week','规划一周')
  content=hint(T('Open Sample plan → New blank plan or open a JSON file. Choose the date range and add routines. A day starts at 00:00 and shifts end the same day.','点击示例计划，选择新建空白计划或打开 JSON。设置区间并添加任务。值守须在同一天内结束。'))+
   hint(T('Changes stores leave, transfers and one-day exceptions. Leave is inclusive. A substitute takes priority, then a free backup covers absence. Conflicting duties stay visible.','在人员与例外页录入休假、交接和单日变更。休假包含首尾两日，先采用单日改派，遇休假则查替补，时间重叠会单独标记。'))+
   hint(T('Review lists duties with missing coverage, overlapping hours or a broken handoff. Select a cell to correct it. Charts and exports use the entire selected range.','待检查页列出无人负责、时段重叠或交接断开的值守。选择单元格可修改。统计和导出涵盖整个所选区间。'))+
   hint(T('Use Export → JSON before closing. Only your language choice is remembered. No network, notifications or automatic execution. Alt+/ finds actions.','关闭前请导出 JSON。仅记住语言选择，不联网、不通知、不自动执行。按 Alt+/ 查找操作。'))
  break
 case 'find':title=T('Find an action','查找操作');content=field('find',T('Type a command and press Enter','输入操作名称并按回车'))+'<div id="matches"></div>';break
 }
 dialog.innerHTML=`<form novalidate><div class="head"><h2 id="heading">${title}</h2>${btn('dialogLang',langLabel(),'globe','link')}${mini('cancel',T('Close','关闭'),'close')}</div><div class="formBody">${content}<datalist id="names">${people.map(n=>'<option value="'+esc(n)+'"></option>').join('')}</datalist><div id="error" role="alert"></div></div>
 ${save?`<div class="foot">${remove?btn('remove',T('Remove','移除'),'','link'):''}${btn('cancel',T('Cancel','取消'))}<button class="primary" type="submit" data-a="${modal==='confirm'?'confirm':'save'}">${save}</button></div>`:''}</form>`
 if(modal==='find')search()
 if(context.error)issue(context.error)
}
function nextId(){let i=1;while(plan.tasks.some(t=>t.id==='task'+i))i++;return 'task'+i}
function changeLanguage(){
 const y=window.scrollY,x=$('.scroll')?.scrollLeft,top=dialog.scrollTop
 const draft=$$('dialog [name]').map(f=>[f.value,f.checked])
 lang=T('zh-CN','en')
 try{localStorage.setItem(langKey,lang)}catch{}
 render()
 if(modal){
  redraw()
  $$('dialog [name]').forEach((f,i)=>{f.value=draft[i][0];if(f.type==='checkbox')f.checked=draft[i][1]})
  if(modal==='find')search()
  dialog.scrollTop=top
 }
 if($('.scroll'))$('.scroll').scrollLeft=x
 window.scrollTo(0,y)
 $('[data-a="'+(modal?'dialogLang':'lang')+'"]').focus({preventScroll:true})
}
function applyPlan(next,newSource,reset=false){
 expand(next)
 historyStack.push({plan,source,offset})
 if(historyStack.length>12)historyStack.shift()
 plan=next;source=newSource||(source==='mine'?'mine':'edited')
 if(reset){view='planner';mode='week';offset=0}
 page=0;dirty=true;closeModal();render()
 notice(T('Plan updated. Undo is available.','计划已更新，可撤销。'))
}
function saveForm(){
 const f=new FormData($('dialog form')),x=Object.fromEntries(f)
 if(modal==='find'){choose(0);return}
 const {i,kind}=context
 if(modal==='confirm'){applyPlan(context.next,context.source,!context.deleting);return}
 if(modal==='open'){
  check(x.raw.length<=1048576,'limit')
  const next=JSON.parse(x.raw.replace(/^\uFEFF/,''))
  expand(next)
  openModal('confirm',{next,source:'mine'});return
 }
 if(modal==='import'){applyPlan(Plover.merge(plan,x.raw));return}
 if(modal==='range'){applyPlan({...plan,...x},source,true);return}
 const next=structuredClone(plan)
 if(modal==='task'){
  x.days=f.getAll('days').map(Number);x.every=Number(x.every)
  if(!x.from)delete x.from
  if(!x.until)delete x.until
  next.tasks[i??next.tasks.length]=x
 }else if(modal==='change'){
  if(kind==='exceptions'&&!x.owner)delete x.owner
  const list=next[kind]??=[]
  list[i??list.length]=x
 }
 applyPlan(next)
}
function download(format){
 const text=format==='json'?JSON.stringify(plan,null,2):format==='csv'?'\uFEFF'+Plover.csv(report,lang):Plover.ics(report,lang)
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:({csv:'text/csv',ics:'text/calendar',json:'application/json'})[format]+';charset=utf-8'}))
 a.download='LXRoutinePlover-'+plan.from+'.'+format
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
 if(format==='json')dirty=false
 $('#error').textContent=T('Download requested. Check your Downloads folder.','已请求下载，请检查下载目录。')
}
function search(){
 const term=$('[name=find]').value.toLowerCase().trim()
 const results=$$('header button,main button').filter(b=>!b.disabled&&(b.ariaLabel||b.innerText).toLowerCase().includes(term))
 context.matches=results.slice(0,12)
 $('#matches').innerHTML=context.matches.map((b,i)=>btn('choose',esc(b.ariaLabel||b.innerText),'','ghost',indexAttr(i))).join('')||hint(T('No matching action.','没有匹配的操作。'))
}
function choose(i){const target=context.matches[i];if(target){closeModal();target.focus()}}
function run(b){
 const {a,kind}=b.dataset,i=b.hasAttribute('data-i')?Number(b.dataset.i):undefined
 if(['lang','dialogLang'].includes(a)){changeLanguage();return}
 if(['plans','help','import','export','open','range','find'].includes(a)){openModal(a);return}
 if(['csv','ics','json'].includes(a)){download(a);return}
 if(['week','agenda','review'].includes(a)){mode=a;page=0;render();window.scrollTo(0,0);return}
 if(['planner','routines','changes'].includes(a)){view=a;render();return}
 switch(a){
 case 'cancel':closeModal();return
 case 'choose':choose(i);return
 case 'blank':case 'sample':{
  const now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000,mon=today-dow(today)+1
  const calendarId=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
  openModal('confirm',{next:a==='sample'?sample():{calendarId,from:iso(mon),until:iso(mon+6),tasks:[]},source:a==='sample'?'sample':'mine'});return
 }
 case 'add':case 'edit':openModal('task',{i,kind:'tasks'});return
 case 'detail':openModal('detail',{row:report.rows[i]});return
 case 'except':{
  const row=context.row,n=records('exceptions').findIndex(x=>x.date===row.date&&x.task===row.task)
  openModal('change',{kind:'exceptions',row,i:n<0?undefined:n});return
 }
 case 'editChange':case 'newChange':
  if(!plan.tasks.length&&kind!=='leave'){notice(T('Add a routine first.','请先添加任务。'));return}
  openModal('change',{kind,i});return
 case 'remove':{
  const next=structuredClone(plan),[removed]=next[context.kind].splice(context.i,1)
  if(context.kind==='tasks')for(const k of ['exceptions','handoffs'])next[k]=records(k).filter(x=>x.task!==removed.id)
  openModal('confirm',{next,deleting:true});return
 }
 case 'undo':
  if(historyStack.length){({plan,source,offset}=historyStack.pop());page=0;dirty=true;render();notice(T('Last change undone.','已撤销上次更改。'))}
  return
 case 'prev':case 'next':{
  const delta=a==='prev'?-7:7,len=num(plan.until)-num(plan.from)+1
  if(len<=7)applyPlan({...plan,from:iso(num(plan.from)+delta),until:iso(num(plan.until)+delta)},source,true)
  else{offset=Math.max(0,Math.min(offset+delta,Math.floor((len-1)/7)*7));render()}
  return
 }
 case 'backPage':case 'nextPage':
  page=Math.max(0,Math.min(page+(a==='backPage'?-1:1),Math.floor(((mode==='review'?report.flagged:report.rows.length)-1)/60)))
  render();window.scrollTo(0,0)
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-a]')
 if(!b||b.type==='submit')return
 try{run(b)}catch(err){if(dialog.open)issue(err);else notice(Plover.problem(err,lang))}
})
dialog.addEventListener('submit',e=>{e.preventDefault();try{saveForm()}catch(err){issue(err)}})
dialog.addEventListener('cancel',e=>{e.preventDefault();const target=focusBefore;closeModal();target?.focus()})
dialog.addEventListener('input',e=>{if(e.target.name==='find')search()})
dialog.addEventListener('change',async e=>{
 const file=e.target.files?.[0]
 if(!file)return
 const raw=$('[name=raw]'),submit=$('dialog [type=submit]')
 try{
  check(file.size<=1048576,'limit')
  submit.disabled=true;$('#error').textContent=T('Reading file…','正在读取文件…')
  const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
  if(raw.isConnected){raw.value=text;$('#error').textContent='';context.error=null}
 }catch(err){if(raw.isConnected)issue(err)}finally{submit.disabled=false;e.target.value=''}
})
document.addEventListener('keydown',e=>{
 if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!dialog.open){e.preventDefault();openModal('find')}
})
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
render()
