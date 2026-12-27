'use strict'
// This module is also embedded verbatim in the offline page.
const MAX_HEADER = 16 * 1024 ** 2
const MAX_BATCH = 256 * 1024 ** 2
const MAX_FILES = 256
const MAX_PARTS = 1024
const textKeys = ['general.name','general.architecture','general.version','general.basename','general.finetune','general.size_label']
const intKeys = ['split.no','split.count','split.tensors.count','general.file_type','general.quantization_version']
const identity = [...textKeys,...intKeys.slice(2),'gguf.version']
const clean = s => typeof s === 'string' && s.trim().length > 0 && s.length <= 255 &&
  !/[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202a-\u202e\u2066-\u2069\uD800-\uDFFF]/u.test(s)
const record = v => v && typeof v === 'object' && !Array.isArray(v)
function validate(entries) {
  const invalid = () => {throw new Error('input')}
  if (!Array.isArray(entries) || !entries.length || entries.length > MAX_FILES) invalid()
  return entries.map(item => {
    const e = typeof item === 'string' ? {name:item} : item
    if (!record(e) || Object.keys(e).some(k=>!['name','meta'].includes(k)) ||
        !clean(e.name) || /[\\/:]/.test(e.name) || !/^.+\.gguf$/i.test(e.name)) invalid()
    if ('meta' in e) {
      if (!record(e.meta)) invalid()
      for (const [key,v] of Object.entries(e.meta)) {
        if (textKeys.includes(key) ? !clean(v) :
          !intKeys.includes(key) || !Number.isSafeInteger(v) || v<0 || v>0xffffffff) invalid()
      }
    }
    return {name:e.name,meta:e.meta || {}}
  })
}

// Parse only the KV table. All cursor moves check the available bytes first.
function parse(bytes) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const decoder = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
  const fail = code => {throw new Error(code)}
  const meta = {}
  let pos = 0, loops = 0
  function take(n) {
    if (n > bytes.length-pos) fail('more')
    pos += n
    return pos-n
  }
  const u32 = () => view.getUint32(take(4),true)
  function length(max) {
    const n = view.getBigUint64(take(8),true)
    if (n>BigInt(max)) fail('limit')
    return Number(n)
  }
  function string(max) {
    const n = length(max)
    const start = take(n)
    try { return decoder.decode(bytes.subarray(start,pos)) } catch { fail('malformed') }
  }
  if (view.getUint32(take(4),false)!==0x47475546) fail('magic')
  const version = u32()
  if (![2,3].includes(version)) fail('unsupported')
  meta['gguf.version'] = version
  length(10000000)
  const n = length(8192)
  const widths = [1,1,2,2,4,4,4,1,0,0,8,8,8]
  function skip(type,depth=0) {
    if (widths[type]) { take(widths[type]); return }
    if (type===8) { take(length(MAX_HEADER)); return }
    if (type!==9) fail('malformed')
    if (depth>=4) fail('limit')
    const element = u32(), count = length(MAX_HEADER)
    if (element>=widths.length) fail('malformed')
    if (widths[element]) { take(widths[element]*count); return }
    loops += count
    if (loops>500000) fail('limit')
    for (let i=0;i<count;i++) skip(element,depth+1)
  }
  const seen = new Set()
  for (let i=0;i<n;i++) {
    const key = string(1024), type = u32()
    if (!key || seen.has(key)) fail('malformed')
    seen.add(key)
    if (textKeys.includes(key)) {
      if (type!==8) fail('malformed')
      const value = string(1024)
      if (!clean(value)) fail(value.length>255?'limit':'malformed')
      meta[key]=value
    } else if (intKeys.includes(key)) {
      const width=widths[type]
      if (![0,1,2,3,4,5].includes(type)) fail('malformed')
      const method='get'+(type%2?'Int':'Uint')+width*8
      const value=view[method](take(width),true)
      if (value<0) fail('malformed')
      meta[key]=value
    } else skip(type)
  }
  return meta
}

async function readHeader(file,budget=MAX_BATCH) {
  let bytes=new Uint8Array(0), read=0
  const cap=Math.min(MAX_HEADER,budget,file.size)
  while (bytes.length<cap) {
    const end=Math.min(cap,Math.max(65536,bytes.length*2))
    const next=new Uint8Array(end)
    next.set(bytes)
    try {
      read=end
      const chunk=await file.slice(bytes.length,end).arrayBuffer()
      if (chunk.byteLength!==end-bytes.length) throw new Error()
      next.set(new Uint8Array(chunk),bytes.length)
    } catch { return {error:'unreadable',read} }
    bytes=next
    try { return {meta:parse(bytes),read} }
    catch (e) { if (e.message!=='more') return {error:e.message,read} }
  }
  return {error:cap>=file.size?'truncated':'limit',read}
}

