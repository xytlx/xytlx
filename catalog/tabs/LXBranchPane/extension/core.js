'use strict'
// Store observed relationships separately from view edits. Neither is a browsing history.
const Branch = (() => {
  const valid = id => Number.isSafeInteger(id) && id >= 0
  const check = ok => { if (!ok) throw Error('invalid') }
  function caption(s) {
    const value=String(s||'')
    if(/^\s*(?:data|javascript|about|blob|chrome|edge|file):/i.test(value))return ''
    return value.replace(/\b(?:https?|file|ftp):\/\/[^\s]+/gi, u=>{
      try { return new URL(u).hostname } catch { return '' }
    }).replace(/(?:\?\S+=|[?#]\S*=\S*|(?<=\S)[?#](?=\S)).*$/,'').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,512)
  }
  function hostOnly(h) {
    if (h==='') return true
    if (typeof h!=='string'||h.length>253||!/^[\w.[\]:-]+$/.test(h)) return false
    try {return new URL('https://'+h+'/').hostname===h} catch {return false}
  }
  // Mark every member of a loop. An edge leading into a loop can still be valid.
  function loops(nodes,key) {
    const done=new Set(), bad=new Set()
    for(const start of nodes.keys()){
      let id=start
      const seen=new Set()
      while(id!=null && !done.has(id)){
        if(seen.has(id)){
          const first=id
          do {bad.add(id);id=nodes.get(id)[key]} while(id!==first)
          break
        }
        seen.add(id)
        id=nodes.get(id)[key]
      }
      for(const x of seen) done.add(x)
    }
    return bad
  }
  function normalize(records) {
    const nodes=new Map()
    for(const a of records){
      check(valid(a.id)&&!nodes.has(a.id))
      nodes.set(a.id,a)
    }
    for(const a of records) if(a.parent!==null&&!nodes.has(a.parent)){
      a.parent=null
      a.status='missing'
    }
    for(const id of loops(nodes,'parent')) Object.assign(nodes.get(id),{parent:null,status:'cycle'})
    return records
  }
  function observe(tabs,windowId,self,previous=[],closed=new Set()){
    const old=new Map(previous.map(n=>[n.id,n]))
    const local=tabs.filter(t=>t.windowId===windowId&&valid(t.id)&&t.id!==self)
    const ids=new Set(local.map(t=>t.id))
    return normalize(local.map(t=>{
      let host=''
      try {
        const u=new URL(t.url||t.pendingUrl)
        if(/^https?:$/.test(u.protocol)&&hostOnly(u.hostname)) host=u.hostname
      }catch{}
      const prior=old.get(t.id)
      const parent=valid(t.openerTabId)?t.openerTabId:null
      let status=parent==null?'unknown':'linked'
      if(parent==null&&prior){
        if(prior.parent!==null&&!ids.has(prior.parent)) status=closed.has(prior.parent)?'closed':'missing'
        else if(['closed','missing'].includes(prior.status)) status=prior.status
      }
      const item={id:t.id,title:host?caption(t.title):'',host,restricted:!host,parent,status}
      if(parent!==null&&prior&&(prior.parent===parent?prior.reassigned:closed.has(prior.parent))){
        item.reassigned=true
      }
      return item
    }))
  }
  function tree(records,manual=new Map()){
    const nodes=new Map(),roots=[],rows=[]
    for(const n of records) nodes.set(n.id,{...n,ordinal:nodes.size+1,up:manual.has(n.id)?manual.get(n.id):n.parent,children:[],count:0})
    for(const [id,p] of manual) check(nodes.has(id)&&(p===null||nodes.has(p)))
    check(!loops(nodes,'up').size)
    for(const n of nodes.values()) (n.up==null?roots:nodes.get(n.up).children).push(n)
    const stack=roots.slice().reverse()
    while(stack.length){
      const n=stack.pop()
      n.depth=n.up==null?0:nodes.get(n.up).depth+1
      rows.push(n)
      for(let i=n.children.length-1;i>=0;i--)stack.push(n.children[i])
    }
    for(let i=rows.length-1;i>=0;i--){
      const n=rows[i]
      if(n.up!=null) nodes.get(n.up).count+=1+n.count
    }
    return {nodes,roots,rows}
  }
  function path(t,id){
    const out=[]
    for(let x=t.nodes.get(id);x;x=t.nodes.get(x.up))out.push(x)
    return out.reverse()
  }
  function visible(t,folded,query){
    const q=query.trim().toLowerCase()
    if(q){
      const found=new Set()
      for(const n of t.rows) if(n.title.toLowerCase().includes(q)){
        for(let x=n;x&&!found.has(x.id);x=t.nodes.get(x.up)) found.add(x.id)
      }
      return t.rows.filter(n=>found.has(n.id))
    }
    const out=[]
    for(let i=0;i<t.rows.length;i++){
      const n=t.rows[i]
      out.push(n)
      if(folded.has(n.id))i+=n.count
    }
    return out
  }
  const maxBytes=16*1024*1024
  function save(records,manual,folded,selected,titles){
    const ids=new Map(records.map((x,i)=>[x.id,i+1]))
    const ref=id=>ids.get(id)??null
    const tabs=records.map(x=>{
      const n={id:ref(x.id),host:x.host,title:titles?x.title:'',restricted:x.restricted,parent:ref(x.parent),status:x.status}
      if(x.reassigned&&x.parent!==null)n.reassigned=true
      if(manual.has(x.id)) n.view=ref(manual.get(x.id))
      return n
    })
    const raw=JSON.stringify({format:'LXBranchPane',version:1,tabs,folded:[...folded].filter(x=>ids.has(x)).map(ref),selected:ref(selected)},null,2)
    check(tabs.length<=10000 && new TextEncoder().encode(raw).length<=maxBytes)
    return raw
  }
  function read(raw){
    check(typeof raw==='string'&&new TextEncoder().encode(raw).length<=maxBytes)
    const s=JSON.parse(raw)
    check(s?.format==='LXBranchPane'&&s.version===1&&Array.isArray(s.tabs)&&s.tabs.length<=10000)
    const manual=new Map()
    const records=normalize(s.tabs.map(x=>{
      check(x&&valid(x.id)&&typeof x.title==='string'&&x.title.length<=512&&hostOnly(x.host))
      check(typeof x.restricted==='boolean'&&x.restricted===!x.host)
      check(x.parent===null||valid(x.parent))
      check(x.parent!==null?x.status==='linked':['cycle','closed','unknown','missing'].includes(x.status))
      if(Object.hasOwn(x,'view'))manual.set(x.id,x.view)
      const item={id:x.id,title:x.restricted?'':caption(x.title),host:x.host,restricted:x.restricted,parent:x.parent,status:x.status}
      if(x.reassigned===true&&x.parent!==null)item.reassigned=true
      return item
    }))
    const t=tree(records,manual)
    check(Array.isArray(s.folded)&&s.folded.length<=records.length&&s.folded.every(x=>t.nodes.has(x)))
    check(s.selected===null||t.nodes.has(s.selected))
    return {records,manual,folded:new Set(s.folded),selected:s.selected}
  }
  return {observe,tree,visible,path,read,save,maxBytes}
})()
if(typeof module!=='undefined') module.exports=Branch
