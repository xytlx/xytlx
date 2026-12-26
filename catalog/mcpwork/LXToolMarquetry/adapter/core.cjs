'use strict'
// Text-only transformations shared by the file UI and stdio adapter.
const Marquetry = (() => {
  const messages = {
    json:['Check JSON quotes, commas and brackets.','请检查 JSON 的引号、逗号和括号。'],
    duplicate:['Duplicate JSON key. Keep only one value.','JSON 键重复，请只保留一个值。'],
    number:['This number would lose precision. Use a smaller exact value.','数字会损失精度，请使用可精确表示的较小数值。'],
    size:['Reduce the data size or nesting depth.','请减小数据量或嵌套深度。'],
    field:['Unsupported field. Remove it or choose a different format.','不支持该字段，请移除或改选格式。'],
    object:['Expected a JSON object.','需要 JSON 对象。'],
    format:['Choose mcp, responses or chat.','请选择 mcp、responses 或 chat。'],
    list:['Expected a nonempty tools array. Check the source format.','需要非空工具数组，请核对源格式。'],
    limit:['Choose a whole number from 8 to 64.','请输入 8 至 64 的整数。'],
    type:['Check the tool type and source format. Only function tools can be converted.','请核对工具类型和源格式。仅可转换函数工具。'],
    name:['Use a nonblank name of up to 256 characters without control characters.','请使用不超过 256 个字符的非空名称，去掉控制字符。'],
    text:['Expected a string.','需要字符串。'],
    strict:['Use true or false for strict.','strict 必须为 true 或 false。'],
    schema:['Provide a JSON Schema with type "object".','请提供 type 为 "object" 的 JSON Schema。'],
    map:['Invalid map. Load the original exported map.','映射无效，请载入原先导出的映射。'],
    mismatch:['Definitions do not match this map. Load the unchanged output.','定义与映射不符，请载入未经改动的转换结果。'],
    unknown:['Unknown name. Copy a target name from this map.','映射中没有此名称，请复制表内的目标名。'],
    call:['Use a single example call in the target format with object arguments.','请按目标格式提供一条示例调用，参数须表示对象。'],
    group:['Namespace descriptions are stored only in the map.','命名空间描述只保留在映射中。'],
    metadata:['MCP metadata is stored only in the map.','MCP 元数据只保留在映射中。'],
    strictMap:['MCP has no equivalent for strict. The map retains its value.','MCP 没有对应的 strict 字段，原值保留在映射中。'],
    strictDefault:['Using strict=false for functions without an explicit strict setting.','未指定 strict 的函数已设置为 strict=false。'],
    normalize:['Characters replaced','字符替换'], prefix:['Namespace joined','合并层级'],
    cut:['Shortened','截短'], conflict:['Collision resolved','重名已处理'], same:['Unchanged','保持原名'],
    unknownError:['Check the input and try again.','请检查输入并重试。']
  }
  function message(issue,lang) {
    const {code,at}=typeof issue==='string'?{code:issue}:issue
    return (at?at+' · ':'')+(Object.hasOwn(messages,code)?messages[code]:messages.unknownError)[lang==='zh-CN'?1:0]
  }
  function fail(code,at='') {
    throw Object.assign(new Error(message({code,at})),{code,at})
  }
  const isObject=x=>x!==null && typeof x==='object' && !Array.isArray(x)
  function keys(obj,allowed,at) {
    if(!isObject(obj)) fail('object',at)
    for(const key of Object.keys(obj)) {
      if(!allowed.includes(key)) fail('field',at+'.'+key.slice(0,80))
    }
  }
  // Compare decimal values before/after Number conversion without expanding exponents.
  function decimal(token) {
    const [mantissa,e='0']=token.toLowerCase().split('e')
    const [whole,fraction='']=mantissa.replace('-','').split('.')
    const digits=(whole+fraction).replace(/^0+/,'')
    if(!digits) return '0'
    const sig=digits.replace(/0+$/,'')
    return sig+'e'+(Number(e)-fraction.length+digits.length-sig.length)
  }
  function parse(text,maxDepth=64) {
    if(typeof text!=='string'||text.length>4194304) fail('size')
    let data
    try {data=JSON.parse(text)} catch {fail('json')}
    // JSON.parse already checked the syntax. Inspect original lexemes for silent loss.
    const frames=[]
    const tokens=/"(?:[^"\\]|\\.)*"(?=\s*:)|"(?:[^"\\]|\\.)*"|[{}\[\]]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g
    for(const match of text.matchAll(tokens)) {
      const t=match[0]
      if(t==='{'||t==='[') {
        frames.push(new Set())
        if(frames.length>maxDepth) fail('size')
      } else if(t==='}'||t===']') frames.pop()
      else if(t[0]==='"') {
        const frame=frames.at(-1)
        if(frame && /^\s*:/.test(text.slice(match.index+t.length))) {
          const k=JSON.parse(t)
          if(frame.has(k)) fail('duplicate')
          frame.add(k)
        }
      } else {
        const n=Number(t)
        if(!Number.isFinite(n)||(Number.isInteger(n)&&!Number.isSafeInteger(n))||decimal(t)!==decimal(String(n))) fail('number')
      }
    }
    return data
  }
  function equal(a,b) {
    if(a===b) return true
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b)) return false
    const ka=Object.keys(a)
    return ka.length===Object.keys(b).length && ka.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))
  }
  function checkName(name,at) {
    if(typeof name!=='string'||!name.trim()||name.length>256||/[\u0000-\u001f\u007f]/.test(name)) fail('name',at+'.name')
  }
  function checkDescription(t,at) {
    if(Object.hasOwn(t,'description')&&typeof t.description!=='string') fail('text',at+'.description')
  }
  function allocate(path,limit,used) {
    const flags=path.length>1?['prefix']:[]
    const parts=path.map(name=>name.replace(/[^A-Za-z0-9_-]+/gu,'_'))
    if(parts.some((p,i)=>p!==path[i])) flags.push('normalize')
    const base=parts.join('__')
    if(base.length>limit) flags.push('cut')
    let flat=base.slice(0,limit)
    if(used.has(flat)) {
      flags.push('conflict')
      for(let i=2;used.has(flat);i++) {
        const suffix='_'+i
        flat=base.slice(0,limit-suffix.length)+suffix
      }
    }
    used.add(flat)
    return {flat,flags:flags.length?flags:['same']}
  }
  function convert(options) {
    keys(options,['source','target','definitions','limit'],'$')
    const {source,target,definitions,limit=64}=options
    for(const f of [source,target]) if(!['responses','chat','mcp'].includes(f)) fail('format')
    if(!Number.isInteger(limit)||limit<8||limit>64) fail('limit')
    if(!definitions) fail('list','$')
    const raw=JSON.stringify(definitions)
    if(raw.length>262144) fail('size')
    const original=parse(raw,48)
    let root=original
    if(source==='mcp' && isObject(root)&&Object.hasOwn(root,'result')) {
      keys(root,['jsonrpc','id','result'],'$')
      if(root.jsonrpc!=='2.0'||!(typeof root.id==='string'||Number.isSafeInteger(root.id))) fail('type','$')
      root=root.result
    }
    if(isObject(root)) {
      keys(root,['tools'],'$')
      root=root.tools
    }
    const entries=[], output=[], warnings=new Set(), used=new Set()
    function walk(items,parents,indices,at) {
      if(!Array.isArray(items)||items.length===0) fail('list',at)
      if(parents.length>8||items.length>128) fail('size',at)
      items.forEach((item,i)=>{
        const pos=at+'['+i+']', location=[...indices,i]
        if(!isObject(item)) fail('object',pos)
        if(source==='responses'&&item.type==='namespace') {
          keys(item,['type','name','description','tools'],pos)
          checkName(item.name,pos)
          checkDescription(item,pos)
          if('description' in item) warnings.add('group')
          walk(item.tools,[...parents,item.name],location,pos+'.tools')
          return
        }
        let t=item
        if(source==='mcp') {
          const extras=['title','annotations','outputSchema','_meta','icons','execution']
          keys(t,['name','description','inputSchema',...extras],pos)
          if(extras.some(k=>Object.hasOwn(t,k))) warnings.add('metadata')
        } else {
          if(item.type!=='function') fail('type',pos)
          const allowed=['name','description','parameters','strict']
          if(source==='chat') {
            keys(item,['type','function'],pos)
            t=item.function
            keys(t,allowed,pos+'.function')
          } else keys(t,['type',...allowed],pos)
        }
        checkName(t.name,pos)
        checkDescription(t,pos)
        if('strict' in t && typeof t.strict!=='boolean') fail('strict',pos+'.strict')
        const key=source==='mcp'?'inputSchema':'parameters', schema=t[key]
        if(!isObject(schema)||schema.type!=='object') fail('schema',pos+'.'+key)
        if(entries.length>=128) fail('size',pos)
        const path=[...parents,t.name]
        const {flat,flags}=allocate(path,limit,used)
        entries.push({flat,path,indices:location,flags})
        const f={name:flat}
        if('description' in t) f.description=t.description
        if(target==='mcp') {
          if('strict' in t) warnings.add('strictMap')
          output.push({...f,inputSchema:schema})
        } else {
          if(target==='responses' && !('strict' in t)) warnings.add('strictDefault')
          f.parameters=schema
          f.strict=t.strict??false
          output.push(target==='chat'?{type:'function',function:f}:{type:'function',...f})
        }
      })
    }
    walk(root,[],[],'tools')
    const map={version:1,source,target,limit,entries,original:JSON.parse(raw)}
    return {definitions:target==='mcp'?{tools:output}:output,map,warnings:[...warnings]}
  }
  function checked(map) {
    if(!isObject(map)||map.version!==1) fail('map')
    const {source,target,limit,original}=map
    const r=convert({source,target,limit,definitions:original})
    if(!equal(r.map,map)) fail('map')
    return r
  }
  function restore(options) {
    keys(options,['map','definitions'],'$')
    const expected=checked(options.map)
    if(!equal(options.definitions,expected.definitions)) fail('mismatch')
    return expected.map.original
  }
  function restoreCall(options) {
    keys(options,['map','call'],'$')
    const {map}=checked(options.map)
    const {call}=options
    if(!isObject(call)) fail('call')
    const chat=map.target==='chat'
    if(chat) {
      keys(call,['id','type','function'],'call')
      if(call.type!=='function'||!isObject(call.function)) fail('call')
      keys(call.function,['name','arguments'],'call.function')
    } else if(map.target==='responses') {
      keys(call,['id','call_id','type','name','arguments','status'],'call')
      if(call.type!=='function_call') fail('call')
    } else keys(call,['name','arguments'],'call')
    for(const k of ['id','call_id','status']) if(k in call&&typeof call[k]!=='string') fail('call')
    const body=chat?call.function:call
    const entry=map.entries.find(e=>e.flat===body.name)
    if(!entry) fail('unknown')
    let args=body.arguments
    if(map.target!=='mcp') {
      if(typeof args!=='string') fail('call')
      args=parse(args)
    }
    if(!isObject(args)) fail('call')
    const restored={...body,name:entry.path.at(-1)}
    return {path:entry.path,indices:entry.indices,call:chat?{...call,function:restored}:restored}
  }
  return {convert,restore,restoreCall,parse,message}
})()
if(typeof module!=='undefined') module.exports=Marquetry
