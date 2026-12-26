'use strict'
// The same engine runs in the browser and in the command-line adapter.
const Spindle = (() => {
 const maxBytes=8*1024*1024, methods='get put post delete options head patch trace'.split(' ')
 const schema='https://schema.getpostman.com/json/collection/v2.1.0/collection.json'
 const marker='LXSpecSpindle/1 '
 const object=x=>x!==null && typeof x==='object' && !Array.isArray(x)
 const own=(x,k)=>Object.hasOwn(x,k)
 const fail=code=>{throw new Error(code)}
 const need=(ok,code='SPEC')=>{if(!ok)fail(code)}
 const size=s=>new TextEncoder().encode(s).length
 const print=x=>JSON.stringify(x,null,2)+'\n'
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 function parse(s){
  need(typeof s==='string' && size(s)<=maxBytes,'LIMIT')
  try{return JSON.parse(s.replace(/^\uFEFF/,''))}catch{fail('JSON')}
 }
 function guard(root,refs){
  const done=new WeakSet(), active=new WeakSet(), cache=new Map()
  let visits=0, work=0
  function target(ref){
   if(cache.has(ref))return cache.get(ref)
   need(typeof ref==='string' && ref.startsWith('#'),'EXTERNAL')
   let path
   try{path=decodeURIComponent(ref.slice(1))}catch{fail('POINTER')}
   need(!path || path.startsWith('/'),'POINTER')
   let node=root
   for(const part of path.split('/').slice(1)){
    need(!/~(?![01])/.test(part),'POINTER')
    const k=part.replace(/~1/g,'/').replace(/~0/g,'~')
    need(node!==null && typeof node==='object' && own(node,k) &&
      (!Array.isArray(node)||/^(0|[1-9]\d*)$/.test(k)),'POINTER')
    node=node[k]
   }
   need(object(node),'POINTER')
   cache.set(ref,node)
   return node
  }
  function visit(node,depth){
   need(++visits<=180000 && depth<=64,'LIMIT')
   if(typeof node==='number')need(Number.isFinite(node),'JSON')
   if(!node || typeof node!=='object')return
   need(!active.has(node),'CYCLE')
   if(done.has(node))return
   active.add(node)
   if(refs && own(node,'$ref'))visit(target(node.$ref),depth+1)
   for(const v of Object.values(node))visit(v,depth+1)
   active.delete(node)
   done.add(node)
  }
  visit(root,0)
  function resolve(node){
   for(let i=0;object(node)&&own(node,'$ref');i++){
    need(i<64,'LIMIT')
    node=target(node.$ref)
   }
   need(object(node))
   need(++work<=40000,'LIMIT')
   return node
  }
  return resolve
 }
 // Inputs are synthetic only. Reserve risky names and suppress common credential shapes.
 const risky=/pass(word|phrase|wd|code)|^pass$|secret|token|auth|api[-_ ]?key|private[-_ ]?key|cookie|session|credential|signature|access[-_ ]?key|bearer|^key$|^pin$|^pwd$/i
 const dangerous=/\{\{|\}\}|(?:bearer|basic)\s+\S+|(?:https?|file):\/\/|-----BEGIN|(?:pass(?:word)?|secret|token|key)\s*[:=]|[\u0000-\u0008\u000b\u000c\u000e-\u001f]/i
 const literal={test:s=>dangerous.test(s)||/[A-Za-z0-9_+/=-]{32,}/.test(s)}
 const questionable=s=>dangerous.test(s)||s.split('/').some(v=>v.length>=32&&/\d/.test(v)&&/[A-Za-z]/.test(v)&&/^[a-zA-Z0-9_+=-]+$/.test(v))
 function clean(value,name='',depth=0){
  need(depth<48,'LIMIT')
  if(risky.test(name))return '[redacted]'
  if(typeof value==='string')return literal.test(value)?'[redacted]':value
  if(Array.isArray(value))return value.map(v=>clean(v,'',depth+1))
  if(object(value))return Object.fromEntries(Object.entries(value).map(([k,v])=>{
   need(!questionable(k),'UNSAFE')
   return [k,clean(v,k,depth+1)]
  }))
  return value
 }
 function label(s){
  need(typeof s==='string' && s.length>0 && s.length<=180 && !questionable(s) && !/[\r\n\t]/.test(s),'UNSAFE')
  return s
 }
 function route(method,path,id,data){
  need(typeof path==='string' && /^\/(?!\/)/.test(path) && path.length<=1024 &&
    !/[\s?#\\\u0000-\u001f]/.test(path) && !questionable(path) &&
    !/[{}]/.test(path.replace(/\{[\w.-]+\}/g,'')),'PATH')
  need(methods.includes(method.toLowerCase()),'BASE')
  if(id)label(id)
  return {key:method+' '+path,method,path,id,data}
 }
 const names=path=>[...new Set(Array.from(path.matchAll(/\{([\w.-]+)\}/g),m=>m[1]))]
 const valueText=v=>typeof v==='string'?v:JSON.stringify(v)
 function parameters(entries){
  return Object.fromEntries(entries.map(([k,v])=>[label(k),valueText(clean(v,k))]))
 }
 function extract(doc){
  need(object(doc) && typeof doc.openapi==='string' && /^3\.[01]\.\d+$/.test(doc.openapi),'VERSION')
  need(object(doc.paths))
  const deref=guard(doc,true),ops=[]
  let budget=0
  function meter(v){budget+=JSON.stringify(v).length;need(budget<=maxBytes,'LIMIT');return v}
  function sample(raw,depth=0){
   need(depth<=32,'LIMIT')
   const s=deref(raw)
   if(s.format==='password'||s.writeOnly)return '[redacted]'
   for(const k of ['example','default'])if(own(s,k))return meter(s[k])
   for(const k of ['examples','enum'])if(Array.isArray(s[k])&&s[k].length)return meter(s[k][0])

   const type=Array.isArray(s.type)?s.type[0]:s.type
   if(type==='object'||s.properties){
    const pairs=[]
    for(const [k,v] of Object.entries(s.properties||{})){
     if(!deref(v).readOnly)pairs.push([meter(k),sample(v,depth+1)])
    }
    return Object.fromEntries(pairs)
   }
   if(type==='array')return s.items?[sample(s.items,depth+1)]:[]
   if(type==='boolean')return false
   if(type==='number'||type==='integer')return 0
   if(type==='null')return null
   return ''
  }
  function example(x,fallback){
   if(own(x,'example'))return meter(x.example)
   if(object(x.examples))for(const e of Object.values(x.examples)){
    const v=deref(e)
    need(!own(v,'externalValue'),'EXTERNAL')
    if(own(v,'value'))return meter(v.value)
   }
   return x.schema?sample(x.schema):fallback
  }
  for(const [path,value] of Object.entries(doc.paths)){
   if(path.startsWith('x-'))continue
   need(path.startsWith('/'),'PATH')
   const item=deref(value)
   for(const m of methods){
    if(!own(item,m))continue
    need(ops.length<1000,'LIMIT')
    const op=deref(item[m]),params=new Map()
    for(const owner of [item,op]){
     if(!own(owner,'parameters'))continue
     need(Array.isArray(owner.parameters))
     const seen=new Set()
     for(const raw of owner.parameters){
      const v=deref(raw)
      if(!['path','query'].includes(v.in))continue
      const k=v.in+':'+label(v.name)
      need(!seen.has(k));seen.add(k);params.set(k,v)
     }
    }
    const query=[],vars=[]
    for(const v of params.values()){
     if(v.in==='query')query.push([v.name,example(v,'')])
    }
    for(const key of names(path)){
     const p=params.get('path:'+key)
     vars.push([key,p?example(p,''): ''])
    }
    const data={vars:parameters(vars),query:parameters(query)}
    if(own(op,'requestBody')){
     const media=deref(op.requestBody).content
     need(object(media),'MEDIA')
     const kind=Object.keys(media).find(k=>/^application\/json$/i.test(k))||
      Object.keys(media).find(k=>/^application\/[\w.-]+\+json$/i.test(k))
     need(kind,'MEDIA')
     data.body=clean(example(deref(media[kind]),{}))
     data.media=kind
    }
    if(own(op,'operationId'))label(op.operationId)
    ops.push(meter(route(m.toUpperCase(),path,op.operationId||'',data)))
   }
  }
  return ops
 }
 function asItem(op){
  const {id,path,method,key,data,base}=op
  const pathText=path.replace(/\{([\w.-]+)\}/g,':$1')
  const pairs=o=>Object.entries(o).map(([key,value])=>({key,value}))
  const query=pairs(data.query),variable=pairs(data.vars)
  const suffix=query.map(({key,value})=>encodeURIComponent(key)+'='+encodeURIComponent(value)).join('&')
  const url={raw:'{{baseUrl}}'+pathText+(suffix?'?'+suffix:''),host:['{{baseUrl}}'],path:pathText.slice(1).split('/'),query,variable}
  const request={method,url,description:marker+JSON.stringify({id,path,base:base||data})}
  if(own(data,'body')){
   request.header=[{key:'Content-Type',value:data.media||'application/json'}]
   request.body={mode:'raw',raw:JSON.stringify(data.body,null,2),options:{raw:{language:'json'}}}
  }
  return {name:id||key,request}
 }
 function collection(ops){
  need(ops.length<=1000,'LIMIT')
  const result={info:{name:'LXSpecSpindle',schema},variable:[{key:'baseUrl',value:'https://example.invalid'}],item:ops.map(asItem)}
  need(size(print(result))<=maxBytes,'LIMIT')
  return result
 }
function readBase(input){
  if(input===undefined)return []
  need(object(input)&&Array.isArray(input.item),'BASE')
  guard(input,false)
  const ops=[]
  function pairs(list=[]){
   need(Array.isArray(list),'BASE')
   const result=parameters(list.map(p=>{
    need(object(p)&&typeof p.key==='string'&&!p.disabled,'BASE')
    return [p.key,p.value??'']
   }))
   need(Object.keys(result).length===list.length,'BASE')
   return result
  }
  function walk(list){
   for(const item of list){
    need(object(item),'BASE')
    if(Array.isArray(item.item)&&!item.request){walk(item.item);continue}
    need(ops.length<1000,'LIMIT')
    const r=item.request
    need(object(r)&&typeof r.method==='string'&&(object(r.url)||typeof r.url==='string'),'BASE')
    const url=object(r.url)?r.url:{raw:r.url}
    const [raw,search]=(typeof url.raw==='string'?url.raw:'').split('?')
    let path
    if(Array.isArray(url.path)){
     need(url.path.every(s=>typeof s==='string'),'BASE')
     path='/'+url.path.join('/')
    }else if(typeof url.path==='string')path='/'+url.path.replace(/^\//,'')
    else path=raw.replace(/^(?:https?:\/\/[^/]+|\{\{[\w.-]+\}\})/i,'')
    const rendered=path
    path=path.replace(/:([\w.-]+)/g,'{$1}')
    const query=url.query??Array.from(new URLSearchParams(search||''),([key,value])=>({key,value}))
    const data={vars:pairs(url.variable),query:pairs(query)}
    if(r.body!=null){
     need(object(r.body)&&r.body.mode==='raw'&&typeof r.body.raw==='string','BASE')
     let v
     try{v=parse(r.body.raw)}catch{fail('BASE')}
     guard(v,false)
     data.body=clean(v)
     const type=Array.isArray(r.header)?r.header.find(h=>h?.key?.toLowerCase?.()==='content-type')?.value:null
     data.media=typeof type==='string'&&/^application\/(?:[\w.-]+\+)?json$/i.test(type)?type:'application/json'
    }
    const desc=object(r.description)?r.description.content:r.description
    let id='',base
    if(typeof desc==='string' && desc.startsWith(marker)){
     const meta=parse(desc.slice(marker.length))
     guard(meta,false)
     need(object(meta)&&typeof meta.id==='string'&&object(meta.base)&&object(meta.base.query)&&object(meta.base.vars),'BASE')
     id=meta.id
     if(typeof meta.path==='string' && meta.path.replace(/\{([\w.-]+)\}/g,':$1')===rendered)path=meta.path
     const b=meta.base
     base={vars:parameters(Object.entries(b.vars)),query:parameters(Object.entries(b.query))}
     if(own(b,'body')){
      base.body=clean(b.body)
      base.media=typeof b.media==='string'&&/^application\/(?:[\w.-]+\+)?json$/i.test(b.media)?b.media:'application/json'
     }
    }
    const op=route(r.method.toUpperCase(),path,id,data)
    // An unmarked collection has no known upstream values.
    ops.push({...op,base:base||{vars:{},query:{}}})
   }
  }
  walk(input.item)
  return ops
 }
 function reconcile(next,old,policy){
  const result=structuredClone(next.data), manual=[]
  for(const group of ['vars','query']){
   const fresh=new Map(Object.entries(result[group]))
   for(const [name,value] of Object.entries(old.data[group])){
    const changed=!own(old.base[group],name)||old.base[group][name]!==value
    if(changed)manual.push(group+'.'+name)
    if(group==='vars'&&!fresh.has(name))continue
    if(policy==='local'||(policy==='smart'&&changed))fresh.set(name,value)
   }
   if(group==='query')for(const name of Object.keys(old.base.query)){
    if(!own(old.data.query,name)){
     manual.push('query.'+name)
     if(policy!=='spec')fresh.delete(name)
    }
   }
   result[group]=Object.fromEntries(fresh)
  }
  const edited=!same(old.data.body,old.base.body)
  if(edited)manual.push('body')
  if(policy==='local'||(policy==='smart'&&edited)){
   if(own(old.data,'body')){
    result.body=old.data.body
    result.media=next.data.media||old.data.media
   }else if(edited){
    delete result.body;delete result.media
   }
  }
  return {result,manual}
 }
 function review(doc,input,plan={}){
  need(object(plan)&&Object.keys(plan).every(k=>['choices','strategy','hold'].includes(k)),'PLAN')
  const {strategy='smart',choices={},hold=false}=plan
  const modes=['smart','local','spec']
  need(modes.includes(strategy)&&object(choices)&&typeof hold==='boolean','PLAN')
  const next=extract(doc),prior=readBase(input),rows=[],out=[],allowed=new Set()
  // Index both ways before selecting anything. A second claimant taints the whole pairing.
  function index(list,field){
   const map=new Map()
   for(const op of list)if(op[field]){
    if(!map.has(op[field]))map.set(op[field],[])
    map.get(op[field]).push(op)
   }
   return map
  }
  const ids=index(prior,'id'),keys=index(prior,'key'),newIds=index(next,'id')
  const claims=new Map(),collisions=new Set()
  const candidates=next.map(op=>{
   const set=new Set([...(ids.get(op.id)||[]),...(keys.get(op.key)||[])])
   if(set.size>1 || newIds.get(op.id)?.length>1)collisions.add(op)
   for(const old of set){
    if(claims.has(old)){collisions.add(op);collisions.add(claims.get(old))}
    claims.set(old,op)
   }
   return [...set]
  })
  const taken=new Set()
  next.forEach((op,i)=>{
   const hits=candidates[i],old=hits[0],key=op.key
   if(collisions.has(op)){
    rows.push({key,status:'conflict',next:op,candidates:hits.map(x=>x.key),manual:[]})
    return
   }
   if(!old){
    rows.push({key,status:'added',next:op,result:op,manual:[]})
    out.push(op);return
   }
   taken.add(old)
   const policy=own(choices,key)?choices[key]:strategy
   need(modes.includes(policy),'PLAN');allowed.add(key)
   const {result:data,manual}=reconcile(op,old,policy)
   const result={...op,data,base:op.data}
   const status=old.id===op.id&&old.key===key&&same(old.base,op.data)&&!manual.length?'same':'changed'
   const match=old.id&&op.id===old.id?'id':'route'
   rows.push({key,status,old,next:op,result,match,manual,policy})
   out.push(result)
  })
  for(const old of prior){
   if(taken.has(old))continue
   const key=old.key,locked=claims.has(old)||keys.get(key).length>1
   const policy=locked?'keep':own(choices,key)?choices[key]:'keep'
   if(!locked)allowed.add(key)
   need(['keep','drop'].includes(policy),'PLAN')
   if(policy==='keep')out.push(old)
   rows.push({key,status:locked?'held':'removed',old,result:policy==='keep'?old:null,policy,manual:[]})
  }
  need(Object.keys(choices).every(k=>allowed.has(k)),'PLAN')
  const conflicts=collisions.size
  return {rows,conflicts,collection:conflicts&&!hold?null:collection(out)}
 }
 return {review,parse,print,maxBytes}
})()
if(typeof module!=='undefined')module.exports=Spindle
