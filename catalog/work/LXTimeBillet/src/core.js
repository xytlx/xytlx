'use strict'
const Ledger = (() => {
  const tasks = s => s.projects.flatMap(p => p.tasks)
  const task = (s,id) => tasks(s).find(t => t.id === id)
  const active = t => t.logs.at(-1)?.[1] === null
  const running = s => tasks(s).find(active)
  const seconds = (t,now) => t.logs.reduce((n,[a,b]) => n + Math.max(0,(b ?? now)-a),0)
  function total(p,now) {
    const plan = p.tasks.reduce((n,t) => n + t.minutes*60,0)
    const actual = p.tasks.reduce((n,t) => n + seconds(t,now),0)
    return {plan,actual,delta:actual-plan}
  }
  function hms(n) {
    return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0')).join(':')
  }
  const signed = n => (n<0?'−':n>0?'+':'') + hms(Math.abs(n))
  function requireValid(ok,code='invalid') {
    if (!ok) throw new Error(code)
  }
  // Rebuild trust at every persistence boundary, including imported JSON.
  function check(s,now) {
    const ids = new Set(), work = [], examples = []
    let open = 0
    function shape(o,keys) {
      requireValid(o && typeof o === 'object' && !Array.isArray(o) &&
        Object.keys(o).sort().join(' ') === keys && keys.split(' ').every(k => Object.hasOwn(o,k)))
    }
    function named(o,keys) {
      shape(o,keys)
      requireValid(typeof o.id==='string' && /^[\w-]{1,60}$/.test(o.id) && !ids.has(o.id))
      ids.add(o.id)
      requireValid(typeof o.name==='string' && o.name.trim() && o.name.length<=100 && !/[\x00-\x1f]/.test(o.name),'badName')
    }
    shape(s,'projects rev version')
    requireValid(s.version===1 && Number.isSafeInteger(s.rev) && s.rev>=0 && Array.isArray(s.projects))
    for (const p of s.projects) {
      named(p,'id name tasks')
      requireValid(Array.isArray(p.tasks))
      for (const t of p.tasks) {
        named(t,'id logs minutes name')
        requireValid(Number.isInteger(t.minutes) && t.minutes>=1 && t.minutes<=600000,'badPlan')
        requireValid(Array.isArray(t.logs))
        let last=0
        for (const pair of t.logs) {
          requireValid(Array.isArray(pair) && pair.length===2)
          const [start,end]=pair
          requireValid(Number.isSafeInteger(start) && start>=0 &&
            (end===null || (Number.isSafeInteger(end) && end>start)),'badRange')
          requireValid(start<=now && (end===null || end<=now),'clock')
          requireValid(start>=last,'overlap')
          last=end ?? Infinity
          if (end===null) requireValid(++open<=1,'overlap')
          const group=example(p)?examples:work
          group.push(pair)
        }
      }
    }
    for(const spans of [work,examples]) {
      spans.sort((a,b)=>a[0]-b[0])
      for(let i=1;i<spans.length;i++) requireValid(spans[i][0]>=(spans[i-1][1] ?? Infinity),'overlap')
    }
    return s
  }
  function update(s,rev,now,edit) {
    requireValid(s.rev===rev,'stale')
    const next=structuredClone(s)
    edit(next)
    next.rev=s.rev+1
    return check(next,now)
  }
  function timer(s,id,action,now) {
    const current=running(s)
    const next=task(s,id)
    requireValid(next && (action==='start' || action==='pause'))
    if (action==='pause' ? current!==next : current===next) return
    if (current) {
      const log=current.logs.at(-1)
      requireValid(now>=log[0],'clock')
      if (now===log[0]) current.logs.pop()
      else log[1]=now
    }
    if (action==='start') next.logs.push([now,null])
  }
  function snapshot(s,now) {
    const copy=structuredClone(s)
    const current=running(copy)
    if(current) timer(copy,current.id,'pause',now)
    return check(copy,now)
  }
  function csv(p,now,header,detail) {
    function cell(value) {
      if (typeof value==='number') return String(value)
      const safe=/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value) ? "'"+value : value
      return '"'+safe.replaceAll('"','""')+'"'
    }
    const iso=n=>new Date(n*1000).toISOString()
    const lines=[header]
    for(const t of p.tasks) {
      const base=[p.name,t.name]
      const actual=seconds(t,now), plan=t.minutes*60
      const rows=detail ? t.logs.map(([a,b])=>[...base,iso(a),iso(b ?? now),Math.max(0,(b ?? now)-a),b===null?1:0])
        : [[...base,plan,actual,actual-plan,hms(plan),hms(actual),t.logs.length]]
      for(const row of rows) lines.push(row.map(cell).join(','))
    }
    return '\uFEFF'+lines.join('\r\n')+'\r\n'
  }
  function sample(now) {
    const day=Math.floor(now/86400)*86400-86400
    const rows=[
      ['Outline chapters',45,[1650,720]],
      ['Draw route maps',120,[3420,1985]],
      ['Edit field notes',60,[4050]],
      ['Page layout',90,[1920]],
      ['Final proof',45,[]]
    ]
    let cursor=day+8*3600
    const items=rows.map(([name,minutes,times],i)=>({
      name,minutes,id:'guide'+i,logs:times.map(duration=>{
        const start=cursor
        cursor+=duration+600
        return [start,start+duration]
      })
    }))
    return {version:1,rev:0,projects:[{name:'Coastal field guide',id:'guide',tasks:items}]}
  }
  const example=p=>p.id==='guide' || p.id.startsWith('example-')
  return {example,task,active,running,seconds,total,hms,signed,check,update,timer,snapshot,csv,sample}
})()
if (typeof module!=='undefined') module.exports=Ledger
