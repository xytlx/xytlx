'use strict'

// Each import builds a separate model. The UI replaces its current model only on success.
const Reel = (() => {
  const limits = {files: 250, snapshots: 500, rows: 100000, bytes: 32*1024*1024}
  function check(ok, code) { if (!ok) throw new Error(code) }
  const string = s => typeof s === 'string' && !s.includes('\0') && s.trim().length > 0

  // Preserve nanosecond ordering. Date.parse alone rolls invalid dates into the next month.
  function instant(s) {
    const m = typeof s === 'string' && /^(\d{4}-\d\d-\d\d)(?:T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.(\d{1,9}))?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.exec(s)
    check(m, 'time')
    const d = new Date(m[1])
    check(Number.isFinite(+d) && d.toISOString().slice(0,10) === m[1], 'time')
    const ms = m[2] ? Date.parse(m[1]+'T'+m[2]+':'+m[3]+':'+m[4]+m[6]) : +d
    return BigInt(ms)*1000000n + BigInt((m[5] || '').padEnd(9,'0'))
  }

  function csv(rows) {
    return rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n'
  }

  function* records(text) {
    let row=[], cell='', quoted=false, closed=false
    for(let i=0;i<=text.length;i++) {
      const c=text[i]
      if(quoted) {
        if(c!=='"') { check(c!==undefined,'csv'); cell+=c }
        else if(text[i+1]==='"') { cell+='"'; i++ }
        else { quoted=false; closed=true }
      } else if(c===',' || c==='\r' || c==='\n' || c===undefined) {
        row.push(cell)
        check(row.length<=64,'csv')
        cell=''; closed=false
        if(c!==',') {
          if(row.length>1 || row[0]!=='') yield row
          row=[]
          if(c==='\r' && text[i+1]==='\n') i++
        }
      } else if(c==='"') {
        check(cell==='' && !closed,'csv')
        quoted=true
      } else { check(!closed,'csv'); cell+=c }
    }
  }

  function observation(raw) {
    const {path,mtime='',sha256=''}=raw
    check(string(path) && path.length<=8192,'path')
    let {size}=raw
    if(size==='' || size===undefined) size=null
    else {
      check((typeof size==='number' || (typeof size==='string' && /^\d+$/.test(size))) &&
        Number.isSafeInteger(+size) && +size>=0,'size')
      size=+size
    }
    if(mtime!=='') instant(mtime)
    check(typeof sha256==='string' && (!sha256 || /^[a-f0-9]{64}$/i.test(sha256)),'hash')
    return {path,size,mtime,sha256}
  }

  function readBatch(inputs) {
    check(inputs.length>0,'empty')
    check(inputs.length<=limits.files,'limit')
    const byId=new Map(), indices=new Map(), paths=new Set()
    let count=0, line=0
    const bump=()=>check(++count<=limits.rows,'limit')
    function info(id,time) {
      check(string(id) && id.length<=256,'id')
      const order=instant(time)
      return {id,time,order}
    }
    function create(id,time,source,coverage,kind) {
      check(!byId.has(id),'duplicate')
      check(['complete','partial','missing'].includes(coverage),'coverage')
      const s={...info(id,time),source,coverage,kind,files:new Map()}
      byId.set(id,s)
      check(byId.size<=limits.snapshots,'limit')
      return s
    }
    function add(s,raw) {
      const f=observation(raw)
      check(!s.files.has(f.path),'duplicate')
      check(!s.blank && s.coverage!=='missing','coverage')
      paths.add(f.path)
      s.files.set(f.path,f)
    }
    function parseCSV(text,source) {
      const local=new Map()
      let keys
      for(const row of records(text)) {
        line++
        if(!keys) {
          keys=row.map(x=>x.trim().toLowerCase())
          check(['snapshot','time','path'].every(k=>keys.includes(k)) &&
            new Set(keys).size===keys.length &&
            keys.every(k=>['snapshot','time','path','size','sha256','mtime','coverage'].includes(k)),'header')
          continue
        }
        bump()
        check(row.length===keys.length,'csv')
        const raw=Object.fromEntries(keys.map((k,i)=>[k,row[i]]))
        const {snapshot:id,time,coverage}=raw
        const mode=coverage || 'partial'
        if(!local.has(id)) local.set(id,create(id,time,source,mode,'csv'))
        const s=local.get(id)
        check(s.time===time && s.coverage===mode,'coverage')
        if(raw.path==='') {
          check(!s.files.size && !s.blank && !raw.size && !raw.mtime && !raw.sha256 && !!coverage,'coverage')
          s.blank=true
        } else add(s,raw)
      }
      check(local.size,'empty')
    }
    function json(text) {
      try { return JSON.parse(text) } catch { throw new Error('json') }
    }
    function parseRestic(text,source) {
      if(text.trimStart()[0]==='[') {
        const index=json(text)
        check(index.length,'empty')
        for(const row of index) {
          bump(); line++
          check(row && typeof row==='object','json')
          check(!indices.has(row.id),'duplicate')
          indices.set(row.id,{...info(row.id,row.time),source})
          check(indices.size<=limits.snapshots,'limit')
        }
        return
      }
      let s
      for(const match of text.matchAll(/[^\r\n]+/g)) {
        line++
        if(!match[0].trim()) continue
        bump()
        const r=json(match[0])
        check(r && typeof r==='object','json')
        const kind=r.message_type || r.struct_type
        if(kind==='snapshot' && !s) {
          s=create(r.id || r.short_id,r.time,source,'partial','restic')
          if(string(r.hostname)) s.host=r.hostname
          if(Array.isArray(r.paths) && r.paths.every(string)) s.roots=r.paths
        } else {
          check(s && kind==='node' && string(r.type),'json')
          check(string(r.path),'path')
          if(r.type==='file') add(s,{path:r.path,size:r.size,mtime:r.mtime})
        }
      }
      check(s,'json')
    }

    for(const {name,text:original} of inputs) {
      line=0
      try {
        const text=original.replace(/^\ufeff/,'')
        check(text.trim(),'empty')
        check(!text.includes('\0'),'encoding')
        if(/^[\[{]/.test(text.trimStart())) parseRestic(text,name)
        else parseCSV(text,name)
      } catch (e) { throw Object.assign(e,{source:name,line}) }
    }
    for(const {id,time,order,source} of indices.values()) {
      const s=byId.get(id) || create(id,time,source,'missing','index')
      check(s.order===order,'time')
      s.index=source
    }
    const snapshots=[...byId.values()].sort((a,b)=>a.order<b.order?-1:a.order>b.order?1:0)
    for(let i=1;i<snapshots.length;i++) check(snapshots[i].order!==snapshots[i-1].order,'tie')
    return {snapshots,paths:[...paths].sort()}
  }

  function compare(before,after) {
    const fields=[]
    const sizes=before.size!==null && after.size!==null
    const times=before.mtime && after.mtime
    if(sizes && before.size!==after.size) fields.push('size')
    if(times && instant(before.mtime)!==instant(after.mtime)) fields.push('mtime')
    let event
    if(before.sha256 && after.sha256) {
      if(before.sha256.toLowerCase()!==after.sha256.toLowerCase()) event='changed'
      else event=fields.includes('size')?'conflict':'match'
    } else event=fields.length?'metadataChanged':sizes && times?'metadataSame':'present'
    return {fields,event}
  }

  // A gap never changes the last known observation. Compare against a named baseline.
  function timeline(data,path,confirmed=false) {
    let previous,seen=false
    return data.snapshots.map(s=>{
      const {id,time,source,index,kind,host,roots,coverage}=s
      const file=s.files.get(path) || null
      const effective=coverage==='partial' && kind==='restic' && confirmed?'confirmed':coverage
      const row={id,time,source,index,kind,host,roots,coverage,effective,file,fields:[],compared:null}
      if(!file && (effective==='missing' || effective==='partial')) {
        row.event=effective==='missing'?'missing':'unknown'
        return row
      }
      if(previous) row.compared=previous.id
      if(!file) row.event=previous?.file?'disappeared':'absent'
      else if(!seen) row.event='appeared'
      else if(!previous.file) row.event='returned'
      else Object.assign(row,compare(previous.file,file))
      seen ||= !!file
      previous=row
      return row
    })
  }

  function review(rows,path,language,confirmed) {
    return {application:'LXSnapshotReel',version:'0.1.1',language,path,confirmed,rows}
  }

  function demo() {
    const a='4ad915b4f8a3d2cb3632b3b6296eecad112d4a86d18e8c0103ced1bca83f07f7'
    const b='eab731c29dd88f3f1b4827afbd53fa6847fc3f33bbbd2bab4a1b981cd38bd4b2'
    const day=n=>'2026-09-'+String(n).padStart(2,'0')
    const primary='/Studio/Atlas/Field notes.pdf'
    const sizes=[428,428,428,null,512,512,undefined,undefined,613,788]
    return sizes.map((size,i)=>{
      const id='Atlas-'+String(i+1).padStart(2,'0')
      const base=[id,day(i+2)+'T08:30:00Z']
      const rows=[['snapshot','time','path','size','mtime','sha256','coverage']]
      if(size===null) rows.push([...base,'','','','','missing'])
      else {
        const flag=i===7?'partial':'complete'
        if(size) rows.push([...base,primary,size*1024,day(i<3?1:i===5?5:i+1),[a,b,b][i] || '',flag])
        if(i>=6) rows.push([...base,'/Studio/Archive/Field notes.pdf',524288,day(5),'',flag])
        rows.push([...base,'/Studio/Atlas/Site map.svg',25600+i*384,day(i+1),'',flag])
        rows.push([...base,'/Studio/Atlas/Readme.txt',1640,day(1),'',flag])
      }
      return {name:'atlas-'+day(i+2)+'.csv',text:csv(rows)}
    })
  }
  return {limits,readBatch,timeline,review,csv,demo,instant}
})()
if(typeof module!=='undefined') module.exports=Reel
