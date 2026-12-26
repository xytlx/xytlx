'use strict'
const core=require('./core.cjs')
const argv=process.argv.slice(2)
const i=argv.indexOf('--lang')
const lang=(i<0?process.env.LXTOOLMARQUETRY_LANG:argv.splice(i,2)[1])==='zh-CN'?'zh-CN':'en'
const say=(en,zh)=>lang==='zh-CN'?zh:en
const usage=say(
  'Usage: node main.cjs [--lang en|zh-CN] --stdio | convert_tools | restore_definitions | restore_call\nCLI reads one JSON object from stdin. Use source, target and definitions for conversion. See README.md. No tools are executed.',
  '用法：node main.cjs [--lang en|zh-CN] --stdio | convert_tools | restore_definitions | restore_call\n命令行从标准输入读取一个 JSON 对象。转换需 source、target 和 definitions，详见 README.md。不会执行外部工具。')
const formats={type:'string',enum:['responses','chat','mcp']}
const definitions={oneOf:[{type:'object'},{type:'array',items:{type:'object'}}]}
const map={type:'object',description:say('Full map returned by convert_tools.','convert_tools 返回的完整映射。')}
const catalog=[
  ['convert_tools',say('Convert tool definitions offline. Returns definitions, reversible map and warning codes.','离线转换工具定义，返回定义、可逆映射和警示代码。'),
    {source:formats,target:formats,definitions,limit:{type:'integer',minimum:8,maximum:64}},core.convert],
  ['restore_definitions',say('Check the unchanged converted definitions against their map and restore the original.','核对未修改的转换结果和映射，还原原始定义。'),
    {map,definitions},core.restore],
  ['restore_call',say('Restore one example call name, path and indices. No execution or forwarding.','还原单条示例调用的名称、路径与序号。不执行、不转发。'),
    {map,call:{type:'object'}},core.restoreCall]
]
const tools=catalog.map(([name,description,properties])=>({
  name,description,inputSchema:{type:'object',properties,required:Object.keys(properties).filter(k=>k!=='limit'),additionalProperties:false},
  annotations:{readOnlyHint:true,openWorldHint:false}
}))
const isObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x)
function valid(tool,args) {
  if(!tool||!isObj(args)) return false
  const {required,properties}=tool.inputSchema
  return required.every(k=>Object.hasOwn(args,k))&&Object.keys(args).every(k=>{
    if(!Object.hasOwn(properties,k)) return false
    const def=properties[k], v=args[k]
    if(def.enum) return def.enum.includes(v)
    if(def.oneOf) return isObj(v)||(Array.isArray(v)&&v.every(isObj))
    if(def.type==='integer') return Number.isInteger(v)&&v>=def.minimum&&v<=def.maximum
    return isObj(v)
  })
}
const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05']
let stage='new'
function rpc(text) {
  let msg
  const error=(code,message,id=null)=>({jsonrpc:'2.0',id,error:{code,message}})
  try {msg=core.parse(text)} catch(e) {return error(-32700,core.message(e,lang))}
  if(!isObj(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string'||
    ('id' in msg&&typeof msg.id!=='string'&&!Number.isSafeInteger(msg.id))||'error' in msg||'result' in msg)
    return error(-32600,say('Invalid request','请求无效'))
  const {id,method,params={}}=msg
  if(id===undefined) {
    if(method==='notifications/initialized'&&stage==='starting'&&isObj(params)) stage='ready'
    return
  }
  const ok=result=>({jsonrpc:'2.0',id,result})
  const invalid=()=>error(-32602,say('Check the tool name and parameters.','请核对工具名称和参数。'),id)
  if(!isObj(params)) return invalid()
  if(method==='ping') return ok({})
  if(method==='initialize') {
    const {protocolVersion,capabilities,clientInfo}=params
    if(stage!=='new'||typeof protocolVersion!=='string'||!protocolVersion||!isObj(capabilities)||
       !isObj(clientInfo)||typeof clientInfo.name!=='string'||typeof clientInfo.version!=='string') return invalid()
    stage='starting'
    return ok({protocolVersion:versions.includes(protocolVersion)?protocolVersion:versions[0],
      capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXToolMarquetry',version:'0.1.0'}})
  }
  if(stage!=='ready') return error(-32002,say('Initialize the session first.','请先初始化会话。'),id)
  if(method==='tools/list') return Object.keys(params).every(k=>k==='_meta')?ok({tools}):invalid()
  if(method!=='tools/call') return error(-32601,say('Unknown method','未知方法'),id)
  const index=tools.findIndex(t=>t.name===params.name)
  if(!valid(tools[index],params.arguments)||Object.keys(params).some(k=>!['name','arguments','_meta'].includes(k))) return invalid()
  try {
    const result=catalog[index][3](params.arguments)
    return ok({content:[{type:'text',text:JSON.stringify(result)}]})
  } catch(e) {
    return ok({isError:true,content:[{type:'text',text:core.message(e,lang)}]})
  }
}
async function write(text) {
  if(!process.stdout.write(text+'\n')) await new Promise(resolve=>process.stdout.once('drain',resolve))
}
async function main() {
  const command=argv[0]
  if(!argv.length||(argv.length===1&&['--help','-h'].includes(command))) return write(usage)
  const entry=catalog.find(t=>t[0]===command)
  if(argv.length!==1||(!entry&&command!=='--stdio')) {
    process.exitCode=2
    console.error(usage)
    return
  }
  process.stdin.setEncoding('utf8')
  let buffer='',overflow=false
  function append(part) {
    if(buffer.length+part.length>4194304) overflow=true
    if(!overflow) buffer+=part
  }
  async function line() {
    const result=rpc(overflow?'':buffer)
    buffer=''
    overflow=false
    if(result) await write(JSON.stringify(result))
  }
  for await(const chunk of process.stdin) {
    if(entry) {append(chunk);continue}
    const parts=chunk.split('\n')
    for(let j=0;j<parts.length;j++) {
      append(parts[j])
      if(j<parts.length-1) await line()
    }
  }
  if(entry) {
    if(overflow) throw {code:'size'}
    return write(JSON.stringify(entry[3](core.parse(buffer))))
  }
  if(buffer||overflow) await line()
}
main().catch(e=>{
  console.error(core.message(e,lang))
  process.exitCode=1
})
