'use strict'
// One parser for the desktop page, pipe and explicit MCP continuation.
const Segment = (() => {
  const MAX = 8192
  const ensure = ok => { if (!ok) throw new RangeError('input') }
  const str = (s,n) => typeof s === 'string' && s.length <= n && !s.includes('\0')
  const keys = (o,k) => o && typeof o === 'object' && !Array.isArray(o) &&
    Object.keys(o).sort().join(' ') === k.split(' ').sort().join(' ') &&
    k.split(' ').every(p=>Object.hasOwn(o,p))
  const fresh = () => ({lines:0, warnings:0, errors:0, jobs:[], active:'', tail:'',
    recent:[], context:[], first:0})
  const integer = x => Number.isSafeInteger(x) && x >= 0
  function validEvent(x) {
    return keys(x,'line time job step group level raw text') && integer(x.line) &&
      str(x.time,64) && str(x.job,160) && str(x.step,160) && str(x.group,1301) &&
      ['info','warning','error','job','step','group','end'].includes(x.level) &&
      str(x.raw,MAX) && str(x.text,MAX)
  }
  // JSON escapes survive decoding. Never emit runner directives literally, even mid-line.
  function wire(x) {
    return JSON.stringify(x).replace(/::/g,'\\u003a\\u003a').replace(/##/g,'\\u0023\\u0023')
      .replace(/[\u0085\u2028\u2029]/g, c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
  }
  function pack(s) {
    const result=wire(s)
    ensure(result.length <= 1000000)
    return result
  }
  function restore(encoded) {
    ensure(str(encoded,1000000))
    const s=JSON.parse(encoded)
    ensure(keys(s,'lines warnings errors jobs active tail recent context first'))
    ensure([s.lines,s.warnings,s.errors,s.first].every(integer) && s.lines<=Number.MAX_SAFE_INTEGER-50000 &&
      s.warnings+s.errors<=s.lines && s.first<=s.lines && !!s.first===!!(s.errors+s.warnings))
    ensure(str(s.tail,MAX+1) && !s.tail.includes('\n') && str(s.active,160))
    ensure(Array.isArray(s.jobs) && s.jobs.length<=64 && s.jobs.every(j=>keys(j,'name step groups') &&
      str(j.name,160) && str(j.step,160) && Array.isArray(j.groups) &&
      j.groups.length<=8 && j.groups.every(g=>str(g,160))))
    ensure(new Set(s.jobs.map(j=>j.name)).size===s.jobs.length &&
      (s.lines ? s.jobs.some(j=>j.name===s.active) : !s.active && !s.jobs.length))
    ensure(Array.isArray(s.recent) && s.recent.length===Math.min(s.lines,2) &&
      s.recent.every((e,i)=>validEvent(e) && e.line===s.lines-s.recent.length+i+1))
    const lo=Math.max(1,s.first-2)
    ensure(Array.isArray(s.context) && s.context.length===(s.first?Math.min(s.lines,s.first+2)-lo+1:0)
      && s.context.every((e,i)=>validEvent(e) && e.line===lo+i &&
      (e.line!==s.first || ['warning','error'].includes(e.level))))
    return s
  }
  const stamp = /^(?:\[)?((?:\d{4}-\d\d-\d\d[T ])?\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)?)\]?\s+/
  function record(raw,s) {
    ensure(str(raw,MAX))
    let text=raw.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g,'').trimStart()
    let time='', name=s.active, step, level='info'
    function readTime() {
      const match=stamp.exec(text)
      if (match) { time=match[1]; text=text.slice(match[0].length) }
    }
    readTime()
    // Explicit job/step labels or the three fields of a tab-delimited job log.
    const tabs=/^([^\t]+)\t([^\t]+)\t\s*(.*)$/.exec(text)
    if(tabs) {
      name=tabs[1].trim()
      step=tabs[2].trim()
      text=tabs[3]
    } else {
      for(let i=0;i<2;i++){
        const tag=/^\[(job|step)(?:[:=]|\s[:=]?)([^\]]+)\]\s*/i.exec(text)
        if(!tag) break
        if(tag[1].toLowerCase()==='job') name=tag[2].trim()
        else step=tag[2].trim()
        text=text.slice(tag[0].length)
      }
    }
    if(!time) readTime()
    const header=/^(?:##\[|::)?(job|step)(?:\]|::|\s*[:=])\s*(.+)$/i.exec(text)
    if(header) {
      level=header[1].toLowerCase()
      if(level==='job') { name=header[2].trim(); step='' }
      else step=header[2].trim()
      text=header[2].trim()
    }
    ensure(str(name,160) && (step===undefined || str(step,160)))
    let j=s.jobs.find(x=>x.name===name)
    if(!j) {
      ensure(s.jobs.length<64)
      j={name,step:'',groups:[]}
      s.jobs.push(j)
    }
    s.active=name
    if(step!==undefined) {
      if(step!==j.step || header) j.groups=[]
      j.step=step
    }
    const group=/^(?:##\[(group|endgroup)\]|::(group|endgroup)::)\s*(.*)$/i.exec(text)
    if(!header && group) {
      level=(group[1]||group[2]).toLowerCase()==='group'?'group':'end'
      text=group[3].trim()
      if(level==='group') {
        ensure(j.groups.length<8 && str(text,160))
        j.groups.push(text)
      }
    } else if(!header) {
      const annotation=/^(?:##\[(warning|error)\]|::(warning|error)(?: [^:]*)?::)\s*/i.exec(text)
      if(annotation) {
        level=(annotation[1]||annotation[2]).toLowerCase()
        text=text.slice(annotation[0].length)
      } else if(/^(?:\[?(?:error|fatal|fail(?:ed|ure)?)\b|错误|失败|致命|build failed\b|process completed with exit code [1-9])|:\s+(?:fatal )?error\b/i.test(text)) level='error'
      else if(/^(?:\[?warn(?:ing)?\b|警告)|:\s+warning\b/i.test(text)) level='warning'
    }
    const e={line:++s.lines,time,job:name,step:j.step,group:j.groups.join(' / '),level,raw,text}
    if(level==='end') j.groups.pop()
    if(level==='warning' || level==='error') {
      if(level==='error') s.errors++
      else s.warnings++
      if(!s.first) { s.first=e.line; s.context=s.recent.slice() }
    }
    if(s.first && e.line<=s.first+2) s.context.push(e)
    s.recent.push(e)
    if(s.recent.length>2) s.recent.shift()
    return e
  }
  function feed(chunk, state, final=false, maxLines=Infinity) {
    const s=state?structuredClone(state):fresh()
    ensure(typeof chunk==='string' && !chunk.includes('\0') && typeof final==='boolean')
    const text=s.tail+chunk, events=[]
    let pos=0
    function add(line) {
      ensure(events.length<maxLines)
      events.push(record(line.replace(/\r$/,''),s))
    }
    for(let end=text.indexOf('\n');end>=0;end=text.indexOf('\n',pos)){
      add(text.slice(pos,end))
      pos=end+1
    }
    s.tail=text.slice(pos)
    if(final && s.tail) { add(s.tail); s.tail='' }
    ensure(s.tail.length<=MAX || (s.tail.length===MAX+1 && s.tail.endsWith('\r')))
    const summary={lines:s.lines,warnings:s.warnings,errors:s.errors,
      first:s.context.find(e=>e.line===s.first)||null,context:s.context}
    return {events,state:s,summary}
  }
  return {feed,wire,restore,pack}
})()
if(typeof module!=='undefined') module.exports=Segment
