'use strict'
const {once} = require('node:events')
const {parse,inspect,draft,object,LIMIT} = require('./core.cjs')
const args = process.argv.slice(2)
const option = args.indexOf('--lang')
const requested = option < 0 ? 'en' : args.splice(option,2)[1]
const zh = requested === 'zh-CN'
const errors = require('./errors.json')[zh ? 'zh-CN' : 'en']
const say = (en,cn) => zh ? cn : en
const message = e => Object.hasOwn(errors,e.message) ? errors[e.message] : errors.unexpected
const version = '2025-11-25'
const frameLimit = 2 * LIMIT
const schema = {
  type:'object', required:['record'],additionalProperties:false,
  properties:{record:{
    type:'object',
    description:say('A CallToolResult or JSON-RPC 2.0 response, up to 256 KiB. Supply data, never a path.',
      '工具结果或 JSON-RPC 2.0 响应，最大 256 KiB。直接提供数据，不接受路径。'),
    anyOf:[{required:['content']},{required:['structuredContent']},{required:['jsonrpc','id','result']}],
    properties:{
      content:{type:'array',maxItems:300,items:{type:'object',required:['type'],
        properties:{type:{type:'string',minLength:1},text:{type:'string'}},
        if:{properties:{type:{const:'text'}}},then:{required:['text']}}},
      structuredContent:{type:'object'},isError:{type:'boolean'},
      jsonrpc:{const:'2.0'},id:{type:['integer','string']},
      result:{$ref:'#/$defs/result'}
    }
  }}
}
const {content,structuredContent,isError} = schema.properties.record.properties
schema.$defs={result:{type:'object',properties:{content,structuredContent,isError},
  anyOf:[{required:['content']},{required:['structuredContent']}]}}
const tools = [
  ['inspect_result',say('Compare text-only, structured-only and combined visibility. Return ordered public blocks, kept and lost indexes, bytes and JSON matches.',
    '比较仅文本、仅结构化与双通道视图，返回有序公开块、保留和遗漏的索引、字节数与 JSON 匹配。')],
  ['draft_result',say('Create a public text and JSON copy. Append missing JSON fallback, omit media, metadata and extensions. Review before sharing.',
    '生成仅含公开文本和 JSON 的副本。按需追加 JSON 后备，排除媒体、元数据和扩展。分享前请检查。')]
].map(([name,description]) => ({name,description,inputSchema:schema,
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}))
const rpcError = (id,code,reason) => ({jsonrpc:'2.0',id,error:{code,message:reason}})
let phase = 'new'
function handle(req) {
  if (!object(req) || req.jsonrpc !== '2.0' || typeof req.method !== 'string' ||
      !req.method || ('id' in req && typeof req.id !== 'string' && !Number.isSafeInteger(req.id))) {
    return rpcError(null,-32600,say('Invalid request','请求无效'))
  }
  const {method,id,params:p = {}} = req
  if (id === undefined) {
    if (method === 'notifications/initialized' && phase === 'starting' && object(p)) phase='ready'
    return
  }
  const ok = result => ({jsonrpc:'2.0',id,result})
  const invalid = () => rpcError(id,-32602,say('Check method arguments and tool name.','请核对方法参数与工具名。'))
  if (!object(p)) return invalid()
  if (method === 'ping') return ok({})
  if (method === 'initialize') {
    if (phase !== 'new' || typeof p.protocolVersion !== 'string' || !p.protocolVersion ||
      !object(p.capabilities) || !object(p.clientInfo) || typeof p.clientInfo.name !== 'string' ||
      typeof p.clientInfo.version !== 'string') return invalid()
    phase='starting'
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXPactLinden',version:'0.1.1'}})
  }
  if (phase !== 'ready') return rpcError(id,-32002,say('Complete initialization first.','请先完成初始化。'))
  if (method === 'tools/list') return p.cursor !== undefined ? invalid() : ok({tools})
  if (method !== 'tools/call') return rpcError(id,-32601,say('Method not found','方法不存在'))
  const args=p.arguments
  if (!tools.some(t=>t.name===p.name) || !object(args) ||
      !object(args.record) || Object.keys(args).length !== 1) return invalid()
  try {
    const result = (p.name === 'draft_result' ? draft : inspect)(JSON.stringify(args.record))
    return ok({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:false})
  } catch (e) {
    return ok({isError:true,content:[{type:'text',text:message(e)}]})
  }
}

function decode(buf) {
  try { return new TextDecoder('utf-8',{fatal:true}).decode(buf) }
  catch { throw new Error('utf') }
}

async function send(buf) {
  let reply
  if (!buf) reply=rpcError(null,-32600,say('Line exceeds 512 KiB.','单行超过 512 KiB。'))
  else {
    try { reply=handle(parse(decode(buf),frameLimit,56)) }
    catch { reply=rpcError(null,-32700,say('Invalid JSON or unsafe value.','JSON 格式错误或数值不安全。')) }
  }
  if (reply && !process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain')
}

async function run() {
  if (args.length > 1 || (args.length && !['check','draft','--help','-h'].includes(args[0]))) {
    throw new Error('usage')
  }
  if (args[0]==='--help' || args[0]==='-h') {
    console.log('LXPactLinden 0.1.1\nnode main.cjs [check|draft] [--lang en|zh-CN]\n'+
      say('No command starts MCP stdio. Feed one UTF-8 tool result to stdin (256 KiB max).\ncheck   Inspect the three views.\ndraft   Output a public JSON copy without media or metadata. Review text first.',
      '省略命令启动 MCP 标准输入输出服务。通过标准输入传入单条 UTF-8 工具结果，最大 256 KiB。\ncheck   检查三种视图。\ndraft   输出排除媒体与元数据的 JSON 副本，请先审查正文。'))
    return
  }
  if (args.length) {
    const chunks=[]
    let n=0
    for await (const part of process.stdin) {
      if ((n+=part.length)>LIMIT) throw new Error('size')
      chunks.push(part)
    }
    const result=(args[0]==='check'?inspect:draft)(decode(Buffer.concat(chunks)))
    process.stdout.write(JSON.stringify(result)+'\n')
    return
  }
  // Reuse a bounded frame. Discard the rest of an overlong line, then recover.
  const frame=Buffer.alloc(frameLimit)
  let count=0
  for await (const chunk of process.stdin) {
    let start=0
    while(start<chunk.length) {
      const lf=chunk.indexOf(10,start)
      const end=lf===-1 ? chunk.length : lf
      if(count+end-start<=frameLimit) chunk.copy(frame,count,start,end)
      count+=end-start
      if(lf===-1) break
      await send(count>frameLimit ? null : frame.subarray(0,count))
      count=0
      start=lf+1
    }
  }
  if(count) await send(count>frameLimit ? null : frame.subarray(0,count))
}

run().catch(e=>{process.stderr.write(message(e)+'\n'); process.exitCode=2})
