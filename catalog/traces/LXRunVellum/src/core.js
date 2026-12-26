'use strict'
const Archive = (() => {
  const limits = {file:64*1024**2, total:128*1024**2, line:1024**2, rows:50000, files:100}
  const str = x => typeof x === 'string' ? x : ''
  const first = (...xs) => xs.map(str).find(Boolean) || ''
  function timeOf(value) {
    const t = typeof value === 'number' ? (Math.abs(value)<1e11 ? value*1000 : value)
      : /^\d{4}-\d\d-\d\d/.test(str(value)) ? Date.parse(value) : NaN
    return Number.isFinite(new Date(t).getTime()) ? t : null
  }
  function body(value) {
    if (!Array.isArray(value)) return str(value)
    return value.filter(x=>x && ['input_text','output_text','text'].includes(x.type))
      .map(x=>str(x.text)).filter(Boolean).join('\n')
  }
  function repository(url, path) {
    const clean = url.replace(/[?#].*$/,'').replace(/\/+$/,'').replace(/\.git$/i,'')
    if (clean) return clean.replace(/^[a-z]+:\/\/[^/]+\//i,'').replace(/^[^/]+@[^/]+:/,'')
    return path.split(/[\\/]/).filter(Boolean).pop() || path
  }
  // Store only text-bearing records and the metadata needed to place them.
  function parser() {
    let current='', context={}, seq=0
    const headers=new Map(), claudeHeaders=new Map(), pending=[], mirrors=new Map()
    const validMeta=(...values)=>values.every(v=>str(v).length<=4096)
    function ingest(o,line) {
      if (!o || typeof o !== 'object' || Array.isArray(o)) return false
      const p=o.payload || {}, type=o.type
      if(!validMeta(p.cwd,o.cwd,p.git?.branch,p.git_branch,o.gitBranch,o.git_branch,o.sessionId,
        o.session_id,p.session_id,p.id,o.uuid,o.id,o.parentUuid,p.git?.repository_url,p.git?.repositoryUrl,
        p.repository,o.repository_url,o.git?.repository_url,o.repo,p.forked_from_id,p.forkedFromId,
        p.parent_session_id,o.parentSessionId,o.forkedFromId))return false
      if (type==='session_meta') {
        current=first(p.id,p.session_id,o.session_id)
        context={}
        headers.set(current,{path:first(p.cwd,o.cwd),branch:first(p.git?.branch,p.git_branch),
          url:first(p.git?.repository_url,p.git?.repositoryUrl,p.repository),fork:first(p.forked_from_id,p.parent_session_id,p.forkedFromId)})
        return true
      }
      if (type==='turn_context') {
        context={path:first(p.cwd,context.path),branch:first(p.git?.branch,context.branch)}
        return true
      }
      const codex=['response_item','event_msg','compacted','message'].includes(type)
      const source=codex?'Codex':'Claude'
      const id=first(o.sessionId,o.session_id,p.session_id,codex?current:'')
      const m=codex?(type==='message'?o:p):(o.message||o)
      let role='',text='',mirror=''
      if (type==='compacted' || (type==='event_msg' && p.type==='context_compacted') ||
          (type==='system' && o.subtype==='compact_boundary') || type==='compact_boundary') {
        role='boundary'
        text=first(p.message,body(o.content))
        if (codex) mirror=type
      } else if (type==='summary'||o.isCompactSummary===true) {
        role='summary'
        text=first(o.summary,body(m.content))
      } else if (type==='event_msg' && ['agent_message','user_message'].includes(p.type)) {
        role=p.type==='agent_message'?'assistant':'user'
        text=str(p.message)
        mirror=type
      } else if ((codex && m.type==='message') || ['assistant','user'].includes(type)) {
        role=first(m.role,type)
        if (!['assistant','user'].includes(role)) return true
        text=body(m.content)
        if (codex) mirror='response_item'
      } else return true
      if (role!=='boundary' && !text.trim()) return true
      const path=first(o.cwd,p.cwd,codex && context.path)
      const branch=first(o.gitBranch,o.git_branch,p.git?.branch,codex && context.branch)
      const url=first(o.repository_url,o.git?.repository_url,o.repo)
      const row={source,id,path,branch,url,role,text,mirror,line,time:timeOf(o.timestamp??p.timestamp),
        uuid:first(o.uuid,o.id,p.id),parent:str(o.parentUuid),side:o.isSidechain===true,
        fork:first(o.parentSessionId,o.forkedFromId)}
      if (path && !codex && id) {
        if(!claudeHeaders.has(id))claudeHeaders.set(id,{path,branch,url})
        else if(claudeHeaders.get(id).path!==path)claudeHeaders.set(id,{})
      }
      pending.push(row)
      if (++seq>limits.rows) throw Error('rows')
      return true
    }
    function finish(name,digest) {
      const rows=[]
      const ids=[...headers.keys()]
      const fallback=ids.length===1?ids[0]:''
      for(const r of pending) {
        if (r.source==='Codex') r.id ||= fallback
        const h=(r.source==='Codex'?headers:claudeHeaders).get(r.id)||{}
        r.path ||= h.path || ''
        r.branch ||= h.branch || ''
        r.fork ||= h.fork || ''
        r.repo=repository(r.url || h.url || '',r.path)
        delete r.url
        r.id ||= digest.slice(0,12)
        r.file=name
        r.uid=digest+'#'+r.line
        if (r.mirror) {
          const k=JSON.stringify([r.id,r.path,r.role,r.role==='boundary'?'':r.text])
          const channels=mirrors.get(k)||[[],[]]
          const index=r.mirror==='event_msg'?1:0
          const other=channels[1-index][channels[index].length]
          channels[index].push(r)
          mirrors.set(k,channels)
          // In a rollout the response and event channels can carry the same message.
          if(other) {
            if(!other.text && r.text) {
              other.text=r.text
              other.line=r.line
              other.uid=r.uid
            }
            other.time ??= r.time
            continue
          }
        }
        rows.push(r)
      }
      return rows
    }
    return {ingest,finish}
  }
  async function sha(bytes) {
    const data=await crypto.subtle.digest('SHA-256',bytes)
    return [...new Uint8Array(data)].map(b=>b.toString(16).padStart(2,'0')).join('')
  }
  async function read(file,cancel=()=>false,progress=()=>{}) {
    if(file.size>limits.file) throw Error('size')
    const decoder=new TextDecoder('utf-8',{fatal:true})
    const state=parser(), lines=[], hashes=[]
    let bad=0,line=0,count=0
    const buffer=new Uint8Array(limits.line)
    function flush() {
      line++
      let valid=false
      if (count<=limits.line) {
        try {
          const raw=decoder.decode(buffer.subarray(0,count)).trim()
          valid=!raw||state.ingest(JSON.parse(raw),line)
        } catch(e) { if(e.message==='rows') throw e }
      }
      if(!valid){ bad++; if(lines.length<5) lines.push(line) }
      count=0
    }
    const step=256*1024
    for(let offset=0;offset<file.size;offset+=step) {
      if(cancel()) throw Error('cancel')
      const data=new Uint8Array(await file.slice(offset,offset+step).arrayBuffer())
      hashes.push(await sha(data))
      for(let start=0;start<data.length;) {
        const end=data.indexOf(10,start)
        const part=data.subarray(start,end<0?data.length:end)
        if (count+part.length<=limits.line) buffer.set(part,count)
        count+=part.length
        if(end<0) break
        flush()
        start=end+1
      }
      progress(Math.min(file.size,offset+step))
    }
    if(count) flush()
    if(cancel()) throw Error('cancel')
    const digest=await sha(new TextEncoder().encode(hashes.join('')))
    return {digest,name:file.name,size:file.size,bad,lines,rows:state.finish(file.name,digest)}
  }
  const compare=(a,b)=>(a.time??Infinity)-(b.time??Infinity)||a.order-b.order
  function sessions(files) {
    const groups=new Map(), processed=new Set(), seen=new Set()
    let order=0
    for(const f of files) {
      if(processed.has(f.digest)) continue
      processed.add(f.digest)
      const occurrences=new Map()
      for(const r of f.rows) {
        const key=JSON.stringify([r.source,r.id,r.path])
        const sig=JSON.stringify([key,r.uuid,r.time,r.role,r.text,r.branch,r.parent])
        const nth=occurrences.get(sig)||0
        occurrences.set(sig,nth+1)
        const unique=sig+'#'+nth
        if(seen.has(unique)) continue
        seen.add(unique)
        if(!groups.has(key)) groups.set(key,{key,id:r.id,path:r.path,repo:r.repo,source:r.source,rows:[]})
        r.order=order++
        groups.get(key).rows.push(r)
      }
    }
    for(const s of groups.values()) {
      s.rows.sort(compare)
      s.time=null
      s.boundaries=[]
      const children=new Map()
      s.rows.forEach((r,i)=>{
        r.index=i
        r.sibling=r.siblings=0
        if(r.parent && r.uuid) {
          if(!children.has(r.parent))children.set(r.parent,new Map())
          children.get(r.parent).set(r.uuid,r)
        }
        if(r.time!==null) s.time=r.time
        if(r.role==='boundary') s.boundaries.push(i)
      })
      for(const replies of children.values()) {
        if(replies.size<2)continue
        let n=0
        for(const r of replies.values()){
          r.sibling=++n
          r.siblings=replies.size
        }
      }
      s.title=(s.rows.find(r=>r.role==='user')||s.rows.find(r=>r.text)||s.rows[0]).text.trim().split('\n')[0].slice(0,140)
    }
    return [...groups.values()].sort((a,b)=>(b.time??-Infinity)-(a.time??-Infinity))
  }
  const norm=s=>s.replace(/\\/g,'/').toLowerCase()
  function find(all,{query='',project=null,path='',repo=''}={}) {
    const q=query.trim().toLowerCase(), hits=[]
    for(const session of all) {
      if((project!==null && session.path!==project) || (repo && session.repo!==repo) ||
        !norm(session.path).includes(norm(path.trim()))) continue
      if(!q) hits.push({session})
      else for(const row of session.rows) if(row.text.toLowerCase().includes(q)) hits.push({session,row})
    }
    return hits
  }
  function markdown(rows,lang) {
    const zh=lang==='zh-CN'
    const names=zh?{user:'用户',assistant:'助手',summary:'压缩摘要',boundary:'压缩边界'}:
      {user:'User',assistant:'Assistant',summary:'Summary',boundary:'Compaction'}
    const ids=new Map()
    return ['# LXRunVellum · '+(zh?'对话摘录':'Conversation excerpts'),...rows.map(r=>{
      const id=JSON.stringify([r.source,r.id,r.path])
      if(!ids.has(id))ids.set(id,ids.size+1)
      let len=3
      for(const match of r.text.matchAll(/`+/g)) len=Math.max(len,match[0].length+1)
      const fence='`'.repeat(len)
      const time=r.time===null?(zh?'时间未知':'Unknown time'):new Date(r.time).toISOString()
      return '## '+r.source+' / '+(zh?'会话':'Session')+' '+ids.get(id)+' · '+names[r.role]+' · '+time+
        '\n\n'+fence+'\n'+r.text+'\n'+fence
    })].join('\n\n')+'\n'
  }
  return {read,sessions,find,markdown,limits}
})()
if(typeof module!=='undefined') module.exports=Archive
