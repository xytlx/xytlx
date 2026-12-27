'use strict'
// All paths are labels. No I/O is available inside the matching engine.
const MoveReview = (() => {
  const fail = key => { throw new Error(key) }
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
  const shape = (v, keys) => object(v) && Object.keys(v).every(k => keys.includes(k))
  const validPath = p => typeof p === 'string' && p.length <= 240 &&
    !/[:\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(p) &&
    p.split('/').every(part => part.trim() && part !== '.' && part !== '..')
  const lines = s => s.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g) || []
  const cmp = (a,b) => a === b ? 0 : a < b ? -1 : 1

  function diff(oldText, newText) {
    const a=lines(oldText), b=lines(newText)
    const m=a.length, n=b.length
    const table=Array.from({length:m+1},()=>new Uint16Array(n+1))
    for(let i=m-1;i>=0;i--) for(let j=n-1;j>=0;j--)
      table[i][j]=a[i]===b[j] ? 1+table[i+1][j+1] : Math.max(table[i+1][j],table[i][j+1])
    const ops=[]
    let i=0,j=0
    while(i<m || j<n) {
      if(i<m && j<n && a[i]===b[j]) {
        ops.push({op:'=',line:i+1,next:j+1,text:a[i++]})
        j++
      } else if(j===n || (i<m && table[i+1][j]>=table[i][j+1])) {
        ops.push({op:'-',line:i+1,text:a[i++]})
      } else ops.push({op:'+',line:j+1,text:b[j++]})
    }
    return ops
  }
  function fragments(s) {
    const chars=Array.from(s)
    if(chars.length<3) return new Set(s ? [s] : [])
    const set=new Set()
    for(let i=2;i<chars.length;i++) set.add(chars[i-2]+chars[i-1]+chars[i])
    return set
  }
  function overlap(a,b) {
    if(a.size>b.size) return overlap(b,a)
    let shared=0
    for(const item of a) if(b.has(item)) shared++
    return {shared,ratio:2*shared/(a.size+b.size || 1)}
  }
  function prepare(entries) {
    if(!Array.isArray(entries) || entries.length>60) fail('count')
    const index=new Map(), frequencies=new Map()
    let total=0
    for(const item of entries) {
      if(!shape(item,['path','text'])) fail('format')
      const {path,text}=item
      if(!validPath(path)) fail('path')
      if(index.has(path)) fail('duplicatePath')
      if(typeof text!=='string'||/[\x00\ud800-\udfff]/u.test(text)) fail('text')
      total+=text.length
      if(text.length>24000 || total>160000) fail('size')
      const raw=lines(text)
      if(raw.length>300) fail('size')
      const normalized=raw.map(s=>s.trim()).filter(Boolean)
      const key=normalized.join('\n')
      frequencies.set(key,(frequencies.get(key)||0)+1)
      const parts=path.toLowerCase().split('/'), base=parts.pop()
      index.set(path,{path,text,key,rows:new Set(normalized),grams:fragments(key),
        base,dir:parts.join('/'),ext:base.includes('.')?base.split('.').pop():''})
    }
    for(const item of index.values()) item.duplicate=frequencies.get(item.key)>1
    return index
  }
  function evidence(a,b) {
    const exact=a.text===b.text, blank=!a.key || !b.key
    const {shared,ratio}=overlap(a.rows,b.rows)
    const gram=overlap(a.grams,b.grams).ratio
    const name=a.base===b.base, directory=!!a.dir&&a.dir===b.dir
    const extension=!!a.ext&&a.ext===b.ext
    const pathScore=(name?60:0)+(directory?25:0)+(extension?15:0)
    const content=0.4*ratio+0.6*gram
    const score=blank||!content?0:exact?100:Math.min(99,Math.round(90*content+0.1*pathScore))
    return {from:a.path,to:b.path,exact,blank,duplicate:a.duplicate||b.duplicate,
      shared,oldLines:a.rows.size,newLines:b.rows.size,fragments:Math.round(gram*100),
      name,directory,extension,pathScore,score}
  }
  const edge = (from,to) => from+'\0'+to
  function review(input) {
    if(!shape(input,['old','new','threshold','decisions'])) fail('format')
    const {threshold=65,decisions=[]}=input
    if(!Number.isInteger(threshold)||threshold<1||threshold>100) fail('threshold')
    if(!Array.isArray(decisions)||decisions.length>3600) fail('decision')
    const old=prepare(input.old), next=prepare(input.new)
    const pairs=[], rejected=new Set(), usedOld=new Set(), usedNew=new Set()
    function bind(from,to,kind) {
      if(usedOld.has(from)||usedNew.has(to)) fail('conflict')
      usedOld.add(from)
      usedNew.add(to)
      const a=old.get(from), b=next.get(to)
      pairs.push({...evidence(a,b),kind,changes:diff(a.text,b.text).filter(r=>r.op!=='=')})
    }
    for(const path of old.keys()) if(next.has(path)) bind(path,path,'same')
    const seen=new Set()
    for(const item of decisions) {
      if(!shape(item,['from','to','action'])) fail('decision')
      const {from,to,action}=item
      if(!old.has(from)||!next.has(to)||!['accept','reject'].includes(action)) fail('decision')
      const key=edge(from,to)
      if(seen.has(key)||next.has(from)||old.has(to)) fail('conflict')
      seen.add(key)
      if(action==='accept') bind(from,to,'move')
      else rejected.add(key)
    }
    const unpaired={old:[...old.keys()].filter(p=>!usedOld.has(p)).sort(),
      new:[...next.keys()].filter(p=>!usedNew.has(p)).sort()}
    const candidates=[]
    for(const from of unpaired.old) for(const to of unpaired.new) {
      if(rejected.has(edge(from,to))) continue
      const item=evidence(old.get(from),next.get(to))
      if(item.score>=threshold) candidates.push(item)
    }
    candidates.sort((a,b)=>b.score-a.score||cmp(a.from,b.from)||cmp(a.to,b.to))
    // Only mutual first choices with a clear lead receive a suggested link.
    const groups=[new Map(),new Map()]
    for(const item of candidates) [item.from,item.to].forEach((p,i)=>{
      if(!groups[i].has(p)) groups[i].set(p,[])
      groups[i].get(p).push(item)
    })
    for(const item of candidates) {
      const best=[groups[0].get(item.from),groups[1].get(item.to)]
      item.status=item.duplicate || best.some(g=>g[1] && g[0].score-g[1].score<5)
        ? 'ambiguous' : best.every(g=>g[0]===item) ? 'suggested' : 'alternative'
    }
    return {threshold,decisions,pairs:pairs.sort((a,b)=>cmp(a.from,b.from)),candidates,unpaired}
  }
  function csv(report,kind) {
    const rows=kind==='pairs'
      ? [['old','new','kind','score','changed'],...report.pairs.map(p=>[p.from,p.to,p.kind,p.score,!p.exact])]
      : [['side','path'],...Object.entries(report.unpaired).flatMap(([k,v])=>v.map(p=>[k,p]))]
    const cell=v=>'"'+(/^\s*[=+@\-＝＋－＠]/u.test(v)?"'":'')+String(v).replaceAll('"','""')+'"'
    return rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'
  }
  return {review,prepare,evidence,lines,diff,csv,object,shape}
})()
if(typeof module!=='undefined') module.exports=MoveReview
