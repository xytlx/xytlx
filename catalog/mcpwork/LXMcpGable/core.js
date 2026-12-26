'use strict'
// No host configuration is loaded. The reader accepts only the supplied text.
const Gable = (() => {
  const object = () => Object.create(null)
  const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v)
  const own = (o,k) => Object.hasOwn(o,k)
  const entries = Object.entries
  const quote = v => JSON.stringify(v).replace(/\u007f/g,'\\u007f')
  const key = k => /^[A-Za-z0-9_-]+$/.test(k) ? k : quote(k)
  const placeholder = '<REPLACE_ME>'

  // One cursor for both small grammars. Keep errors independent of raw input.
  function parse(text) {
    let i = 0, count = 0
    function fail(code='syntax', pos=i) {
      const lines=text.slice(0,pos).split('\n')
      throw Object.assign(new Error(code),{code,line:lines.length,column:lines.at(-1).length+1})
    }
    if(text.length>262144) fail('limit')
    text=text.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n')
    if(!text.trim()) fail('empty')
    const json=/^[ \t\n\r]*\{/.test(text)
    const take = c => text[i]===c && (++i>0)
    function need(c) { if(!take(c)) fail() }
    function skip(lines=false) {
      while(i<text.length){
        if(/[ \t]/.test(text[i]) || (json && text[i]==='\r') || ((json||lines)&&text[i]==='\n')) i++
        else if(!json && lines && take('#')){
          while(i<text.length && text[i]!=='\n') i++
        } else break
      }
    }
    function string() {
      const delimiter=text[i++]
      if(delimiter!=='"' && (json||delimiter!=="'")) fail()
      let result=''
      while(i<text.length){
        const c=text[i++]
        if(c===delimiter){
          if(/[\uD800-\uDFFF]/u.test(result)) fail()
          return result
        }
        if(c==='\\' && delimiter==='"'){
          const e=text[i++]
          const simple={n:'\n',r:'\r',t:'\t',b:'\b',f:'\f','"':'"','\\':'\\'}
          if(own(simple,e)) result+=simple[e]
          else if(json && e==='/') result+='/'
          else if(e==='u'||(!json&&e==='U')){
            const size=e==='u'?4:8, hex=text.slice(i,i+size)
            if(hex.length!==size||!/^[a-f0-9]+$/i.test(hex)) fail()
            const point=parseInt(hex,16)
            if(point>0x10ffff || (!json&&point>=0xd800&&point<=0xdfff)) fail()
            result+=String.fromCodePoint(point)
            i+=size
          } else fail()
        } else {
          if((c<' ' && (json||c!=='\t')) || (!json&&c==='\x7f')) fail()
          result+=c
        }
      }
      fail()
    }
    function name(){
      if(json || text[i]==='"'||text[i]==="'") return string()
      const start=i
      while(i<text.length && /[\w-]/.test(text[i])) i++
      if(i===start) fail()
      return text.slice(start,i)
    }
    function put(o,k,v,pos){
      if(own(o,k)) fail('duplicate',pos)
      o[k]=v
    }
    function value(depth=0) {
      if(depth>32||++count>10000) fail('limit')
      skip()
      if(take('{')){
        const obj=object()
        skip()
        if(!take('}')) for(;;){
          const pos=i,k=name()
          skip()
          need(json?':':'=')
          put(obj,k,value(depth+1),pos)
          skip()
          if(take('}')) break
          need(',')
          skip()
        }
        return obj
      }
      if(take('[')){
        const list=[]
        skip(true)
        if(!take(']')) for(;;){
          list.push(value(depth+1))
          skip(true)
          if(take(']')) break
          need(',')
          skip(true)
          if(!json&&take(']')) break
        }
        return list
      }
      if(text[i]==='"'||(!json&&text[i]==="'")) return string()
      const token=/true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
      token.lastIndex=i
      const m=token.exec(text)
      if(!m || (!json&&m[0]==='null')) fail()
      i=token.lastIndex
      return JSON.parse(m[0])
    }
    function toml(){
      const root=object(), defined=new Set(), tables=new Set([root])
      let table=root
      skip(true)
      while(i<text.length){
        const pos=i
        if(take('[')){
          table=root
          let depth=0
          do {
            if(++depth>16) fail('limit')
            skip()
            const k=name()
            if(!own(table,k)){
              table[k]=object()
              tables.add(table[k])
            }
            table=table[k]
            if(!tables.has(table)) fail('duplicate',pos)
            skip()
          } while(take('.'))
          need(']')
          if(defined.has(table)) fail('duplicate',pos)
          defined.add(table)
        } else {
          const k=name()
          skip()
          need('=')
          put(table,k,value(),pos)
        }
        skip()
        if(i<text.length&&text[i]!=='#'&&text[i]!=='\n') fail()
        skip(true)
      }
      return root
    }
    const root=json?value():toml()
    skip(true)
    if(i!==text.length) fail()
    const id=json?'mcpServers':'mcp_servers'
    if(!isMap(root[id])) fail('root',0)
    if(Object.keys(root[id]).length>300) fail('limit',0)
    return {json,entries:entries(root[id]), extra:Object.keys(root).filter(k=>k!==id)}
  }

  const sensitive = /token|pass(?:word|wd|phrase)?|secret|auth|api[-_]?key|cookie|credential|signature|private[-_]?key|(?:^|[-_])key$|session|bearer/i
  const secretValue = /(?:(?:^|\s)--?[\w-]*(?:token|pass(?:word|wd|phrase)?|secret|auth|key|cookie|credential|header|session)s?\s+|\b(?:bearer|basic)\s+\S|(?:secret|token|key|password|auth|cookie)[\w-]*\s*[:=]|(?:sk[-_]|gh[pousr]_|github_pat_|xox[baprs]-|AKIA|eyJ)[\w.-]{5,}|[\w-]{32,}|:\/\/[^\s/]*@|[?&][^ ]+=|\$\{)/i
  function maskArgs(args) {
    let next=false
    return args.map(arg=>{
      if(next) { next=false; return placeholder }
      if(/^(?:bearer|basic|token|password|api[-_]?key|secret|authorization:?)$/i.test(arg)){next=true;return arg}
      const flag=/^(-{1,2}[\w-]+)(.*)$/s.exec(arg)
      if(flag && (sensitive.test(flag[1]) || /^(-H|--headers?|-p|-u|--user|--env|-e)$/i.test(flag[1]))){
        if(!flag[2]) { next=true; return arg }
        return flag[1]+'='+placeholder
      }
      return secretValue.test(arg)||/^(?:[A-Z_]+)=|^(?:cookie|x-auth|authorization):/i.test(arg) ? placeholder : arg
    })
  }

  function inspect(name,input,json) {
    const fields=[], target=object()
    const server={name,mode:'stdio',enabled:true,fields,target,blocked:false}
    function add(from,to,before,after,state='mapped',reason=''){
      fields.push({from,to,before,after,state,reason})
      if(state==='blocked') server.blocked=true
    }
    const block=(field,reason)=>add(field,'','','','blocked',reason)
    function omit(path,v){
      if(isMap(v)&&Object.keys(v).length){
        for(const [k,item] of entries(v)) omit(path+'.'+k,item)
      } else add(path,'','','','omitted',sensitive.test(path)?'credential':'unsupported')
    }
    if(!/^[a-zA-Z0-9_:@/.-]+$/.test(name)) block(json?'mcpServers':'mcp_servers','name')
    if(!isMap(input)){
      block(json?'mcpServers':'mcp_servers','object')
      return server
    }
    const has=k=>own(input,k)
    const http=json?['http','streamable-http'].includes(input.type):has('url')
    server.mode=http?'http':'stdio'
    const mixed=has('command')&&has('url')
    if(mixed){
      block('command','mixed')
      block('url','mixed')
    }
    if(json){
      if(has('type') && !http && input.type!=='stdio') block('type','transport')
      else if(!has('type')&&has('url')) block('type','explicit')
      else if(!mixed) add('type',http?'url':'command',has('type')?input.type:'stdio',server.mode,'derived','infer')
    } else if(!mixed) {
      target.type=server.mode
      add(http?'url':'command','type',server.mode,server.mode,'derived','infer')
    }
    if(!has(http?'url':'command')) block(http?'url':'command','required')
    const headers=json?'headers':'http_headers'
    for(const [k,v] of entries(input)){
      if(mixed&&(k==='command'||k==='url')) continue
      if(k==='transport'||(!json&&k==='type')){block(k,'transport');continue}
      if(json&&k==='type') continue
      if(k==='enabled'||k==='disabled'){
        if(has('enabled')&&has('disabled')&&input.enabled===input.disabled){block(k,'switches');continue}
        if(typeof v!=='boolean') block(k,'boolean')
        else {
          server.enabled=k==='enabled'?v:!v
          add(k,'',String(v),'','selection','selection')
        }
        continue
      }
      if((http&&['command','args','env','cwd','env_vars'].includes(k))||
         (!http&&['url','headers','http_headers','env_http_headers','bearer_token_env_var'].includes(k))){
        if(!fields.some(f=>f.from===k&&f.state==='blocked')) block(k,'mixed')
        continue
      }
      if(k==='command'||k==='url'){
        if(typeof v!=='string'||!v.trim()||/[\x00-\x1f\x7f]/.test(v)){block(k,'string');continue}
        let masked=secretValue.test(v)
        if(http){
          try{
            if(!/^https?:\/\/[^/\s\\?#]/i.test(v)||/[\s\\]/.test(v)) throw new Error()
            const url=new URL(v)
            masked ||= !!(url.username||url.password||v.includes('?')||v.includes('#')||/\/(?:key|token|auth|secret|bearer)\//i.test(v))
          }catch{block(k,'url');continue}
        }
        const val=masked?(http?'https://replace.invalid/mcp':placeholder):v
        target[k]=val
        add(k,k,masked?'':v,val,masked?'masked':'mapped',masked?'replace':'')
      } else if(k==='args'){
        if(!Array.isArray(v)||v.some(a=>typeof a!=='string'||a.includes('\0'))){block(k,'array');continue}
        target.args=maskArgs(v)
        const changed=target.args.some((arg,i)=>arg!==v[i]||arg===placeholder)
        add(k,k,changed?'':quote(v),quote(target.args),changed?'masked':'mapped',changed?'replace':'')
      } else if(k==='env'||k===headers){
        const dst=k==='env'?k:json?'http_headers':'headers'
        if(!isMap(v)){block(k,'object');continue}
        const map=object(), seen=new Set()
        for(const [prop,value] of entries(v)){
          const path=k+'.'+prop
          if(typeof value!=='string'||(k==='env'?!/^[A-Za-z_][A-Za-z0-9_]*$/.test(prop):!/^[A-Za-z0-9_-]+$/.test(prop))){
            block(path,'pair')
          }else if(k===headers&&seen.has(prop.toLowerCase())) block(path,'header')
          else {
            seen.add(prop.toLowerCase())
            map[prop]=placeholder
            add(path,dst+'.'+prop,'',placeholder,'masked','replace')
          }
        }
        if(!Object.keys(v).length) add(k,dst,'{}','{}')
        target[dst]=map
      } else omit(k,v)
    }
    return server
  }

  function read(text){
    const parsed=parse(text)
    return {json:parsed.json,extra:parsed.extra,servers:parsed.entries.map(([k,v])=>inspect(k,v,parsed.json))}
  }
  function emit(data,selected){
    const chosen=data.servers.filter(s=>!s.blocked && (selected?selected.has(s.name):s.enabled))
    if(!chosen.length) return ''
    if(!data.json) return JSON.stringify({mcpServers:Object.fromEntries(chosen.map(s=>[s.name,s.target]))},null,2)
    function tomlValue(v){
      if(isMap(v)) return '{ '+entries(v).map(([k,val])=>key(k)+' = '+quote(val)).join(', ')+' }'
      if(Array.isArray(v)) return '['+v.map(quote).join(', ')+']'
      return quote(v)
    }
    return chosen.map(s=>['[mcp_servers.'+key(s.name)+']',...entries(s.target).map(([k,v])=>k+' = '+tomlValue(v))].join('\n')).join('\n\n')
  }
  return {read,emit}
})()
if(typeof module!=='undefined') module.exports=Gable
