'use strict'
const {once}=require('node:events')
const {audit,parse,object,choose}=require('./core.cjs')
const argv=process.argv.slice(2)
const flag=argv.indexOf('--lang')
const lang=flag>=0 && argv.splice(flag,2)[1]==='zh-CN'?'zh-CN':'en'
const t=choose(lang)
const max=1048576
const version='2025-11-25'
const bad=t('Invalid parameters','参数无效')
const oversize=t('Input exceeds 1 MiB','输入超过 1 MiB')
const help=t(
  'Check model replies locally. Run node main.cjs for MCP stdio, or node main.cjs check with a UTF-8 JSON object on stdin.',
  '在本地验收模型回答。运行 node main.cjs 启动 MCP 标准输入输出服务，或用 node main.cjs check 从标准输入读取 UTF-8 JSON 对象。'
)+'\n[--lang en|zh-CN] [--help]\n'+JSON.stringify({schema:{type:'integer'},replies:['7','null']})+'\n'
const tool={
  name:'validate_replies',
  description:t('Check raw JSON replies against a local JSON Schema subset. Returns counts, 1-based reply numbers and JSON Pointer failures. Unsupported rules block the run.',
    '按本地 JSON Schema 子集验收多条原始 JSON 回答。返回统计、从 1 开始的回答编号及 JSON Pointer 错误路径。不支持的规则会中止验收。'),
  inputSchema:{
    type:'object',additionalProperties:false,required:['schema','replies'],
    properties:{
      schema:{type:'object',description:t(
        'Object schema up to 32768 characters. Rules: type, properties, required, additionalProperties (boolean), items, enum, min/max Length, Items or Properties, minimum, maximum and exclusive bounds. No references or patterns.',
        '对象模式最长 32768 字符。支持类型、嵌套字段、必填、额外字段开关、数组元素、枚举、长度、数量和数值上下界。禁用引用和正则。')},
      replies:{type:'array',minItems:1,maxItems:200,items:{type:'string',maxLength:65536},
        description:t('Each entry is one raw reply as text. Total up to 524288 characters.','每项为一条原始回答文本，合计最多 524288 字符。')}
    }
  },
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}
function run(a){
  if(!object(a)||Object.keys(a).some(k=>!['schema','replies'].includes(k))||
    !object(a.schema)||!Array.isArray(a.replies)) throw Error(bad)
  return audit(a.schema,a.replies,lang)
}
function decode(buf){
  return parse(new TextDecoder('utf-8',{fatal:true}).decode(buf),lang,max,40).value
}
function error(id,code,message){return {jsonrpc:'2.0',id,error:{code,message}}}
let state='new'
function respond(msg) {
  const id=msg?.id
  if(!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string'||
     (id!==undefined && typeof id!=='string'&&!Number.isSafeInteger(id)))
    return error(null,-32600,t('Invalid request','请求无效'))
  const {method,params={}}=msg
  if(id===undefined){
    if(method==='notifications/initialized'&&state==='waiting'&&object(params)) state='ready'
    return
  }
  const ok=result=>({jsonrpc:'2.0',id,result})
  const invalid=()=>error(id,-32602,bad)
  if(!object(params)) return invalid()
  if(method==='ping') return ok({})
  if(method==='initialize'){
    if(state!=='new'||typeof params.protocolVersion!=='string'||!object(params.capabilities)||
       !object(params.clientInfo)||typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string') return invalid()
    state='waiting'
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXSyntaxMyrtle',version:'0.1.1'}})
  }
  if(state!=='ready') return error(id,-32002,t('Initialize first','请先完成初始化'))
  if(method==='tools/list') return params.cursor===undefined?ok({tools:[tool]}):invalid()
  if(method!=='tools/call') return error(id,-32601,t('Unknown method','未知方法'))
  if(params.name!==tool.name) return invalid()
  try {
    const report=run(params.arguments)
    return ok({content:[{type:'text',text:JSON.stringify(report)}],structuredContent:report,isError:false})
  } catch(e) {return ok({content:[{type:'text',text:e.message}],isError:true})}
}
async function write(payload) {
  if(!process.stdout.write(JSON.stringify(payload)+'\n')) await once(process.stdout,'drain')
}
async function service(cli) {
  // Keep a bounded buffer even when a peer never sends a line break.
  const buf=Buffer.alloc(max)
  let used=0,overflow=false
  function append(chunk){
    if(overflow||used+chunk.length>max) {overflow=true;return}
    used+=chunk.copy(buf,used)
  }
  async function flush(){
    let response
    if(overflow) response=error(null,-32600,oversize)
    else {
      try {response=respond(decode(buf.subarray(0,used)))}
      catch {response=error(null,-32700,t('Invalid JSON message','JSON 消息无效'))}
    }
    if(response) await write(response)
    used=0
    overflow=false
  }
  for await(const chunk of process.stdin) {
    if(cli) {append(chunk);continue}
    let start=0
    for(let end=chunk.indexOf(10);end>=0;end=chunk.indexOf(10,start)) {
      append(chunk.subarray(start,end))
      await flush()
      start=end+1
    }
    append(chunk.subarray(start))
  }
  if(cli) {
    if(overflow) throw Error(oversize)
    let value
    try {value=decode(buf.subarray(0,used))}
    catch {throw Error(t('Expected a UTF-8 JSON object. See --help.','需要 UTF-8 JSON 对象。请查看 --help。'))}
    await write(run(value))
  } else if(used||overflow) await flush()
}
if(argv.length===1&&['--help','-h'].includes(argv[0])) process.stdout.write(help)
else if(argv.length>1||argv.length===1&&argv[0]!=='check') {
  process.stderr.write(help)
  process.exitCode=2
} else service(argv[0]==='check').catch(e=>{
  if(argv[0]==='check') process.stderr.write(e.message+'\n')
  process.exitCode=2
})