function inspect(entries) {
  const sets = new Map(), flags = []
  for (const value of entries) {
    const {name,meta={},error,read} = typeof value==='string'?{name:value}:value
    const m = /^(.+)[-_.](\d+)[-_.]of[-_.](\d+)(?: \(\d+\))?\.gguf$/i.exec(name)
    const stem = m ? m[1] : name
    const index = m && +m[2]<=MAX_PARTS ? +m[2] : null
    const total = m && +m[3]>0 && +m[3]<=MAX_PARTS ? +m[3] : null
    const key = JSON.stringify([stem,total])
    if (!sets.has(key)) sets.set(key,{key,stem,total,rows:[],flags:[],conflicts:[],missing:[],duplicates:[]})
    const row={name,meta,index,flags:[]}
    if (read!==undefined) row.read=read
    if (error) row.flags.push(error)
    if (!m) row.flags.push('unparsed')
    else if (index===null || !total) row.flags.push('range')
    sets.get(key).rows.push(row)
  }
  const groups = [...sets.values()].sort((a,b)=>a.stem<b.stem?-1:a.stem>b.stem?1:a.total-b.total)
  if (new Set(groups.filter(g=>g.total).map(g=>g.stem)).size>1) flags.push('mixed')
  if (groups.some((g,i)=>i && g.stem===groups[i-1].stem)) flags.push('totals')
  for (const g of groups) {
    const {rows,total}=g
    rows.sort((a,b)=>(a.index??Infinity)-(b.index??Infinity))
    const base=g.base=rows.some(r=>r.index===0)?0:1
    if (!base) g.flags.push('zeroNames')
    if (total && rows.every(r=>r.index!==null && r.meta['split.no']===r.index-base+1)) g.flags.push('oneHeaders')
    const slots=new Map(), headers=new Map()
    for (const r of rows) {
      const no=r.meta['split.no'], count=r.meta['split.count']
      if (no!==undefined) headers.set(no,(headers.get(no)||0)+1)
      if (total && r.index!==null) {
        if (r.index<base || r.index>=total+base) r.flags.push('range')
        slots.set(r.index,(slots.get(r.index)||0)+1)
        if (no!==undefined && no!==r.index-base) r.flags.push('number')
        if (count!==undefined && count!==total) r.flags.push('count')
      }
      if (count===0 || (no!==undefined && no>=count)) r.flags.push('headerRange')
      if (no===undefined || count===undefined) r.flags.push('noSplit')
      if (!r.meta['general.name']) r.flags.push('noIdentity')
    }
    for (let i=base;i<base+total;i++) if (!slots.has(i)) g.missing.push(i)
    g.duplicates=[...slots.keys()].filter(k=>slots.get(k)>1)
    // Frequency is descriptive only. A majority is not a trusted reference.
    const majority = new Map()
    for (const key of identity) {
      const counts = new Map()
      for (const {meta} of rows) {
        const v=meta[key]
        if (v!==undefined) counts.set(v,(counts.get(v)||0)+1)
      }
      if (counts.size<2) continue
      g.conflicts.push(key)
      for (const [v,n] of counts) if (n>rows.length/2) majority.set(key,v)
    }
    for (const r of rows) {
      if (slots.get(r.index)>1 || (r.index===null && rows.length>1)) r.flags.push('duplicate')
      if (headers.get(r.meta['split.no'])>1) r.flags.push('repeatedHeader')
      const affected=g.conflicts.filter(k=>r.meta[k]!==undefined)
      if (affected.length) {
        if (affected.some(k=>majority.has(k)&&majority.get(k)!==r.meta[k])) r.flags.push('outlier')
        else r.flags.push(affected.every(k=>majority.has(k))?'common':'conflict')
      }
    }
    const notes = rows.flatMap(r=>r.flags)
    const soft=['unparsed','noIdentity','noSplit','limit','unsupported','unreadable']
    g.present=total ? total-g.missing.length : 0
    g.status=g.missing.length || notes.some(k=>!soft.includes(k)) ? 'issues' :
      (notes.length || g.flags.length ? 'unknown':'aligned')
  }
  const status=flags.length || groups.some(g=>g.status==='issues')?'issues':
    groups.length && groups.every(g=>g.status==='aligned')?'aligned':'unknown'
  return {status,flags,groups}
}

if (typeof module!=='undefined') module.exports={inspect,readHeader,validate,MAX_HEADER,MAX_BATCH,MAX_FILES,intKeys,textKeys}
