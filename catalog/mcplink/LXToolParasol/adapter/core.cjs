'use strict'
const Parasol = (() => {
  const messages = {
    shape:['Check the required fields and remove unsupported keys.', '请核对必填项并移除不支持的字段。'],
    server:['Use 1–64 letters (A–Z, a–z), digits, _ or - for the server.', '服务器名限 1–64 个英文字母、数字、下划线或短横线。'],
    list:['Use up to 128 unique names per list (1–128 letters A–Z or a–z, digits, dot, _ or -). Supply at least one tool.', '每个列表最多 128 个不同名称，每个名称限 1–128 个英文字母、数字、点、下划线或短横线。名册不能为空。'],
    bool:['Use true or false for enabled.', 'enabled 只接受 true 或 false。'],
    edits:['Show and hide must be disjoint subsets of the roster.', '显示和隐藏列表只能包含名册中的工具，且不能重叠。'],
    syntax:['Unsupported or duplicate field. Use one switch per line and double-quoted names.', '字段重复或语法不支持。每行一个开关字段，名称请用英文双引号。'],
    header:['The optional first table header must match the server.', '可选的首行表头必须与服务器名称一致。'],
    file:['Invalid or oversized JSON, duplicate keys or too many levels. Open a saved workspace.', 'JSON 无效、过大、字段重复或嵌套过深。请选择已保存的方案文件。'],
    mode:['Use 1–4 modes with distinct names of 1–32 characters and a valid selection.', '请保留 1–4 个名称各异的方案，每个名称限 1–32 个字符，并选择其中一个。']
  }
  function fail(code,line=0) {
    const e = new Error(messages[code][0])
    e.reason = code
    e.line = line
    throw e
  }
  function explain(e,lang) {
    const zh = lang==='zh-CN'
    const msg = (messages[e.reason] || messages.shape)[Number(zh)]
    return e.line ? (zh ? '第 '+e.line+' 行 · ' : 'Line '+e.line+' · ')+msg : msg
  }
  function shape(v,keys,required=[]) {
    if (!v || Object.getPrototypeOf(v)!==Object.prototype ||
      Object.keys(v).some(k=>!keys.includes(k)) || required.some(k=>!Object.hasOwn(v,k))) fail('shape')
  }
  function list(v,roster=false) {
    if (!Array.isArray(v) || (roster && !v.length) || v.length>128 || new Set(v).size!==v.length ||
      v.some(x=>typeof x!=='string'|| !/^[a-zA-Z0-9_.-]{1,128}$/.test(x) || /^\.+$/.test(x))) fail('list')
  }
  const fields = ['enabled','enabled_tools','disabled_tools']
  function switches(v,keys) {
    shape(v,keys)
    for(const [key,value] of Object.entries(v)) {
      if(key==='enabled') {
        if(typeof value!=='boolean') fail('bool')
      } else list(value)
    }
  }
  function inspect(tools,p) {
    const allow = p.enabled_tools
    const deny = p.disabled_tools || []
    const eligible = tools.filter(x=>(!allow || allow.includes(x)) && !deny.includes(x))
    const overlap = (allow || []).filter(x=>deny.includes(x))
    const unknown = [...new Set([...(allow || []), ...deny])].filter(x=>!tools.includes(x))
    return {eligible, visible:p.enabled===false ? [] : eligible, issues:{overlap,unknown}}
  }
  const format = value=>Array.isArray(value) ? '['+value.map(x=>JSON.stringify(x)).join(', ')+']' : String(value)
  function evaluate(input,edits={}) {
    shape(input,['server','tools','current'],['server','tools'])
    const {server,tools,current={}}=input
    if(typeof server!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(server)) fail('server')
    list(tools,true)
    switches(current,fields)
    switches(edits,['enabled','show','hide'])
    const {show=[],hide=[]}=edits
    if([...show,...hide].some(x=>!tools.includes(x)) || show.some(x=>hide.includes(x))) fail('edits')
    const policy={...current}
    if ('enabled' in edits && edits.enabled !== (current.enabled ?? true)) policy.enabled=edits.enabled
    // Keep an open catalog open and an explicit allow list closed to future names.
    const allow=current.enabled_tools
    if(allow) policy.enabled_tools=allow.filter(x=>!hide.includes(x)).concat(show.filter(x=>!allow.includes(x)))
    const deny=current.disabled_tools || []
    const blocked=deny.filter(x=>!show.includes(x))
    if(!allow) blocked.push(...hide.filter(x=>!deny.includes(x)))
    if(blocked.length || current.disabled_tools) policy.disabled_tools=blocked
    switches(policy,fields)
    const before=inspect(tools,current)
    const after=inspect(tools,policy)
    return diff(server,current,policy,before,after)
  }
  function between(input,from,to) {
    const prev=evaluate(input,from)
    const goal=evaluate(input,to)
    const policy={...goal.policy}
    // An applied mode can materialize implicit defaults in the user's table.
    if ('enabled' in prev.policy && !('enabled' in policy)) policy.enabled=true
    if ('disabled_tools' in prev.policy && !('disabled_tools' in policy)) policy.disabled_tools=[]
    return diff(input.server,prev.policy,policy,inspect(input.tools,prev.policy),inspect(input.tools,policy))
  }
  function diff(server,current,policy,before,after) {
    const changes={
      shown:after.visible.filter(x=>!before.visible.includes(x)),
      hidden:before.visible.filter(x=>!after.visible.includes(x))
    }
    const changed=fields.filter(key=>format(current[key])!==format(policy[key]))
    const snippet=changed.map(key=>key+' = '+format(policy[key])).join('\n')
    return {server,policy,...after,before,changes,changed,snippet}
  }

  // Deliberately small TOML subset. Never ignore unknown fields or extra sections.
  function parseFields(text,server) {
    if(typeof text!=='string' || text.length>65536) fail('syntax')
    const out={}
    let first=true
    text.split(/\r?\n/).forEach((raw,i)=>{
      if(/[\r\x00-\x08\x0b-\x1f\x7f]/.test(raw)) fail('syntax',i+1)
      const line=raw.split('#')[0].replace(/^[ \t]+|[ \t]+$/g,'')
      if(!line) return
      const header=first && line.startsWith('[')
      first=false
      if(header) {
        if(line!=='[mcp_servers.'+server+']') fail('header',i+1)
        return
      }
      const m=/^(enabled|enabled_tools|disabled_tools)[ \t]*=[ \t]*(.+)$/.exec(line)
      if(!m || Object.hasOwn(out,m[1])) fail('syntax',i+1)
      const [,key,value]=m
      if(key==='enabled') {
        if(!/^(true|false)$/.test(value)) fail('bool',i+1)
      } else if(!/^\[[ \t]*(?:"[A-Za-z0-9._-]+"[ \t]*(?:,[ \t]*"[A-Za-z0-9._-]+"[ \t]*)*)?\]$/.test(value)) fail('syntax',i+1)
      out[key]=JSON.parse(value)
      try { switches(out,fields) } catch(e) {e.line=i+1;throw e}
    })
    return out
  }

  // JSON.parse validates the grammar. Check decoded keys too, before using the result.
  function parseJSON(text) {
    if(typeof text!=='string' || text.length>262144) fail('file')
    let obj
    try {obj=JSON.parse(text)} catch {fail('file')}
    const stack=[]
    for(const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}\[\]]/g)) {
      if(token==='{'||token==='[') stack.push(new Set())
      else if(token==='}'||token===']') stack.pop()
      else if(token.endsWith(':')) {
        const key=JSON.parse(token.slice(0,-1))
        if(stack.at(-1).has(key)) fail('file')
        stack.at(-1).add(key)
      }
      if(stack.length>16) fail('file')
    }
    return obj
  }
  function checkBook(book) {
    const keys=['version','server','tools','current','modes','active']
    shape(book,[...keys,'sample'],keys)
    if('sample' in book && typeof book.sample!=='boolean') fail('file')
    const {server,tools,current,modes,active}=book
    if(book.version!==1 || !Array.isArray(modes) || modes.length<1 || modes.length>4 ||
      !Number.isInteger(active) || active<0 || active>=modes.length) fail('mode')
    const names=new Set()
    for(const mode of modes) {
      shape(mode,['name','edits','label'],['name','edits'])
      if('label' in mode && !['research','writing','reviewing','default'].includes(mode.label)) fail('file')
      const {name,edits}=mode
      if(typeof name!=='string'|| !name || name!==name.trim() || name.length>32 ||
        /[\p{Cc}\p{Cf}\p{Cs}<>]/u.test(name)||names.has(name)) fail('mode')
      names.add(name)
      evaluate({server,tools,current},edits)
    }
    return book
  }
  return {evaluate,between,parseFields,parseJSON,checkBook,explain,format}
})()
if(typeof module!=='undefined') module.exports=Parasol
