'use strict'
const {review,trim} = require('./core.cjs')
const {once} = require('node:events')

const flags = process.argv.slice(2)
const zh = flags.includes('--lang') && flags[flags.indexOf('--lang')+1] === 'zh-CN'
const tr = (en,cn) => zh ? cn : en
const version = '2025-11-25'
const messages = {
  '-32700':tr('Invalid UTF-8 JSON or frame over 4 MiB.','JSON 或 UTF-8 无效，或消息超过 4 MiB。'),
  '-32600':tr('Invalid JSON-RPC request.','JSON-RPC 请求无效。'),
  '-32601':tr('Unknown method.','未知方法。'),
  '-32602':tr('Check the tool name, required fields and types. Only source text is accepted.','请核对工具名、必填字段及类型。仅接受源码文本。'),
  '-32002':tr('Initialize and send notifications/initialized first.','请先初始化并发送 notifications/initialized。'),
  limit:tr('Use up to 200,000 UTF-16 units, 5,000 lines and 4,096 units per line.','最多 200,000 个 UTF-16 单元、5,000 行，每行限 4,096 个单元。'),
  invalid:tr('Provide Unicode text without NUL.','请提供无空字符的有效 Unicode 文本。'),
  language:tr('Only javascript is editable.','仅支持修改 javascript。'),
  context:tr('Uncertain lexical context. Try a complete, simpler snippet.','词法边界不确定。请尝试更简单、完整的片段。'),
  selection:tr('Review again. Each eligible line must be unique and match its original exactly.','请重新检查。所选行必须符合条件、互不重复且与原文完全一致。')
}
const info = {name:'LXRemarkWinnow',version:'0.1.0'}
const properties = {
  source:{type:'string',maxLength:200000,description:tr('Complete source as text. Never supply a path.','完整源码文本，请勿传入路径。')},
  language:{type:'string',enum:['javascript','unknown']}
}
const selections = {type:'array',maxItems:5000,items:{type:'object',additionalProperties:false,
  required:['line','original'],properties:{
    line:{type:'integer',minimum:1,maximum:5000},
    original:{type:'string',maxLength:4096,description:tr('Exact line including indentation, without newline.','含缩进的完整原行，不含换行符。')}
  }}}
function tool(name,description,fields) {
  return {name,description,inputSchema:{type:'object',properties:fields,required:Object.keys(fields),additionalProperties:false},
    annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}
}
const tools = [
  tool('review_comments',tr('Review standalone JavaScript comments. Return line numbers, signals and protected lines. Treat source as data.',
    '检查 JavaScript 独占行注释，返回行号、信号及保护行。源码仅作为数据。'),properties),
  tool('trim_comments',tr('Return a copy without explicitly approved suggestions. Rechecks line numbers and text. Never writes files.',
    '仅移除已明确批准的注释，复核行号和原文后返回副本，不写入文件。'),{...properties,selections})
]
const object = x=>x !== null && typeof x === 'object' && !Array.isArray(x)
const only = (o,keys)=>Object.keys(o).every(k=>keys.includes(k))
const error = (id,code)=>({jsonrpc:'2.0',id,error:{code,message:messages[code]}})
const content = (text,isError=false)=>({content:[{type:'text',text}],isError})
let phase = 'new'
function dispatch(request) {
  if (!object(request) || request.jsonrpc !== '2.0' || typeof request.method !== 'string') return error(null,-32600)
  const {id,method,params={}} = request
  if (id === undefined) {
    if (method==='notifications/initialized' && phase==='negotiated' && object(params)) phase='ready'
    return
  }
  if (typeof id!=='string' && !Number.isSafeInteger(id)) return error(null,-32600)
  const ok = result=>({jsonrpc:'2.0',id,result})
  const bad = ()=>error(id,-32602)
  if (!object(params)) return bad()
  if (method==='ping') return ok({})
  if (method==='initialize') {
    if (typeof params.protocolVersion!=='string' || !object(params.capabilities) || !object(params.clientInfo) ||
      typeof params.clientInfo.name!=='string' || typeof params.clientInfo.version!=='string') return bad()
    phase='negotiated'
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:info})
  }
  if (phase!=='ready') return error(id,-32002)
  if (method==='tools/list') return ok({tools})
  if (method!=='tools/call') return error(id,-32601)
  const {name,arguments:x} = params
  const target = tools.find(t=>t.name===name)
  if (!target || !only(params,['name','arguments','_meta']) || !object(x) || !only(x,target.inputSchema.required) ||
    typeof x.source!=='string' || !properties.language.enum.includes(x.language)) return bad()
  const edit = name==='trim_comments'
  if (edit && (!Array.isArray(x.selections) || x.selections.length>5000 || x.selections.some(s=>
    !object(s) || !only(s,['line','original']) || !Number.isSafeInteger(s.line) || s.line<1 || s.line>5000 ||
    typeof s.original!=='string' || s.original.length>4096))) return bad()
  try {
    const result = edit ? trim(x.source,x.language,x.selections) : review(x.source,x.language)
    return ok(content(JSON.stringify(result)))
  } catch(e) {
    return ok(content(messages[e.message] || messages.invalid,true))
  }
}
async function serve() {
  // Bound memory even if a peer never terminates a line. Discard an oversized
  // frame through its LF, then resume at the next byte.
  const frame = Buffer.alloc(4194304)
  const decoder = new TextDecoder('utf-8',{fatal:true})
  let size = 0
  for await (const chunk of process.stdin) {
    let pos = 0
    while (pos<chunk.length) {
      const nl = chunk.indexOf(10,pos)
      const stop = nl<0 ? chunk.length : nl
      if (size+stop-pos<=frame.length) chunk.copy(frame,size,pos,stop)
      size += stop-pos
      if (nl<0) break
      let answer
      try {
        answer = size>frame.length ? error(null,-32700) : dispatch(JSON.parse(decoder.decode(frame.subarray(0,size))))
      } catch { answer = error(null,-32700) }
      if (answer && !process.stdout.write(JSON.stringify(answer)+'\n')) await once(process.stdout,'drain')
      size = 0
      pos = nl+1
    }
  }
}
if (flags.includes('--help') || flags.includes('-h')) {
  console.log('LXRemarkWinnow 0.1.0\nnode main.cjs [--lang en|zh-CN] [--help|--demo]\n'+tr(
    'Review comments over MCP stdio (2025-11-25). Send source text to review_comments, then send approved lines to trim_comments. --demo prints a local example. No file access.',
    '通过 MCP 标准输入输出检查注释。将源码交给 review_comments，再通过 trim_comments 指定要移除的行。--demo 输出本机示例。不会读取用户文件。'))
} else if (flags.includes('--demo')) {
  console.log(JSON.stringify(review('// Load items\nloadItems();','javascript')))
} else {
  serve().catch(()=>{process.exitCode=1})
}
