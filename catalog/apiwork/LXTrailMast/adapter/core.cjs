'use strict'
// Shared, in-memory codec. No file, network or script execution APIs.
const Trail = (() => {
  const MAX = 10 * 1024 * 1024, TOTAL = 32 * 1024 * 1024, COUNT = 5000
  const encoder = new TextEncoder()
  const bytes = s => encoder.encode(s)
  function fail(code, path = '') {
    throw Object.assign(new Error(code), {code, path})
  }
  function decode(buffer) {
    try { return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buffer) }
    catch { fail('json') }
  }
  async function sha(s) {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes(s))
    return Array.from(new Uint8Array(digest), n=>n.toString(16).padStart(2,'0')).join('')
  }
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  const label = x => typeof x === 'string' && x.trim() !== ''
  const normalize = k => String(k).toLowerCase().replace(/[^a-z0-9]/g,'')
  const sensitive = k => /(?:token|password|passwd|passphrase|secret|secretkey|apikey|accesskey|privatekey|authorization|cookie|sessionid|signature|credential|clientpassword|authtoken|bearer)$/.test(normalize(k))
  const variable = /^(?:(?:Bearer|Basic)\s+)?(?:<<[\w.:-]+>>|\{\{[\w.:-]+\}\}|\$\{[\w.:-]+\})$/i
  function literal(v) {
    if (v == null || typeof v === 'boolean') return false
    if (typeof v === 'object') return Object.values(v).some(literal)
    return !!String(v).trim() && !variable.test(String(v).trim())
  }
  function guard(value, nesting=0, field='') {
    if (typeof value === 'string') {
      const s=value.trim()
      if (!s || variable.test(s)) return
      if (/^[[{]/.test(s) && nesting < 2) {
        let data
        try { data=JSON.parse(s) } catch {}
        if (data !== undefined) { guard(data, nesting+1); return }
      }
      let query=s
      if (s.includes('%')) { try { query=decodeURIComponent(s) } catch {} }
      if ((field!=='name' || !/^basic\s/i.test(query)) && /\b(?:basic|bearer)\s+(?!<<[\w.:-]+>>|\{\{[\w.:-]+\}\}|\$\{[\w.:-]+\})[^\s"']+/i.test(query)
        || /(?:\/\/[^/\s?#@]+:[^/\s?#@]+@|-----BEGIN [A-Z ]*PRIVATE KEY|(?:^|\W)(?:gh[pousr]_|github_pat_|sk-(?:live-|proj-)?|AKIA)[A-Za-z0-9_-]{10,}|eyJ[\w-]{5,}\.[\w-]+\.[\w-]+)/.test(query)) fail('secret')
      for (const m of query.matchAll(/(?:^|[?&;\s"'`])([\w.-]+)["']?\s*[:=]\s*["']?([^\s?&;,"']+)/g)) {
        if ((sensitive(m[1]) || m[1].toLowerCase()==='key') && literal(m[2])) fail('secret')
      }
    } else if (value && typeof value === 'object') {
      if (!Array.isArray(value)) {
        const keyed = sensitive(value.key) || sensitive(value.name) || value.secret===true ||
          value.isSecret===true || ['apikey','bearer','basic'].includes(normalize(value.authType))
        for (const [key,v] of Object.entries(value)) {
          if ((sensitive(key) || (key==='auth' && !object(v)) || (keyed && /^(?:value|initialValue|currentValue|content)$/i.test(key))) && literal(v)) fail('secret')
        }
      }
      for (const [key,item] of Object.entries(value)) guard(item,nesting,key)
    }
  }
  // JSON.parse checks grammar. A second lexical pass records original UTF-16
  // ranges on the parsed objects and rejects duplicate keys before extraction.
  function parse(source, limit=MAX) {
    if (typeof source !== 'string' || bytes(source).length>limit) fail('limit')
    const start=source.startsWith('\uFEFF')?1:0
    let data
    try { data=JSON.parse(source.slice(start)) } catch { fail('json') }
    const lex=/"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g
    lex.lastIndex=start
    const spans = new WeakMap()
    let nodes=0
    function read(v, token, depth) {
      if (depth>96 || ++nodes>300000) fail('limit')
      if (!v || typeof v!=='object') return
      const keys=new Set()
      let i=0, t=lex.exec(source)
      while (t[0]!==']' && t[0]!=='}') {
        if (Array.isArray(v)) read(v[i++],t,depth+1)
        else {
          const key=JSON.parse(t[0])
          if (keys.has(key)) fail('json')
          keys.add(key)
          lex.exec(source)
          read(v[key],lex.exec(source),depth+1)
        }
        t=lex.exec(source)
        if (t[0]===',') t=lex.exec(source)
      }
      spans.set(v,[token.index,lex.lastIndex])
    }
    read(data,lex.exec(source),0)
    return {data,spans}
  }
  function request(r) {
    if (!object(r) || !label(r.name) || typeof r.endpoint!=='string' ||
      (r.method!==undefined && typeof r.method!=='string')) fail('shape')
  }
  function idOf(r) {
    for (const key of ['id','_ref_id','refId']) {
      const val=r[key]
      if (label(val) || Number.isSafeInteger(val)) return JSON.stringify([key,val])
    }
    return null
  }
  function unpack(text) {
    const {data,spans}=parse(text)
    guard(data)
    const roots=Array.isArray(data)?data:[data], rows=[], counts=new Map()
    if (!roots.length) fail('shape')
    let folders=0
    function walk(folder, trail) {
      if (!object(folder) || !label(folder.name) || !Array.isArray(folder.requests) ||
        (folder.folders!==undefined && !Array.isArray(folder.folders))) fail('shape')
      if (++folders>COUNT) fail('limit')
      const group=[...trail,folder.name]
      for (const r of folder.requests) {
        request(r)
        if (rows.length>=COUNT) fail('limit')
        const id=idOf(r)
        if (id) counts.set(id,(counts.get(id)||0)+1)
        const [from,to]=spans.get(r)
        rows.push({group,r,id,from,to})
      }
      for (const child of folder.folders || []) walk(child,group)
    }
    for (const root of roots) walk(root,[])
    rows.sort((a,b)=>a.from-b.from)
    const layout=[]
    let end=0, duplicates=0
    for (const row of rows) {
      layout.push(text.slice(end,row.from))
      end=row.to
      row.duplicate=counts.get(row.id)>1
      if (row.duplicate) duplicates++
    }
    layout.push(text.slice(end))
    return {data,rows,layout,duplicates,folders,text}
  }
  const validPath = path => typeof path==='string' && /^requests\/[a-z0-9-]{1,36}-[a-f0-9]{16}\.json$/.test(path)
  const stamp = (layout,files) => sha(JSON.stringify([layout,files.map(f=>f.path)]))
  async function split(text) {
    const doc=unpack(text), files=[], parts=new Map(), seen=new Map()
    for (const row of doc.rows) {
      const identity=row.id || JSON.stringify(['name',...row.group,row.r.name])
      const ordinal=(seen.get(identity)||0)+1
      seen.set(identity,ordinal)
      const slug=row.r.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,36).replace(/^-|-$/g,'') || 'request'
      const path='requests/'+slug+'-'+(await sha(JSON.stringify([identity,ordinal]))).slice(0,16)+'.json'
      if (parts.has(path)) fail('path')
      const body=text.slice(row.from,row.to)
      row.path=path
      parts.set(path,body)
      files.push({path,sha256:await sha(body)})
    }
    const layout=doc.layout
    const index={format:'LXTrailMast/1',files,layout,layoutHash:await stamp(layout,files)}
    const raw=JSON.stringify(index,null,2)+'\n'
    if (bytes(raw).length+bytes(text).length>TOTAL) fail('limit')
    parts.set('index.json',raw)
    return {...doc,parts,changes:[]}
  }
  async function check(parts) {
    if (!parts.has('index.json')) fail('missing','index.json')
    const {data:index}=parse(parts.get('index.json'),TOTAL)
    if (!object(index) || index.format!=='LXTrailMast/1' || Object.keys(index).length!==4) fail('index')
    const {files,layout,layoutHash}=index
    if (!Array.isArray(files) || files.length>COUNT || !Array.isArray(layout) ||
      layout.length!==files.length+1 || layout.some(v=>typeof v!=='string')) fail('index')
    const paths=new Set()
    for (const f of files) {
      if (!object(f) || !validPath(f.path) || paths.has(f.path)) fail('path')
      if (Object.keys(f).length!==2 || typeof f.sha256!=='string' || !/^[a-f0-9]{64}$/.test(f.sha256)) fail('index')
      paths.add(f.path)
    }
    if (await stamp(layout,files)!==layoutHash) fail('index')
    const chunks=[],changes=[]
    for (const [i,f] of files.entries()) {
      if (!parts.has(f.path)) fail('missing',f.path)
      const body=parts.get(f.path)
      const {data,spans}=parse(body)
      request(data)
      guard(data)
      const [a,b]=spans.get(data)
      chunks.push(layout[i],body.slice(a,b))
      if (await sha(body)!==f.sha256) changes.push(f.path)
    }
    if (parts.size!==files.length+1) fail('extra')
    const doc=unpack(chunks.join('')+layout.at(-1))
    if (JSON.stringify(layout)!==JSON.stringify(doc.layout)) fail('index')
    doc.rows.forEach((r,i)=>r.path=files[i].path)
    return {...doc,parts,changes}
  }
  return {split,check,decode,bytes,fail,validPath,MAX,TOTAL,COUNT}
})()
if (typeof module !== 'undefined') module.exports=Trail
