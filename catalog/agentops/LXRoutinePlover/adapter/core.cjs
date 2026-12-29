'use strict'
const Plover=(()=>{
 const iso=n=>new Date(n*86400000).toISOString().slice(0,10)
 const num=s=>Date.parse(s+'T00:00:00Z')/86400000,dow=n=>((n+3)%7+7)%7+1
 const words={
 date:['Use a real date (YYYY-MM-DD, 1900–2099).','请输入有效日期 YYYY-MM-DD，年份为 1900–2099。'],
 range:['Check date order and limit the range to 366 days.','检查日期顺序，计划区间不超过 366 天。'],
 hours:['End must follow start on the same day (HH:MM).','结束时间须晚于当天开始时间，使用 HH:MM。'],
 input:['Check fields, spelling, data types and lengths.','请检查必填字段、拼写、数据类型和长度。'],
 person:['Keep names distinct and remove outer spaces.','请使用不同姓名，去掉首尾空格。'],
 limit:['Too much data. Shorten the range or split the file.','数据超限，请缩短区间或拆分文件。'],
 repeat:['Choose weekdays. Set a first date for multi-week intervals.','请选择星期，隔周重复须指定起始日。'],
 id:['Check task IDs. Use unique letters, digits, _ or - and refer to existing tasks.','请使用唯一的英文、数字、_ 或 - 任务编号，只能引用已有任务。'],
 duplicate:['Duplicate date for this routine or duplicate leave. Edit the existing record.','同一任务日期重复或休假重复，请修改已有记录。'],
 csv:['Use the six CSV columns shown or valid changes JSON.','请按示例填写六列 CSV 或有效的变更 JSON。'],
 gap:['Handoff gap','交接缺口'],unassigned:['Unassigned','无人负责'],overlap:['Overlap','时段重叠'],
 primary:['Owner','负责人'],backup:['Backup','替补'],handoff:['Handoff','交接'],override:['Override','临时改派'],
 dateCol:['Date','日期'],title:['Routine','周期任务'],start:['Start','开始'],end:['End','结束'],
 assigned:['On duty','实际值守'],role:['Source','来源'],issues:['Flags','问题'],task:['Task ID','任务编号']}
 const label=(k,l)=>words[k]?.[l==='zh-CN'?1:0]||k
 function check(ok,code='input',where=''){if(!ok)throw Object.assign(new Error(code),{code,where})}
 const problem=(e,l)=>label(Object.hasOwn(words,e.code)?e.code:'input',l)+(e.where?' ('+e.where+')':'')
 const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false})
 const arr=(items,maxItems=500)=>({type:'array',items,maxItems})
 const str=(maxLength,minLength=0)=>({type:'string',minLength,maxLength})
 const date={...str(10,10),pattern:'^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}$',format:'date'}
 const time={...str(5,5),pattern:'^([01][0-9]|2[0-3]):[0-5][0-9]$'}
 const id={...str(32,1),pattern:'^[a-zA-Z0-9_-]+$'},person=str(48)
 const task=obj({id,title:str(96,1),owner:person,backup:person,start:time,end:time,
  days:{...arr({type:'integer',minimum:1,maximum:7},7),minItems:1,uniqueItems:true,description:'ISO weekdays, Monday = 1 / 周一为 1'},
  every:{type:'integer',minimum:1,maximum:12,description:'Repeat interval in weeks. Set from if >1 / 重复间隔周数，大于 1 需起始日'},
  from:date,until:date},['id','title','owner','start','end','days'])
 const schema=obj({from:date,until:date,tasks:arr(task,100),calendarId:id,
  leave:arr(obj({person:str(48,1),from:date,until:date})),
  handoffs:arr(obj({task:id,date,from:person,to:person})),
  exceptions:arr(obj({task:id,date,owner:{...str(48,1),description:'Omit owner to skip / 省略则跳过'}},['task','date']))
 },['from','until','tasks'])
 function validate(x,s,path='plan'){
  if(s.type==='object'){
   check(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>Object.hasOwn(s.properties,k))&&s.required.every(k=>Object.hasOwn(x,k)),'input',path)
   for(const k of Object.keys(x))validate(x[k],s.properties[k],path+'.'+k)
  }else if(s.type==='array'){
   check(Array.isArray(x),'input',path)
   check(x.length<=s.maxItems,'limit',path)
   check(!s.minItems||x.length>=s.minItems&&new Set(x).size===x.length,'repeat',path)
   x.forEach((v,i)=>validate(v,s.items,path+'['+i+']'))
  }else if(s.type==='integer'){
   check(Number.isInteger(x)&&x>=s.minimum&&x<=s.maximum,'repeat',path)
  }else{
   const code=s===date?'date':s===time?'hours':s===id?'id':'input'
   check(typeof x==='string'&&x.length<=s.maxLength&&x.length>=s.minLength&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(x)&&x.isWellFormed()&&(!s.pattern||new RegExp(s.pattern).test(x)),code,path)
   check(x.trim()===x,'person',path)
   if(s===date)check(Number.isFinite(num(x))&&iso(num(x))===x,'date',path)
  }
 }
 function expand(plan){
  validate(plan,schema)
  const {from,until,tasks,leave=[],handoffs=[],exceptions=[]}=plan
  check(from<=until&&num(until)-num(from)<366,'range')
  const ids=new Set(),transfers=new Map(),special=new Map(),away=new Map(),seen=new Set()
  for(const t of tasks){
   check(!ids.has(t.id),'id',t.id)
   ids.add(t.id)
   check(t.start<t.end,'hours',t.id)
   check(!t.backup||t.backup!==t.owner,'person',t.id)
   check(!t.from||!t.until||t.from<=t.until,'range',t.id)
   check(!(t.every>1)||t.from,'repeat',t.id)
  }
  for(const l of leave){
   check(l.from<=l.until,'range')
   const key=JSON.stringify([l.person,l.from,l.until])
   check(!seen.has(key),'duplicate')
   seen.add(key)
   if(!away.has(l.person))away.set(l.person,[])
   away.get(l.person).push(l)
  }
  for(const [items,map] of [[exceptions,special],[handoffs,transfers]]){
   for(const x of items){
    check(ids.has(x.task),'id',x.task)
    const key=x.task+'/'+x.date
    check(!map.has(key),'duplicate',key)
    map.set(key,x)
   }
  }
  const absent=(name,d)=>!name||!!away.get(name)?.some(l=>l.from<=d&&l.until>=d)
  const rows=[]
  for(const t of tasks){
   const chain=handoffs.filter(x=>x.task===t.id).sort((a,b)=>a.date.localeCompare(b.date))
   const first=t.from?num(t.from):num(from),anchor=first-dow(first)+1
   let index=0,owner=t.owner,gap=false
   for(let n=Math.max(first,num(from)),last=Math.min(num(until),t.until?num(t.until):Infinity);n<=last;n++){
    if(!t.days.includes(dow(n))||Math.floor((n-anchor)/7)%(t.every||1))continue
    const date=iso(n),ex=special.get(t.id+'/'+date)
    while(index<chain.length&&chain[index].date<=date){
     const change=chain[index++]
     gap=change.from!==owner||!change.to
     owner=gap?'':change.to
    }
    if(ex&&!ex.owner)continue
    const appointed=ex?.owner||owner,backup=t.backup||''
    let assigned=appointed,role=ex?'override':index?'handoff':'primary'
    const issues=gap?['gap']:[]
    if(absent(appointed,date)){
     assigned=absent(backup,date)?'':backup
     role=assigned?'backup':'unassigned'
     if(!assigned)issues.push('unassigned')
    }
    rows.push({date,task:t.id,title:t.title,start:t.start,end:t.end,owner,backup,appointed,assigned,role,issues})
    check(rows.length<=5000,'limit')
   }
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.task.localeCompare(b.task))
  // The previous interval with the latest end marks both sides of every conflict.
  const latest=new Map()
  for(const r of rows){
   if(!r.assigned)continue
   const k=r.date+'/'+r.assigned,prev=latest.get(k)
   if(prev&&prev.end>r.start){
    if(!prev.issues.includes('overlap'))prev.issues.push('overlap')
    r.issues.push('overlap')
   }
   if(!prev||prev.end<r.end)latest.set(k,r)
  }
  return {from,until,calendarId:plan.calendarId||'default',rows,flagged:rows.filter(x=>x.issues.length).length}
 }
 const header='type,task,date,person,until,to'
 function changes(text){
  check(typeof text==='string'&&text.length<=524288,'limit')
  text=text.replace(/^\uFEFF/,'').trimEnd()
  if(text.trimStart().startsWith('{')){
   let x
   try{x=JSON.parse(text)}catch{check(false,'csv')}
   validate(x,obj({leave:schema.properties.leave,handoffs:schema.properties.handoffs},[]),'changes')
   check(x.leave?.length||x.handoffs?.length,'csv')
   return {leave:x.leave||[],handoffs:x.handoffs||[]}
  }
  const [h,...lines]=text.split(/\r?\n/)
  check(h===header&&lines.length&&lines.length<=1000,'csv')
  const out={leave:[],handoffs:[]}
  for(const [i,line] of lines.entries()){
   const cells=[],re=/(?:[^",\r\n]*|"(?:""|[^"\r\n])*")(?:,|$)/gy
   let pos=0
   while(pos<line.length){
    const m=re.exec(line)
    check(m&&m[0].length,'csv',String(i+2))
    pos=re.lastIndex
    let v=m[0].replace(/,$/,'')
    if(v.startsWith('"'))v=v.slice(1,-1).replace(/""/g,'"')
    cells.push(v)
    check(cells.length<=6,'csv',String(i+2))
   }
   if(line.endsWith(','))cells.push('')
   const [type,task,date,person,until,to]=cells
   check(cells.length===6,'csv',String(i+2))
   if(type==='leave'&&!task&&!to)out.leave.push({person,from:date,until})
   else if(type==='handoff'&&!until)out.handoffs.push({task,date,from:person,to})
   else check(false,'csv',String(i+2))
  }
  return out
 }
 function merge(plan,text){
  const patch=changes(text),result={...plan}
  for(const key of ['leave','handoffs']){
   check(!Object.hasOwn(plan,key)||Array.isArray(plan[key]))
   result[key]=[...(plan[key]||[]),...patch[key]]
  }
  expand(result)
  return result
 }
 function csv(report,lang){
  const L=k=>label(k,lang)
  const line=xs=>xs.map(s=>'"'+(/^[=+@\-＝＋＠－]/u.test(s)?"'":'')+s.replaceAll('"','""')+'"').join(',')
  return [line(['dateCol','start','end','task','title','primary','backup','assigned','role','issues'].map(L)),
   ...report.rows.map(r=>line([r.date,r.start,r.end,r.task,r.title,r.owner,r.backup,r.assigned,L(r.role),r.issues.map(L).join(' / ')]))].join('\r\n')+'\r\n'
 }
 const encoder=new TextEncoder()
 function fold(line){
  let count=0,out=''
  for(const c of line){
   const size=c.length===1&&c.charCodeAt(0)<128?1:encoder.encode(c).length
   if(count+size>75){out+='\r\n ';count=1}
   out+=c;count+=size
  }
  return out
 }
 function ics(report,lang){
  const L=k=>label(k,lang),escape=s=>s.replace(/[\\,;]/g,'\\$&')
  const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//xytlx//LXRoutinePlover 0.1.0//EN','CALSCALE:GREGORIAN']
  for(const r of report.rows){
   const d=r.date.replaceAll('-',''),time=v=>d+'T'+v.replace(':','')+'00'
   lines.push('BEGIN:VEVENT','UID:'+report.calendarId+'.'+r.task+'-'+d+'@lxroutineplover.invalid','DTSTAMP:'+stamp,
    'DTSTART:'+time(r.start),'DTEND:'+time(r.end),
    'SUMMARY:'+escape(r.title+' · '+(r.assigned||L('unassigned'))),
    'DESCRIPTION:'+escape([r.task,L(r.role),...r.issues.map(L)].join(' / ')),
    'STATUS:'+(r.issues.length?'TENTATIVE':'CONFIRMED'),'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n')+'\r\n'
 }
 return {expand,changes,merge,ics,csv,header,label,problem,check,num,iso,dow,words,schema,obj}
})()
if(typeof module!=='undefined')module.exports=Plover
