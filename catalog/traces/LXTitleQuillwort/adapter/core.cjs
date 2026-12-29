'use strict'
// The browser and the stdio service run the same pure operations.
const TQ = (() => {
  const format = 'LXTitleQuillwort/1'
  const colors = ['ink','blue','violet','cyan','green']
  const modes = ['source','manual','rule']
  const bytes = text => new TextEncoder().encode(text).length
  function check(ok, code='invalid') { if (!ok) throw new Error(code) }
  function object(v) { return v !== null && typeof v==='object' && !Array.isArray(v) }
  function fields(value, allowed) {
    check(object(value) && Object.keys(value).every(key=>allowed.includes(key)))
  }
  function str(value, max=200, empty=false) {
    check(typeof value==='string' && value.length<=max && (empty||value.trim()) &&
      !/[\u0000-\u001f\u007f]/.test(value) && value.isWellFormed(),'field')
    return value
  }
  function idOf(id) {
    check(typeof id==='string' && id && id.trim()===id,'identity')
    return str(id,160)
  }
  function colorOf(v) { check(colors.includes(v)); return v }
  function list(items) {
    check(Array.isArray(items) && items.length<=32,'labels')
    return [...new Set(items.map(x=>str(x)))]
  }
  const union=(a,b)=>list([...new Set([...a,...b])])
  const fold=s=>s.normalize('NFKC').trim().toLowerCase()
  const snapshot=sessions=>({format,sessions})
  function unpack(data) {
    if (Array.isArray(data)) return data
    check(object(data))
    if (Object.hasOwn(data,'format')) check(data.format===format,'version')
    if (Object.hasOwn(data,'sessions')) {
      check(Array.isArray(data.sessions))
      return data.sessions
    }
    check(!Object.hasOwn(data,'format'))
    return [data]
  }
  function parse(text) {
    check(typeof text==='string' && bytes(text)<=8388608,'limit')
    let data
    try { data=JSON.parse(text.trim()) }
    catch {
      try { data=text.trim().split(/\r?\n/).filter(s=>s.trim()).map(s=>JSON.parse(s)) }
      catch { throw new Error('syntax') }
    }
    let rows=unpack(data)
    check(rows.length<=50000,'limit')
    // Never promote an event or message ID to a session ID.
    if (rows.some(r=>r?.type==='session_meta')) {
      rows=rows.filter(r=>r?.type==='session_meta').map(r=>({id:r.payload?.id,title:r.payload?.title}))
    } else {
      rows=rows.map(r=>{
        check(object(r))
        const keys=['sessionId','session_id','conversationId','conversation_id'].filter(k=>k in r)
        if (keys.length) {
          const id=idOf(r[keys[0]])
          check(keys.every(k=>r[k]===id),'identity')
          const meta={id,title:r.customTitle??r.title,project:r.project}
          // Keep assistant/tool names out of the session title when processing events.
          if (!('role' in r || 'type' in r || 'message' in r)) {
            Object.assign(meta,{name:r.name,aliases:r.aliases,color:r.color})
          }
          return meta
        }
        check(!('type' in r) && !('role' in r),'identity')
        return r
      })
    }
    check(rows.length>0,'empty')
    return rows
  }
  function record(r) {
    check(object(r))
    const id=idOf(r.id)
    const source=str(r.source??r.title??id)
    const mode=r.mode===undefined?(r.name===undefined?'source':'manual'):r.mode
    check(modes.includes(mode))
    if (mode!=='source') str(r.name)
    return {id,source,project:str(r.project??'',120,true),name:mode==='source'?source:r.name,
      mode,color:colorOf(r.color??'ink'),aliases:list(r.aliases??[]),
      pending:list(r.pending??[]),dismissed:list(r.dismissed??[])}
  }
  function combine(a,r) {
    const b=record(r)
    if (!a) return b
    if (r.title!=null || r.source!=null) a.source=b.source
    if (r.project!=null) a.project=b.project
    if (a.color==='ink') a.color=b.color
    a.aliases=union(a.aliases,b.aliases)
    // Current manual decisions outrank imported choices. Keep competing titles for review.
    const incoming=[...b.pending]
    if (b.mode==='manual' && a.mode==='manual') incoming.push(b.name)
    else if (a.mode==='source' && b.mode!=='source' || a.mode==='rule' && b.mode==='manual') {
      a.name=b.name
      a.mode=b.mode
    } else if (a.mode==='source') a.name=a.source
    a.pending=union(a.pending,incoming.filter(n=>n!==a.name&&!a.dismissed.includes(n)))
    return a
  }
  function search(rows,q) {
    const key=fold(q)
    return key ? rows.filter(r=>[r.name,r.source,r.id,r.project,...r.aliases,...r.pending]
      .some(s=>fold(s).includes(key))) : rows
  }
  function conflicts(rows) {
    const owners=new Map(), result=new Set()
    for(const r of rows) {
      if (r.pending.length) result.add(r.id)
      for (const item of [r.name,...r.aliases]) {
        const key=fold(item), prev=owners.get(key)
        if (prev && prev!==r.id) { result.add(prev); result.add(r.id) }
        owners.set(key,r.id)
      }
    }
    return result
  }
  function update(base, {sessions=[],edits=[],rule}={}) {
    check(Array.isArray(sessions)&&sessions.length<=5000&&Array.isArray(edits)&&edits.length<=5000,'limit')
    const map=new Map(base.map(r=>[r.id,{...r}]))
    for (const r of sessions) {
      const entry=combine(map.get(r?.id),r)
      map.set(entry.id,entry)
      check(map.size<=5000,'limit')
    }
    for (const edit of edits) {
      fields(edit,['id','name','aliases','color'])
      const r=map.get(idOf(edit.id))
      check(r && Object.keys(edit).length>1,'identity')
      if ('name' in edit) {
        str(edit.name,200,true)
        const name=edit.name.trim()
        if(r.pending.length) {
          r.dismissed=union(r.dismissed,[r.name,...r.pending].filter(n=>n!==name))
          r.pending=[]
        }
        r.mode=name?'manual':'source'
        r.name=name||r.source
      }
      if ('aliases' in edit) r.aliases=list(edit.aliases)
      if ('color' in edit) r.color=colorOf(edit.color)
    }
    let skipped=0
    if (rule!==undefined) {
      fields(rule,['ids','template','contains','color'])
      const template=str(rule.template)
      check(!/[{}]/.test(template.replace(/\{(title|project|id|n)\}/g,'')),'pattern')
      if ('color' in rule) colorOf(rule.color)
      if ('ids' in rule) check(Array.isArray(rule.ids)&&rule.ids.length>0&&rule.ids.length<=5000&&
        rule.ids.every(id=>map.has(idOf(id))),'identity')
      const scope=rule.ids && new Set(rule.ids)
      const contains=fold(str(rule.contains===undefined?'':rule.contains,200,true))
      let n=0
      for (const r of map.values()) {
        if(scope&&!scope.has(r.id)) continue
        if(contains && ![r.project,r.source].some(s=>fold(s).includes(contains))) continue
        if (r.mode==='manual') { skipped++; continue }
        const values={title:r.source,project:r.project,id:r.id,n:String(++n).padStart(2,'0')}
        r.name=str(template.replace(/\{(\w+)\}/g,(_,k)=>values[k]).trim())
        r.mode='rule'
        if (rule.color) r.color=rule.color
      }
    }
    const result=[...map.values()]
    check(bytes(JSON.stringify(snapshot(result)))<=1572864,'limit')
    return {sessions:result,skipped}
  }
  return {format,colors,modes,parse,search,update,snapshot,conflicts,check,fields,bytes,str,idOf}
})()
if(typeof module!=='undefined') module.exports=TQ
