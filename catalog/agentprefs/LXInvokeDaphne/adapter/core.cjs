'use strict'
// Shared between the offline page and the stdio tool. No filesystem or host access.
const Daphne = (() => {
  const keys = ['visible','manual','model','honorManual','honorModel','hideWhenDisabled']
  const manualKey = 'user-invocable', modelKey = 'disable-model-invocation'
  const fields = ['name','description',manualKey,modelKey]
  const bytes = s => new TextEncoder().encode(s).length
  const plain = x => x && typeof x === 'object' && !Array.isArray(x)
  const only = (x,names) => plain(x) && Object.keys(x).every(k=>names.includes(k))
  const label = (x,n) => typeof x==='string' && x.trim() && x.length<=n &&
    !/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/u.test(x)
  function fail(code){throw new Error(code)}

  // Reject ambiguous JSON instead of accepting the last value of a policy.
  function json(s) {
    const data = JSON.parse(s), stack=[]
    let last
    for (const [token] of s.matchAll(/"(?:[^"\\]|\\.)*"|[{}:\[\]]/g)) {
      if (token==='{' || token==='[') {
        if(stack.length>=24) fail('json')
        stack.push(new Set())
      } else if(token==='}' || token===']') stack.pop()
      else if(token===':'){
        const key=JSON.parse(last), seen=stack.at(-1)
        if(seen.has(key)) fail('duplicateJSON')
        seen.add(key)
      }
      last=token
    }
    return data
  }
  function validateHosts(hosts) {
    if(!Array.isArray(hosts)||!hosts.length||hosts.length>8) fail('hosts')
    const names=new Set()
    return hosts.map(h=>{
      if(!only(h,['name',...keys]) || !label(h.name,48)) fail('hosts')
      const n=h.name.normalize('NFKC').trim().toLowerCase()
      if(names.has(n)) fail('sameHost')
      names.add(n)
      const out={name:h.name}
      for(const key of keys){
        if(h[key]!=null && typeof h[key]!=='boolean') fail('hosts')
        out[key]=h[key]??null
      }
      return out
    })
  }
  function parseHosts(s){
    if(typeof s!=='string'||bytes(s)>32768) fail('hostSize')
    let data
    try {data=json(s)} catch(e){fail(e.message==='duplicateJSON'?'duplicateJSON':'json')}
    return validateHosts(data)
  }
  const errors={
    hosts:['Use 1–8 hosts with a name (1–48 characters) and only the listed true, false or null settings.','请填写 1–8 个宿主，每个名称 1–48 个字符。仅使用表内字段，值为 true、false 或 null。'],
    sameHost:['Give each host a distinct name.','请为每个宿主填写不同的名称。'],
    json:['Check JSON brackets, double quotes and commas.','请检查 JSON 的括号、双引号和逗号。'],
    duplicateJSON:['Remove duplicate JSON keys.','请删除重复的 JSON 键。'],
    hostSize:['Use a host table up to 32 KiB.','宿主表不能超过 32 KiB。'],
    documents:['Choose 1–40 UTF-8 documents with valid file labels up to 255 characters.','请选择 1–40 份 UTF-8 文档，文件标识须有效且不超过 255 个字符。'],
    size:['Limit each document to 128 KiB and the batch to 512 KiB.','单份文档上限 128 KiB，合计上限 512 KiB。'],
    args:['Supply documents and hosts, with optional lang set to en or zh-CN.','请提供 documents 和 hosts，可选 lang 仅接受 en 或 zh-CN。']
  }
  function errorText(code,lang){
    return (Object.hasOwn(errors,code)?errors[code]:errors.args)[Number(lang==='zh-CN')]
  }

  // Top-level scalars only. Indented content is never promoted to a policy.
  function parse(doc,id) {
    const input=doc.text.replace(/^\uFEFF/,'').split(/\r\n?|\n/)
    const end=input.findIndex((line,i)=>i>0 && /^---[ \t]*$/.test(line))
    const issues=[], lines=Object.create(null), values=Object.create(null)
    let invalid=false
    const seen=new Set()
    function note(code,field='',line=null){
      if(issues.length<32) issues.push({code,field,line})
      else if(issues.length===32) issues.push({code:'limit',field:'',line})
      if(!fields.slice(2).includes(field)) invalid=true
    }
    if(!/^---[ \t]*$/.test(input[0]) || end<0) note('fence','',1)
    else if(end>256) note('limit','',257)
    else {
      let block='', nested=false
      for(let i=1;i<end;i++){
        const raw=input[i]
        if(/^\s*(?:#.*)?$/.test(raw)) continue
        if(/^\s/.test(raw)){
          if(block==='description') values.description=true
          else if(!block && !nested) note('syntax','',i+1)
          continue
        }
        block='';nested=false
        const match=/^(?:([A-Za-z0-9_-]+)|"([A-Za-z0-9_-]+)"|'([A-Za-z0-9_-]+)')[ \t]*:(?:[ \t]+(.*))?$/.exec(raw)
        if(!match){note('syntax','',i+1);continue}
        const k=match[1]||match[2]||match[3]
        if(k.length>96){note('syntax','',i+1);continue}
        let v=(match[4]||'').trim()
        if(v.startsWith('#')) v=''
        if(v.startsWith('"')||v.startsWith("'")){
          const q=/^("[^"\\]*"|'[^']*')(?:[ \t]+#.*)?$/.exec(v)
          if(q) v=q[1]
          else if(![manualKey,modelKey].includes(k)) note('syntax','',i+1)
        } else {
          const comment=v.search(/[ \t]#/)
          if(comment>=0) v=v.slice(0,comment).trimEnd()
        }
        if(seen.has(k)){
          note('duplicate',k,i+1)
          values[k]=null
          continue
        }
        seen.add(k)
        if(fields.includes(k)) lines[k]=i+1
        if(k===modelKey || k===manualKey){
          if(!/^(true|false)$/.test(v)) {note('boolean',k,i+1); values[k]=null}
          else values[k]=v==='true'
          continue
        }
        if(/^[|>][+-]?$/.test(v) && k!=='name'){
          block=k
          continue
        }
        if(!fields.includes(k)){
          nested=!v
          if(/^[&*!]/.test(v) || /^(?:user[-_]?invoca|disable[-_]?model|allow[-_]?implicit)/i.test(k)) note('syntax',k,i+1)
          continue
        }
        if(/^(?:null|~)$/i.test(v)) v=''
        if(/^[&*!|>{\[]/.test(v) || /:\s/.test(v) && !/^["']/.test(v)) note('syntax',k,i+1)
        const scalar=v.replace(/^(['"])(.*)\1$/,'$2')
        if(k==='name' && label(scalar,96)) values.name=scalar
        if(k==='description' && scalar.trim()) values.description=true
      }
      for(const k of fields) if(!seen.has(k) || (['name','description'].includes(k) && !values[k] && values[k]!==null)) note('missing',k,lines[k]||null)
    }
    return {id,file:doc.file,name:values.name||null,lines,issues,invalid,
      declarations:{userInvocable:values[manualKey]??null,disableModelInvocation:values[modelKey]??null},
      end:issues[0]?.code==='fence'?0:Math.min(end,256)}
  }
  // Three-valued logic: a definite block dominates an unknown permission.
  const and=(...xs)=>xs.includes(false)?false:xs.includes(null)?null:true
  const not=x=>x===null?null:!x
  function assess(s,h) {
    const m=s.declarations.disableModelInvocation, u=s.declarations.userInvocable
    const restrict=and(h.honorModel,s.lines[modelKey]?m:false)
    let visible=and(h.visible,not(and(restrict,h.hideWhenDisabled)))
    let model=and(h.model,not(restrict))
    let manual=and(h.manual,not(and(h.honorManual,s.lines[manualKey]?not(u):false)))
    if(s.invalid) visible=manual=model=null
    const findings=[]
    if(m===true && model!==false) findings.push(model?'modelGap':'modelCheck')
    if(u===false && manual!==false) findings.push(manual?'manualGap':'manualCheck')
    if([visible,manual,model].includes(null)) findings.push('uncertain')
    if(manual===false&&model===false) findings.push('neither')
    const status=findings.some(x=>x.endsWith('Gap'))?'conflict':findings.includes('uncertain')?'unknown':
      findings.length||s.issues.length?'review':'ok'
    return {host:h.name,visible,manual,model,status,findings}
  }
  const advice={
    boolean:['Use unquoted true or false.','布尔值须为不带引号的 true 或 false。'],
    duplicate:['Keep one definition and check its intent.','仅保留一次定义，并核实原意。'],
    missing:['Supply or verify the missing value.','请补充或核实缺失值。'],
    syntax:['Check unsupported syntax or field spelling.','请核实不支持的语法或字段拼写。'],
    fence:['Put metadata between two --- lines at the start.','请将前置字段放在文件开头的两行 --- 之间。'],
    limit:['Simplify the header to 256 lines or fewer and review additional errors.','请将前置字段缩减到 256 行以内，并复查其余问题。'],
    modelGap:['Model invocation remains allowed. Set a host restriction before migration.','模型仍可自主调用。迁移前请在宿主上另设限制。'],
    manualGap:['Manual invocation remains allowed. Restrict the user entry point.','用户仍可手动调用。请在宿主上限制手动入口。'],
    modelCheck:['Verify that the host blocks automatic invocation.','请核实宿主能否阻止模型自主调用。'],
    manualCheck:['Verify that the host blocks manual invocation.','请核实宿主能否阻止用户手动调用。'],
    uncertain:['Confirm unknown capabilities and fix any field errors.','请核实未知能力，并修正字段错误。'],
    neither:['Both entry points are blocked. Confirm this is intentional.','两个入口均已关闭，请确认是否符合预期。'],
    ok:['Verify the declared settings on this host.','请在该宿主上复核所填设置。']
  }
  const say=(code,lang)=>advice[code][Number(lang==='zh-CN')]
  function checklist(skills,lang) {
    const zh=lang==='zh-CN'
    const out=[zh?'人工迁移清单':'Manual migration checklist',
      zh?'仅根据所填能力推导。逐项在目标环境复核。':'Based on declared capabilities only. Verify in the target environment.']
    for(const s of skills) {
      out.push('', '#'+s.id+'  '+s.file+'  '+(s.name||''))
      for(const i of s.issues) out.push('[ ] '+(i.line?'L'+i.line+' ':'')+i.field+' '+say(i.code,lang))
      for(const row of s.rows){
        for(const code of row.findings.length?row.findings:['ok']){
          const line=code.startsWith('model')?s.lines[modelKey]:code.startsWith('manual')?s.lines[manualKey]:0
          out.push('[ ] '+row.host+' · '+(line?'L'+line+' · ':'')+say(code,lang))
        }
      }
    }
    return out.join('\n')+'\n'
  }
  function audit(args){
    if(!only(args,['documents','hosts','lang']) || !['en','zh-CN',undefined].includes(args.lang)) fail('args')
    const {documents,lang='en'}=args, hosts=validateHosts(args.hosts)
    if(!Array.isArray(documents)||!documents.length||documents.length>40) fail('documents')
    let total=0
    const skills=documents.map((doc,i)=>{
      if(!only(doc,['file','text'])||!label(doc.file,255)||typeof doc.text!=='string') fail('documents')
      const n=bytes(doc.text)
      total+=n
      if(n>131072||total>524288) fail('size')
      const s=parse(doc,i+1)
      s.rows=hosts.map(h=>assess(s,h))
      return s
    })
    return {version:'0.1.0',lang,hosts,skills,checklist:checklist(skills,lang)}
  }
  return {audit,json,parseHosts,validateHosts,keys,bytes,say,errorText,errors,advice}
})()
if(typeof module!=='undefined') module.exports=Daphne
