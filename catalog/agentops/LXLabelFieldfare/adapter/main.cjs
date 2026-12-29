'use strict'
const {once}=require('node:events')
const {schema,replay,MAX}=require('./core.cjs')
const args=process.argv.slice(2)
let lang='en'
const at=args.indexOf('--lang')
if(at!==-1) {
  if(args[at+1]==='zh-CN') lang='zh-CN'
  args.splice(at,2)
}
const say=(en,zh)=>lang==='zh-CN'?zh:en
const help=say(
  'LXLabelFieldfare · Offline issue rule replay\nnode main.cjs [--lang en|zh-CN] [--run | --help]\nDefault: MCP stdio. --run reads one version 1 JSON batch from stdin and prints the report. 1 MiB per input. See README.md for fields.',
  'LXLabelFieldfare · 离线议题规则预演\nnode main.cjs [--lang en|zh-CN] [--run | --help]\n默认启动 MCP 标准输入输出服务。--run 从标准输入读取一批版本 1 JSON 并打印报告。每次输入最多 1 MiB，字段见 README.md。')
const tool={name:'replay_board',description:say(
  'Replay issue events in order without side effects. Higher priority wins, then array order. Omit on.value for any value. Include baseline rules for a comparison. Returns moves, per-step conflicts, loops and safeguards.',
  '按顺序只读回放议题事件。优先级高者优先，同分按列表顺序。省略 on.value 可匹配任意值，提供 baseline 规则可比较。返回移动、逐步冲突证据、循环与保护清单。'),
  inputSchema:schema,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}
const protocolVersion='2025-11-25'
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
const oversized=say('Input exceeds 1 MiB. Split the batch.','输入超过 1 MiB，请拆分批次。')
const badJSON=say('Invalid UTF-8 JSON.','请提供有效的 UTF-8 JSON。')
const decode=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b))
let phase=0
function dispatch(b) {
  if(!b) return error(null,-32700,oversized)
  let m
  try {m=decode(b)} catch {return error(null,-32700,badJSON)}
  const {id,method,params:p={}}=m||{}
  if(!record(m)||m.jsonrpc!=='2.0'||typeof method!=='string'||
     (id!==undefined&&typeof id!=='string'&&!Number.isSafeInteger(id)))
    return error(null,-32600,say('Invalid request.','无效请求。'))
  if(id===undefined) {
    if(method==='notifications/initialized'&&phase===1&&record(p)) phase=2
    return
  }
  const ok=result=>({jsonrpc:'2.0',id,result})
  const invalid=()=>error(id,-32602,say('Check method parameters and tool name.','请核对方法参数和工具名。'))
  if(!record(p)) return invalid()
  if(method==='ping') return ok({})
  if(method==='initialize') {
    if(phase!==0||typeof p.protocolVersion!=='string'||!record(p.capabilities)||
       typeof p.clientInfo?.name!=='string'||typeof p.clientInfo?.version!=='string') return invalid()
    phase=1
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXLabelFieldfare',version:'0.1.1'}})
  }
  if(phase!==2) return error(id,-32002,say('Initialize the server first.','请先初始化服务。'))
  if(method==='tools/list') return ok({tools:[tool]})
  if(method!=='tools/call') return error(id,-32601,say('Unknown method.','未知方法。'))
  if(p.name!==tool.name || (p.arguments!==undefined&&!record(p.arguments))) return invalid()
  try {
    const report=replay(p.arguments??{},lang)
    return ok({isError:false,content:[{type:'text',text:JSON.stringify(report)}],structuredContent:report})
  } catch(e) {
    return ok({isError:true,content:[{type:'text',text:e.message}]})
  }
}
async function serve() {
  // Bound the line before decoding, drain oversized frames up to the next LF.
  const buffer=Buffer.alloc(MAX+1)
  let used=0
  async function flush() {
    if(used<=MAX+1&&buffer[used-1]===13) used--
    const response=dispatch(used>MAX?null:buffer.subarray(0,used))
    used=0
    if(response&&!process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain')
  }
  for await(const chunk of process.stdin) {
    let start=0
    while(start<chunk.length) {
      const lf=chunk.indexOf(10,start), stop=lf<0?chunk.length:lf
      if(used<=MAX) chunk.copy(buffer,used,start,stop)
      used+=stop-start
      if(lf>=0) await flush()
      start=stop+1
    }
  }
  if(used) await flush()
}
async function run() {
  if(!args.length) return serve()
  if(args.length===1&&args[0]==='--help') return console.log(help)
  if(args.length!==1||args[0]!=='--run') throw new Error(help)
  const parts=[]
  let len=0
  for await (const b of process.stdin) {
    len+=b.length
    if(len>MAX) throw new Error(oversized)
    parts.push(b)
  }
  let data
  try {data=decode(Buffer.concat(parts))} catch {throw new Error(badJSON)}
  console.log(JSON.stringify(replay(data,lang),null,2))
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
