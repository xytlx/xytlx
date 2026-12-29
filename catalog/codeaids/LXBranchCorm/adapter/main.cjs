'use strict'
const {plan,schema}=require('./core.cjs')
const {once}=require('node:events')
const args=process.argv.slice(2)
const index=args.indexOf('--lang')
const lang=index>=0?args.splice(index,2)[1]:'en'
const tr=(en,zh)=>lang==='zh-CN'?zh:en
const MAX=1024*1024, version='2025-11-25'
const command='node main.cjs [--lang en|zh-CN] [--plan | --help]'
const usage=command+'\n'+tr(
  'Default: MCP stdio. --plan reads one worktree plan as JSON from stdin. Supply branches (short names), worktrees (porcelain text), optional occupied paths and tasks (name, root, folder, branch, mode new + base or reuse). Exit 0 ready, 2 conflicts, 1 invalid. No commands run.',
  '默认提供 MCP 标准输入输出服务。--plan 从标准输入读取一个工作树规划 JSON。提供 branches（分支短名）、worktrees（porcelain 原文）、可选 occupied 路径和 tasks（name、root、folder、branch、mode 为 new 时另填 base，复用填 reuse）。退出码 0 可复核，2 有冲突，1 输入无效。不会执行命令。')
const invalid=tr('Invalid UTF-8 JSON input or more than 1 MiB.','输入不是有效的 UTF-8 JSON 或超过 1 MiB。')
const tool={
  name:'plan_worktrees',
  description:tr(
    'Plan Git worktrees from explicit local branches (short names), worktrees (git worktree list --porcelain text), optional occupied absolute paths and tasks. Each task needs a name, absolute root, single folder, branch and mode. For new supply a local base. For reuse omit base. Returns conflicts and review-only commands. Never execute them automatically.',
    '按本地分支短名、git worktree list --porcelain 原文、可选已占用绝对路径和任务规划工作树。每项填写任务名、绝对根目录、单层目录名、分支和模式。新建需填本地基线，复用须省略基线。返回冲突和仅供人工复核的命令，切勿自动执行。'),
  inputSchema:schema,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}
const object=v=>v!==null && typeof v==='object'&&!Array.isArray(v)
const decode=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b))
let phase=0
function handle(bytes){
  let msg, id=null
  const error=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
  try {msg=decode(bytes)} catch {return error(-32700,invalid)}
  if(!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string'||
    ('id' in msg && typeof msg.id!=='string'&&!Number.isSafeInteger(msg.id)))
    return error(-32600,tr('Invalid request','请求格式无效'))
  const {method,params:p={}}=msg
  if(!('id' in msg)){
    if(method==='notifications/initialized'&&phase===1&&object(p))phase=2
    return
  }
  id=msg.id
  const result=value=>({jsonrpc:'2.0',id,result:value})
  const wrong=()=>error(-32602,tr('Invalid parameters or tool name','参数或工具名无效'))
  if(!object(p))return wrong()
  if(method==='ping')return result({})
  if(method==='initialize'){
    if(phase||typeof p.protocolVersion!=='string'||!object(p.capabilities)||!object(p.clientInfo)||
      typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string') return wrong()
    phase=1
    return result({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXBranchCorm',version:'0.1.1'}})
  }
  if(phase!==2)return error(-32002,tr('Initialize first','请先完成初始化'))
  if(method==='tools/list')return result({tools:[tool]})
  if(method!=='tools/call')return error(-32601,tr('Unknown method','未知方法'))
  if(p.name!==tool.name)return wrong()
  try{
    const data=plan(p.arguments,lang)
    return result({isError:!data.ok,structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]})
  }catch(e){
    return result({isError:true,content:[{type:'text',text:e.message}]})
  }
}
async function serve(){
  // Bound memory even for a stream with no newline. Drop the rest of a bad line.
  const buffer=Buffer.alloc(MAX)
  let length=0
  async function flush(){
    const reply=handle(length>MAX?Buffer.alloc(0):buffer.subarray(0,length))
    length=0
    if(reply&&!process.stdout.write(JSON.stringify(reply)+'\n'))await once(process.stdout,'drain')
  }
  for await(const chunk of process.stdin){
    let start=0
    while(start<chunk.length){
      const end=chunk.indexOf(10,start)
      const stop=end<0?chunk.length:end
      if(length+stop-start<=MAX)chunk.copy(buffer,length,start,stop)
      length=Math.min(MAX+1,length+stop-start)
      if(end<0)break
      await flush()
      start=end+1
    }
  }
  if(length)await flush()
}
async function main(){
  if(!['en','zh-CN'].includes(lang)||args.length>1||(args.length&&!['--plan','--help'].includes(args[0])))throw Error(usage)
  if(!args.length)return serve()
  if(args[0]==='--help')return console.log(usage)
  const chunks=[]
  let size=0, input
  for await(const chunk of process.stdin){
    if((size+=chunk.length)>MAX)throw Error(invalid)
    chunks.push(chunk)
  }
  try{input=decode(Buffer.concat(chunks))}catch{throw Error(invalid)}
  const output=plan(input,lang)
  console.log(JSON.stringify(output,null,2))
  if(!output.ok)process.exitCode=2
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
