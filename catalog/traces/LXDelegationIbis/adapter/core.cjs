'use strict'
// One engine for the offline document and the stdio adapter.
const Ibis = (() => {
  const labels = {
    audit:['Delegation audit','委派审计'], by:['Delegated by','委派人'], agent:['Assignee','执行人'],
    task:['Original task','原始任务'], result:['Return evidence','返回证据'], parent:['Parent ID','父任务 ID'],
    returned:['Returned','已返回'], noReturn:['No return','未见返回'], noEvidence:['No result text','缺少返回正文'],
    orphan:['Orphan','孤立记录'], missingParent:['Missing parent','父项缺失'], duplicate:['Repeated assignment','重复分配'],
    cycle:['Cycle','循环引用'], noTask:['No task text','缺少任务正文'], opaque:['Unreadable or protected','不可读或受保护'],
    syntax:['Invalid JSON','JSON 格式错误'], unknown:['Unsupported event','不支持的事件'], invalid:['Invalid fields','字段无效'],
    long:['Line exceeds 64 KiB','行长度超过 64 KiB'], gaps:['Skipped lines','跳过的行'], depth:['Level','层级'],
    updates:['Follow-up','后续消息'], total:['Tasks','任务'], evidence:['Source lines','来源行'],
    empty:['Enter JSONL events first.','请先输入 JSONL 事件。'], size:['Input exceeds 2 MiB or 10,000 lines. Split the export.','输入超过 2 MiB 或 10,000 行，请分批导入。'],
    note:['Only recorded events are shown. Missing returns do not establish failure.','仅列出记录中的事件。未见返回不能证明任务失败。']
  }
  const label=(key,lang)=>labels[key][lang==='zh-CN'?1:0]
  const types = new Map([
    ['root','root'],['delegate','delegate'],['spawn','delegate'],['spawn_agent','delegate'],
    ['followup','update'],['followup_task','update'],['send_message','update'],
    ['return','return'],['complete','return'],['completed','return'],['completion','return']
  ])
  const str = x => typeof x==='string' && x.trim() ? x : null
  const validId = x => str(x) && x.length<=160 && !/[\u0000-\u001f\u007f]/.test(x)
  // A protected marker anywhere makes the entire physical line ineligible.
  function opaque(row) {
    const stack=[row]
    while(stack.length) {
      const o=stack.pop()
      if(!o || typeof o!=='object') continue
      for(const [k,v] of Object.entries(o)){
        if(/encrypt|cipher|opaque|unreadable|redacted|protected/i.test(k) && v!==false && !(Array.isArray(v)&&!v.length)) return true
        if(/^(type|visibility|status|encoding|format|kind)$/i.test(k) && typeof v==='string' && /encrypt|cipher|opaque|unreadable|redacted|protected/i.test(v)) return true
        if(typeof v==='string' && /^\s*(?:\[(?:encrypted|redacted|unreadable)\]|(?:encrypted|ciphertext):)/i.test(v)) return true
        if(v && typeof v==='object') stack.push(v)
      }
    }
    return false
  }
  function audit(text) {
    if(typeof text!=='string') throw Error('empty')
    const enc=new TextEncoder()
    if(text.length>2097152 || enc.encode(text).length>2097152) throw Error('size')
    const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/)
    if(lines.at(-1)==='') lines.pop()
    if(lines.length>10000) throw Error('size')
    if(!text.trim()) throw Error('empty')
    const gaps=[], index=new Map()
    let accepted=0
    lines.forEach((raw,i)=>{
      const line=i+1, skip=reason=>gaps.push({line,reason})
      if(!raw.trim()) return
      if(enc.encode(raw).length>65536) return skip('long')
      let e
      try { e=JSON.parse(raw) } catch { return skip('syntax') }
      if(!e || typeof e!=='object'||Array.isArray(e)) return skip('invalid')
      if(opaque(e)) return skip('opaque')
      const kind=types.get(e.type)
      if(!kind) return skip('unknown')
      const ids=[e.id,e.task_id,e.child_id].filter(v=>v!==undefined)
      const id=ids[0], parent=e.parent===undefined?e.parent_id:e.parent
      if(!validId(id) || ids.some(x=>x!==id) || (parent!=null && !validId(parent)) ||
         (e.parent_id!==undefined && e.parent_id!==parent) || (kind==='root' && parent!=null)) return skip('invalid')
      for(const key of ['by','delegator','agent','task','message','result','evidence']){
        if(e[key]!=null && typeof e[key]!=='string') return skip('invalid')
      }
      const conflicting=(...values)=>new Set(values.filter(x=>x!=null)).size>1
      if(conflicting(e.by,e.delegator) ||
         (kind==='return' && conflicting(e.result,e.evidence,e.message)) ||
         ((kind==='root'||kind==='delegate') && conflicting(e.task,e.message)))return skip('invalid')
      if(!index.has(id)) index.set(id,{id,assignments:[],updates:[],returns:[],flags:[],first:line})
      const n=index.get(id)
      const by=str(e.by??e.delegator), agent=str(e.agent)
      if(kind==='return') n.returns.push({line,result:str(e.result??e.evidence??e.message),agent})
      else if(kind==='update') n.updates.push({line,by,message:str(e.message),agent})
      else n.assignments.push({line,kind,parent:parent??null,by,agent,task:str(e.task??e.message)})
      accepted++
    })
    const links=new Map()
    for(const n of index.values()){
      const one=n.assignments.length===1?n.assignments[0]:null
      Object.assign(n,{line:one?.line??n.first,agent:one?.agent??null,task:one?.task??null,parent:one?.parent??null,by:one?.by??null})
      const flags=n.flags
      if(n.assignments.length>1) flags.push('duplicate')
      else if(!one || (one.kind!=='root' && !one.parent)) flags.push('orphan')
      else if(one.parent){
        const p=index.get(one.parent)
        if(!p?.assignments.length) flags.push('missingParent')
        else if(p.assignments.length>1) flags.push('duplicateParent')
        else links.set(n.id,p.id)
      }
      if(one && !n.task) flags.push('noTask')
      if(!n.returns.length) flags.push('noReturn')
      if(n.returns.some(r=>!r.result)) flags.push('noEvidence')
    }
    // Remove only cyclic edges from the display forest. The original edges stay in assignments.
    const visited=new Set()
    for(const n of index.values()){
      const path=[], active=new Map()
      let k=n.id
      while(k!==undefined && !visited.has(k)){
        if(active.has(k)){
          for(const member of path.slice(active.get(k))){
            index.get(member).flags.push('cycle')
            links.delete(member)
          }
          break
        }
        active.set(k,path.length);path.push(k);k=links.get(k)
      }
      for(const id of path) visited.add(id)
    }
    const groups=new Map()
    for(const n of index.values()){
      const p=links.get(n.id)
      if(!groups.has(p)) groups.set(p,[])
      groups.get(p).push(n)
    }
    const nodes=[], queue=(groups.get(undefined)||[]).map(n=>[n,0]).reverse()
    let levels=0
    while(queue.length){
      const [n,depth]=queue.pop()
      n.depth=depth;levels=Math.max(levels,depth+1)
      nodes.push(n)
      const children=groups.get(n.id)||[]
      for(let i=children.length-1;i>=0;i--) queue.push([children[i],depth+1])
    }
    return {summary:{lines:lines.length,accepted,total:nodes.length,levels,
      returned:nodes.filter(n=>n.returns.length).length,
      noReturn:nodes.filter(n=>n.flags.includes('noReturn')).length,
      flagged:nodes.filter(n=>n.flags.length).length,skipped:gaps.length},nodes,gaps}
  }
  labels.duplicateParent=['Ambiguous parent','父项不唯一']
  function report(data,lang='en'){
    const t=k=>label(k,lang), q=x=>x===null?'—':JSON.stringify(x)
    const s=data.summary
    const out=[t('audit'),t('note'),t('total')+' '+s.total+' | '+t('returned')+' '+s.returned+' | '+t('noReturn')+' '+s.noReturn+' | '+t('gaps')+' '+s.skipped]
    for(const n of data.nodes){
      const pad='  '.repeat(Math.min(n.depth,12))
      const put=x=>out.push(pad+x)
      put('['+t('depth')+' '+(n.depth+1)+'] '+q(n.id)+'  '+n.flags.map(t).join(' · '))
      for(const a of n.assignments){
        put('  L'+a.line+'  '+t('parent')+' '+q(a.parent)+' | '+t('by')+' '+q(a.by)+' | '+t('agent')+' '+q(a.agent))
        put('  '+t('task')+' '+q(a.task))
      }
      for(const a of n.updates) put('  L'+a.line+'  '+t('updates')+' '+q(a.by)+' → '+q(a.agent)+' '+q(a.message))
      for(const r of n.returns) put('  L'+r.line+'  '+t('result')+' '+q(r.agent)+' '+q(r.result))
    }
    if(data.gaps.length) out.push('',t('gaps'),...data.gaps.map(g=>'L'+g.line+'  '+t(g.reason)))
    return out.join('\n')+'\n'
  }
  return {audit,report,label,labels}
})()
if(typeof module!=='undefined') module.exports=Ibis
