'use strict'
const Tamarack = (() => {
  const limit=4*1024*1024
  const size=s=>new TextEncoder().encode(s).length
  function check(ok,code='data'){if(!ok) throw Error(code)}
  const object=x=>!!x && typeof x==='object' && !Array.isArray(x)
  function label(s,max=512){
    check(typeof s==='string' && s.trim() && s.length<=max && !/[\0-\x08\x0b\x0c\x0e-\x1f]/.test(s))
    return s
  }
  function repository(value){
    check(typeof value==='string' && /^[a-z0-9-]{1,100}\/[a-z0-9_.-]{1,100}$/i.test(value)
      && !/\/\.{1,2}$/.test(value),'repo')
    return value.toLowerCase()
  }
  function date(value,stamp=false){
    if(value==null || value==='')return ''
    check(typeof value==='string' && /^\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d))?$/.test(value)
      && Number.isFinite(Date.parse(value)) && new Date(value.slice(0,10)).toISOString().slice(0,10)===value.slice(0,10),'date')
    const iso=new Date(value).toISOString()
    return stamp?iso:iso.slice(0,10)
  }
  function csv(text){
    let headers,rows=[],row=[],field='',quoted=false,ended=false
    for(let i=0;i<=text.length;i++){
      const c=text[i]??'\n'
      if(quoted){
        if(c!=='"')field+=c
        else if(text[i+1]==='"'){field+='"';i++}
        else {quoted=false;ended=true}
      }else if(c===',' || c==='\n' || c==='\r'){
        row.push(field);field='';ended=false
        check(row.length<=100,'csv')
        if(c===',')continue
        if(c==='\r' && text[i+1]==='\n')i++
        if(row.length>1 || row[0].trim()){
          if(!headers){
            headers=row.map(h=>h.trim().toLowerCase())
            check(headers.every(Boolean) && new Set(headers).size===headers.length,'csv')
          }else{
            check(row.length===headers.length,'csv')
            rows.push(Object.fromEntries(headers.map((k,index)=>[k,row[index]])))
            check(rows.length<=10000,'limit')
          }
        }
        row=[]
      }else if(c==='"' && !field && !ended)quoted=true
      else {check(!ended && c!=='"','csv');field+=c}
    }
    check(!quoted,'csv')
    return rows
  }
  const key=i=>i.repo+'#'+i.number
  const group=i=>i.repo+':'+(i.milestone??i.title)
  function normalize(row,fallback,kind){
    check(object(row))
    const url=row.repository_url||row.html_url||row.htmlUrl||row.url||''
    const raw=row.repo||row.repository?.nameWithOwner||row.repository?.full_name||row.repository
    const repo=repository(raw||String(url).match(/^https:\/\/(?:api\.github\.com\/repos|github\.com)\/([^/]+\/[^/?#]+)/i)?.[1]||fallback)
    const type=String(row.type||'issue').toLowerCase()
    const title=label(row.title)
    if(kind==='milestone' || type==='milestone' || 'open_issues' in row || 'closed_issues' in row ||
        /\/milestones?\/\d+/.test(url) || (kind!=='issue' && !row.state && !row.number && 'due_on' in row))
      return {repo,title:label(title,180),due:date(row.due||row.due_on||row.dueOn)}
    check(['issue','pr','pull_request','pull request','pullrequest'].includes(type))
    check(typeof row.number==='number'||(typeof row.number==='string' && /^\d+$/.test(row.number)))
    const number=Number(row.number)
    check(Number.isSafeInteger(number)&&number>0)
    const state=String(row.state).toLowerCase()
    check(['open','closed','reopened','merged'].includes(state),'state')
    const pr=type!=='issue'||!!row.pull_request||row.isPullRequest===true||row.__typename==='PullRequest'||/\/pull\/\d+/.test(url)
    check(pr||state!=='merged','state')
    const m=row.milestone
    const milestone=m==null||m===''?'':label(object(m)?m.title:m,180)
    return {repo,number,title,type:pr?'pr':'issue',state:['open','reopened'].includes(state)?'open':'closed',
      reopened:state==='reopened'||row.reopened===true,milestone,
      milestoneDue:date(m?.due_on||m?.dueOn||row.milestoneDue||row.milestone_due),
      due:date(row.due||row.due_on||row.dueOn),updated:date(row.updated||row.updated_at||row.updatedAt,true)}
  }
  function groups(w){
    const map=new Map()
    const add=(id,due)=>{
      if(!map.has(id))map.set(id,new Set())
      if(due)map.get(id).add(due)
    }
    for(const m of w.milestones)add(group(m),m.due)
    for(const i of latest(w).values())if(i.milestone)add(group(i),i.milestoneDue)
    // Retain references when the last issue has moved to a different milestone.
    for(const i of w.issues)if(i.milestone&&!map.has(group(i)))add(group(i),'')
    check(map.size<=1000,'limit')
    return [...map].map(([id,dates])=>({id,repo:id.split(':')[0],title:id.slice(id.indexOf(':')+1),dates:[...dates].sort()}))
  }
  function latest(w){
    const map=new Map()
    for(const i of w.issues)if(!map.has(key(i))||map.get(key(i)).updated<=i.updated)map.set(key(i),i)
    return map
  }
  function finish(w,t){
    check(w.issues.length+w.milestones.length>0,'empty')
    check(w.issues.length+w.milestones.length<=10000,'limit')
    const ids=groups(w).map(g=>g.id),known=latest(w)
    check(new Set([...w.issues,...w.milestones].map(i=>i.repo)).size<=200,'limit')
    check(object(t))
    function list(values,valid){
      check(Array.isArray(values)&&values.length<=10000&&values.every(v=>typeof v==='string'&&valid(v)),'mapping')
      return [...new Set(values)]
    }
    const selected=list(t.selected??ids,k=>ids.includes(k))
    const include=list(t.include??[...known].filter(([,i])=>!ids.length&&!i.milestone).map(([k])=>k),k=>known.has(k))
    const exclude=list(t.exclude??[],k=>known.has(k))
    const blocked=new Set(exclude)
    check(!include.some(k=>blocked.has(k)),'mapping')
    w.target={name:t.name==null||t.name===''?'':label(t.name,120),due:date(t.due),selected,include,exclude}
    check(size(JSON.stringify(w))<=limit,'limit')
    return w
  }
  function parse(data,fallback=''){
    if(fallback)repository(fallback)
    if(typeof data==='string'){
      check(size(data)<=limit,'limit')
      const text=data.replace(/^\ufeff/,'').trimStart()
      if(/^[\[{]/.test(text)){
        try{data=JSON.parse(text)}catch{throw Error('json')}
      }else data=csv(text)
    }
    const w={issues:[],milestones:[]}
    function put(rows,kind){
      check(Array.isArray(rows))
      check(rows.length+w.issues.length+w.milestones.length<=10000,'limit')
      for(const item of rows){
        const v=normalize(item,fallback,kind)
        if('number' in v)w.issues.push(v)
        else w.milestones.push(v)
      }
    }
    if(Array.isArray(data))put(data)
    else if(object(data) && ('issues' in data||'milestones' in data)){
      fallback=data.repo||fallback
      put(data.issues??[],'issue');put(data.milestones??[],'milestone')
    }else put([data])
    return finish(w,data.target??{})
  }
  function merge(parts,keep=false){
    if(parts.length===1)return parts[0]
    return finish({issues:parts.flatMap(w=>w.issues),milestones:parts.flatMap(w=>w.milestones)},keep?parts[0].target:{})
  }
  function report(w){
    const t=w.target,selected=new Set(t.selected),include=new Set(t.include),exclude=new Set(t.exclude)
    const lanes=new Map(),history=new Map(),dates=new Set(),events=[],inScope=[],out=[],prs=[]
    const lane=repo=>{
      if(!lanes.has(repo))lanes.set(repo,{repo,total:0,closed:0,open:0})
      return lanes.get(repo)
    }
    const catalog=new Map(groups(w).map(g=>[g.id,g]))
    if(t.due)dates.add(t.due)
    for(const id of selected){
      const g=catalog.get(id)
      lane(g.repo)
      for(const d of g.dates)dates.add(d)
    }
    for(const i of w.issues){
      if(!history.has(key(i)))history.set(key(i),new Map())
      if(i.updated)history.get(key(i)).set(i.updated,i.state)
    }
    for(const [k,i] of latest(w)){
      const g=catalog.get(group(i))
      const included=(selected.has(group(i))||include.has(k))&&!exclude.has(k)
      const observations=[...history.get(k)].sort(([a],[b])=>a.localeCompare(b))
      const wasClosed=observations.some(([,state])=>state==='closed')
      const item={...i,key:k,included,deadline:i.due||i.milestoneDue||(g?.dates.length===1?g.dates[0]:'')||t.due,
        reopened:i.state==='open'&&(i.reopened||wasClosed)}
      if(i.type==='pr'){prs.push(item);continue}
      if(!included){out.push(item);continue}
      if(g)for(const d of g.dates)dates.add(d)
      const l=lane(i.repo)
      l.total++;l[i.state]++
      inScope.push(item)
      for(let j=1;j<observations.length;j++){
        const [time,to]=observations[j]
        if(to!==observations[j-1][1])events.push({key:k,time,to})
      }
    }
    const total=inScope.length,gaps=inScope.filter(i=>i.state==='open'),closed=total-gaps.length
    const hasIssues=history.size>prs.length
    return {hasIssues,trend:trend(events),target:t.name,due:t.due,total,closed,open:gaps.length,percent:total?Math.min(gaps.length?99:100,Math.round(100*closed/total)):null,
      duplicates:w.issues.length-history.size,dates:[...dates].sort(),conflict:dates.size>1,
      repos:[...lanes.values()],gaps,done:inScope.filter(i=>i.state==='closed'),prs,out,
      events:events.sort((a,b)=>b.time.localeCompare(a.time))}
  }
  function trend(events){
    const days=new Map()
    for(const e of events){
      const day=e.time.slice(0,10)
      if(!days.has(day))days.set(day,{day,closed:0,reopened:0,net:0})
      const d=days.get(day)
      if(e.to==='closed'){d.closed++;d.net--}
      else{d.reopened++;d.net++}
    }
    return [...days.values()].sort((a,b)=>b.day.localeCompare(a.day))
  }
  function markdown(r,lang='en'){
    const t=(a,b)=>lang==='zh-CN'?b:a
    const esc=s=>s.replace(/\s+/g,' ').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\\\x60*_[\]#|~!]/g,'\\$&')
    const lines=['# '+(esc(r.target)||t('Release','发布目标')),'',
      t('Target date','目标日期')+' · '+(r.due||'—'),
      t('Closed','已关闭')+' '+r.closed+'/'+r.total+' · '+t('Remaining','未结')+' '+r.open,
      t('Outside scope','范围外')+' '+r.out.length+' · '+t('Separate PRs','单列 PR')+' '+r.prs.length,'']
    if(!r.hasIssues)lines.push(t('No issue records supplied. Progress is unknown.','未提供议题明细，无法判断进度。'),'')
    if(r.conflict)lines.push(t('Dates differ','日期不一致')+' · '+r.dates.join(', '),'')
    for(const l of r.repos)lines.push('- '+esc(l.repo)+' · '+l.open+' '+t('remaining','项未结')+' · '+l.closed+'/'+l.total+' '+t('closed','已关闭'))
    lines.push('','## '+t('Remaining issues','未结议题'),'')
    for(const i of r.gaps)lines.push('- [ ] '+esc(i.key)+' '+esc(i.title)+' · '+(esc(i.milestone)||t('Unassigned','未分配'))+' · '+(i.deadline||'—')+(i.reopened?t(' · Reopened',' · 已重开'):''))
    return lines.join('\n')+'\n'
  }
  return {parse,trend,groups,merge,report,markdown,group,repository,limit}
})()
if(typeof module==='object')module.exports=Tamarack
