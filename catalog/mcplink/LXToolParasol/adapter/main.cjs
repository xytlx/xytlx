'use strict'
const {evaluate,parseJSON,explain}=require('./core.cjs')
const {once}=require('node:events')
const args=process.argv.slice(2)
const index=args.indexOf('--lang')
const lang=index<0?'en':args.splice(index,2)[1]
const t=(en,zh)=>lang==='zh-CN'?zh:en
const version='2025-11-25'
const MAX=262144
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x)
const schema=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false})
const list={type:'array',maxItems:128,uniqueItems:true,items:{type:'string',pattern:'^[A-Za-z0-9._-]{1,128}$'}}
const enabled={type:'boolean'}
const base={
  server:{type:'string',pattern:'^[A-Za-z0-9_-]{1,64}$'},
  tools:{...list,minItems:1},
  current:schema({enabled,enabled_tools:list,disabled_tools:list})
}
const tools=[
  {name:'preview_policy',description:t('Calculate visible tools, overlaps and unknown names for one supplied Codex server.','核算指定 Codex 服务器的可见工具、名单冲突和未知名称。'),
    inputSchema:schema(base,['server','tools'])},
  {name:'plan_changes',description:t('Preview show/hide edits and return changed TOML lines for manual review. Server off overrides tool settings.','按显示或隐藏要求预览工具变化并生成局部 TOML 供人工复核。服务器关闭时工具均不可见。'),
    inputSchema:schema({...base,edits:schema({enabled,show:list,hide:list})},['server','tools','edits'])}
].map(x=>({...x,annotations:{readOnlyHint:true,openWorldHint:false}}))
function run(name,input) {
  if(name==='preview_policy') return evaluate(input)
  if(!object(input)|| !object(input.edits)) throw new Error()
  const {edits,...rest}=input
  return evaluate(rest,edits)
}
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
let stage=0
function handle(q) {
  const invalid=()=>error(null,-32600,t('Invalid request','无效请求'))
  if(!object(q)||q.jsonrpc!=='2.0'||typeof q.method!=='string') return invalid()
  const {id,method,params={}}=q
  if(!Object.hasOwn(q,'id')) {
    if(method==='notifications/initialized' && stage===1 && object(params)) stage=2
    return
  }
  if(typeof id!=='string' && !Number.isSafeInteger(id)) return invalid()
  const ok=result=>({jsonrpc:'2.0',id,result})
  const bad=()=>error(id,-32602,t('Invalid parameters','参数无效'))
  if(!object(params)) return bad()
  if(method==='ping') return ok({})
  if(method==='initialize') {
    if(stage!==0) return invalid()
    if(typeof params.protocolVersion!=='string' || !params.protocolVersion || !object(params.capabilities) ||
      !object(params.clientInfo) || typeof params.clientInfo.name!=='string' || typeof params.clientInfo.version!=='string') return bad()
    stage=1
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXToolParasol',version:'0.1.0'}})
  }
  if(stage!==2) return error(id,-32002,t('Finish initialization first','请先完成初始化'))
  if(method==='tools/list') return ok({tools})
  if(method!=='tools/call') return error(id,-32601,t('Unknown method','方法不存在'))
  if(!tools.some(tool=>tool.name===params.name) || !object(params.arguments)) return bad()
  try {
    const result=run(params.name,params.arguments)
    return ok({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:false})
  } catch(e) {
    return ok({content:[{type:'text',text:explain(e,lang)}],isError:true})
  }
}
async function output(value) {
  if(value && !process.stdout.write(JSON.stringify(value)+'\n')) await once(process.stdout,'drain')
}
// Bound buffering even if an input line never terminates. Discard until the next LF.
async function input(command) {
  const buf=Buffer.alloc(MAX)
  let length=0
  const decode=new TextDecoder('utf-8',{fatal:true})
  async function finish() {
    try {
      if(length>MAX) throw new Error()
      const data=parseJSON(decode.decode(buf.subarray(0,length)))
      await output(command?run(command,data):handle(data))
    } catch(e) {
      if(command) {
        console.error(explain(e,lang))
        process.exitCode=1
      } else await output(error(null,-32700,t('Invalid or oversized JSON','JSON 无效或过大')))
    }
    length=0
  }
  for await (const chunk of process.stdin) {
    let start=0
    while(start<chunk.length) {
      const nl=command?-1:chunk.indexOf(10,start)
      const end=nl<0?chunk.length:nl
      if(length+end-start<=MAX) chunk.copy(buf,length,start,end)
      length+=end-start
      if(nl!==-1) await finish()
      start=end+1
    }
  }
  if(command || length) await finish()
}
function main(){
  const [command]=args
  if(!['en','zh-CN'].includes(lang) || args.length>1 || ![undefined,'--help','--example',...tools.map(x=>x.name)].includes(command)){
    console.error(t('Invalid arguments. Try --help.','参数有误，请查看 --help。'))
    process.exitCode=2
  } else if(command==='--help') {
    console.log('LXToolParasol 0.1.0\nnode main.cjs [--lang en|zh-CN] [--example|preview_policy|plan_changes]')
    console.log(t('No command starts MCP stdio. Pipe one JSON object into a command. No settings are read or applied.','无子命令时启动 MCP 标准输入输出服务。子命令从标准输入读取一个 JSON 对象。工具不会读取或应用设置。'))
    console.log('node main.cjs --example | node main.cjs plan_changes')
    for(const tool of tools) console.log(tool.name+'  '+tool.description)
  } else if(command==='--example') {
    console.log(JSON.stringify({server:'notes',tools:['read','edit'],current:{},edits:{hide:['edit']}}))
  } else return input(command)
}
Promise.resolve(main()).catch(()=>{process.exitCode=1})
