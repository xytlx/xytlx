'use strict'
// A pure resolver. Schemas are data and are never compiled or dereferenced.
const Registry = (() => {
  const messages = {
    version:['Use a full version such as 2.1.0 or 2.1.0-rc.1 (128 characters max).','请输入完整版本，如 2.1.0 或 2.1.0-rc.1，最多 128 个字符。'],
    range:['Check the range and its bounds. Try >=1.0.0 <3.0.0 or *.', '请检查范围写法及上下界，可用 >=1.0.0 <3.0.0 或 *。'],
    entries:['Provide a JSON array of up to 500 registrations.','请提供最多 500 行的 JSON 登记数组。'],
    fields:['Check the fields. Each row needs name, version and range. Remove unknown keys.','每行需包含 name、version 和 range，请删除未知字段。'],
    name:['Use 1–128 letters, digits, dots, hyphens or underscores (ASCII).','限 1–128 个英文字母、数字、点、短横线或下划线。'],
    priority:['Use an integer from −9999 to 9999.','请输入 −9999 到 9999 的整数。'],
    deprecated:['Use true or false.','请填写 true 或 false。'],
    text:['Use a string of at most 4096 characters.','请填写最多 4096 个字符的字符串。'],
    schema:['Use a schema with type "object", object properties and a unique string array for required if present.','请用 type 为 "object" 的模式。properties 应为对象，required 应为不重复的字符串数组。'],
    limit:['Reduce the input to 256 KiB and at most 24 nested levels.','请将输入缩减至 256 KiB 以内，嵌套不超过 24 层。'],
    json:['Check JSON syntax, duplicate keys and numeric precision.','请检查 JSON 语法、重复键和数字精度。'],
    args:['Check argument names and language (en or zh-CN).','请检查参数名和语言（en 或 zh-CN）。'],
    conflict:['Equal ranks. Change a priority or narrow the overlapping ranges.','最高排名并列，请调整优先级或缩小重叠范围。'],
    selected:['Selected','已选中'], priorityLow:['Lower priority','优先级较低'], older:['Older version','版本较低'],
    deprecatedRow:['Deprecated','已弃用'], outside:['Out of range','范围外']
  }
  function label(key,lang) { return messages[key]?.[lang==='zh-CN'?1:0] || key }
  function fail(code,field='',row=0) { throw Object.assign(new Error(code),{code,field,row}) }
  function explain(err,lang) {
    const row=err.row ? (lang==='zh-CN'?'第 '+err.row+' 行':'Row '+err.row) : ''
    return [row,err.field,label(Object.hasOwn(messages,err.code)?err.code:'json',lang)].filter(Boolean).join(' · ')
  }
  const object=x=>x!==null && typeof x==='object' && !Array.isArray(x)
  const bytes=s=>new TextEncoder().encode(s).length
  function bounded(x,level=0) {
    if(level>24) fail('limit')
    if(typeof x==='number' && (!Number.isFinite(x) || (Number.isInteger(x)&&!Number.isSafeInteger(x)))) fail('json')
    if(x && typeof x==='object') for(const value of Object.values(x)) bounded(value,level+1)
  }
  function read(text,max=262144) {
    if(typeof text!=='string'||text.length>max||bytes(text)>max) fail('limit')
    let data
    try {data=JSON.parse(text)} catch {fail('json')}
    // The JSON grammar has already been checked. A second pass catches shadowed keys.
    const stack=[]
    for(const token of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}]/g)) {
      const s=token[0]
      if(s==='{') stack.push(new Set())
      else if(s==='}') stack.pop()
      else if(s.endsWith(':')) {
        const key=JSON.parse(s.slice(0,-1))
        if(stack.at(-1).has(key)) fail('json')
        stack.at(-1).add(key)
      }
    }
    bounded(data)
    return data
  }
  const pattern='^(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)\\.(0|[1-9][0-9]*)(?:-([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$'
  const re=new RegExp(pattern)
  function parse(s,field='version') {
    const m=typeof s==='string'&&s.length<=128&&re.exec(s)
    if(!m) fail('version',field)
    const pre=m[4]?.split('.')||[]
    if(pre.some(v=>/^0\d+$/.test(v))) fail('version',field)
    return {base:m.slice(1,4).map(BigInt),pre}
  }
  function cmp(a,b) {
    for(let i=0;i<3;i++) if(a.base[i]!==b.base[i]) return a.base[i]>b.base[i]?1:-1
    const x=a.pre,y=b.pre
    if(!x.length || !y.length) return Math.sign(y.length-x.length)
    for(let i=0;i<Math.min(x.length,y.length);i++) {
      if(x[i]===y[i]) continue
      const l=/^\d+$/.test(x[i]),r=/^\d+$/.test(y[i])
      if(l!==r) return l?-1:1
      return (l?BigInt(x[i])>BigInt(y[i]):x[i]>y[i])?1:-1
    }
    return Math.sign(x.length-y.length)
  }
  const order=(a,b)=>cmp(parse(a),parse(b))
  // Bounds are inclusive only when explicitly indicated. A wildcard includes prereleases.
  function interval(range) {
    const invalid=()=>fail('range','range')
    if(typeof range!=='string'||!range.trim()||range.length>512) invalid()
    const spec=range.trim()
    let lo=null,hi=null
    function set(v,closed,lower) {
      const old=lower?lo:hi
      const change=old?cmp(v,old.v)*(lower?1:-1):1
      if(change>0 || (change===0&&!closed)) {
        if(lower) lo={v,closed}
        else hi={v,closed}
      }
    }
    if(spec!=='*') {
      const parts=spec.split(/\s+/)
      if(parts.length>8) invalid()
      for(const part of parts) {
        const [,op,raw]=/^(>=|<=|>|<|=|\^|~)?(.*)$/.exec(part)||[]
        let v
        try { v=parse(raw) } catch { invalid() }
        if(op==='^'||op==='~') {
          if(parts.length!==1) invalid()
          set(v,true,true)
          const base=v.base.slice()
          const i=op==='~'?1:base[0]?0:base[1]?1:2
          base[i]++
          base.fill(0n,i+1)
          set({base,pre:[]},false,false)
        } else if(!op || op==='=') {
          set(v,true,true);set(v,true,false)
        } else set(v,op.endsWith('='),op.startsWith('>'))
      }
    }
    const min=lo||{v:parse('0.0.0-0'),closed:true}
    if(hi) {
      // The next SemVer after an open bound is the next prerelease identifier,
      // or the first prerelease of the following patch for a stable bound.
      const first=min.closed?min.v:min.v.pre.length?
        {base:min.v.base,pre:[...min.v.pre,'0']}:
        {base:[min.v.base[0],min.v.base[1],min.v.base[2]+1n],pre:['0']}
      const c=cmp(first,hi.v)
      if(c>0||(c===0&&!hi.closed)) invalid()
    }
    const render=b=>b && (b.v.base.join('.')+(b.v.pre.length?'-'+b.v.pre.join('.'):''))
    return {bounds:[render(lo),render(hi)],test(v) {
      return (!lo || cmp(v,lo.v)>=(lo.closed?0:1)) && (!hi || cmp(v,hi.v)<=(hi.closed?0:-1))
    }}
  }
  const match=(v,r)=>interval(r).test(parse(v))
  const keys=['name','version','range','priority','deprecated','description','title','inputSchema','outputSchema']
  function prepare(e,i) {
    try {
      if(!object(e)||Object.keys(e).some(k=>!keys.includes(k))||!['name','version','range'].every(k=>Object.hasOwn(e,k)))fail('fields')
      const {name,version,range,priority=0,deprecated=false}=e
      if(typeof name!=='string'||!/^[A-Za-z0-9._-]{1,128}$/.test(name))fail('name','name')
      const ver=parse(version), span=interval(range)
      if(!Number.isInteger(priority)||Math.abs(priority)>9999)fail('priority','priority')
      if(typeof deprecated!=='boolean')fail('deprecated','deprecated')
      for(const k of ['title','description'])if(k in e&&(typeof e[k]!=='string'||e[k].length>4096))fail('text',k)
      for(const k of ['inputSchema','outputSchema'])if(k in e) {
        const s=e[k]
        if(!object(s)||s.type!=='object'||('properties'in s&&!object(s.properties))||
          ('required'in s&&(!Array.isArray(s.required)||s.required.some(v=>typeof v!=='string')||new Set(s.required).size!==s.required.length)))fail('schema',k)
      }
      const tool={name,inputSchema:e.inputSchema||{type:'object',properties:{}}}
      for(const k of ['title','description','outputSchema'])if(k in e)tool[k]=e[k]
      return {row:i+1,name,version,range,priority,deprecated,ver,span,tool}
    } catch(err) { err.row=i+1;throw err }
  }
  function check(args,dual) {
    const allowed=dual?['entries','target','baseline','language']:['entries','target','language']
    if(!object(args)||Object.keys(args).some(k=>!allowed.includes(k))||
      ('language'in args&&!['en','zh-CN'].includes(args.language)))fail('args')
    const rows=args.entries
    if(!Array.isArray(rows)||rows.length>500) fail('entries')
    bounded(rows)
    if(bytes(JSON.stringify(rows))>262144)fail('limit')
    return rows.map(prepare)
  }
  function select(rows,target,lang,field) {
    const v=parse(target,field),groups=new Map(),tools=[],conflicts=[]
    const decisions=rows.map(({name,row,version,range,priority,deprecated,span},i)=>{
      const reason=deprecated?'deprecated':!span.test(v)?'outside':''
      if(!reason) {
        if(!groups.has(name)) groups.set(name,[])
        groups.get(name).push(i)
      }
      return {row,name,version,range,priority,reason}
    })
    const rank=(i,j)=>rows[j].priority-rows[i].priority || cmp(rows[j].ver,rows[i].ver)
    for(const name of [...groups.keys()].sort()) {
      const group=groups.get(name).sort(rank),best=group[0]
      const tied=group.filter(i=>!rank(i,best))
      if(tied.length>1) conflicts.push({name,rows:tied.map(i=>i+1)})
      else tools.push(rows[best].tool)
      for(const i of group) {
        const d=decisions[i]
        d.reason=rank(i,best)?(d.priority<rows[best].priority?'priority':'older'):tied.length>1?'conflict':'selected'
        if(tied.length===1) d.winner=best+1
      }
    }
    for(const d of decisions) d.message=label(({priority:'priorityLow',deprecated:'deprecatedRow'})[d.reason]||d.reason,lang)
    const ok=!conflicts.length
    return {ok,target,decisions,conflicts,manifest:ok?{tools}:null}
  }
  function resolve(args) {
    return select(check(args,false),args.target,args.language,'target')
  }
  function compare(args) {
    const rows=check(args,true)
    const before=select(rows,args.baseline,args.language,'baseline'),after=select(rows,args.target,args.language,'target')
    if(!before.ok||!after.ok)return {ok:false,before,after,changes:null}
    const winners=r=>new Map(r.decisions.filter(x=>x.reason==='selected').map(x=>[x.name,{version:x.version,row:x.row}]))
    const left=winners(before),right=winners(after)
    const changes=[...new Set(rows.map(x=>x.name))].sort().map(name=>{
      const from=left.get(name)||null,to=right.get(name)||null
      const kind=!from?to?'added':'absent':!to?'removed':from.row===to.row?'unchanged':'changed'
      return {name,from,to,kind}
    })
    return {ok:true,before,after,changes}
  }
  return {read,order,match,interval,resolve,compare,explain,pattern,bytes,label}
})()
if(typeof module!=='undefined') module.exports=Registry
