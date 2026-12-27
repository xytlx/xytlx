'use strict'
const {run,explain}=require('./core.cjs')
const args=process.argv.slice(2)
const lang=args.includes('--lang') && args[args.indexOf('--lang')+1]==='zh-CN'?'zh-CN':'en'
const tr=(en,zh)=>lang==='en'?en:zh
const protocolVersion='2025-11-25'
const description=tr(
  'Name Markdown plans for one project. Supply project or a previous index. Preview by default. Reserve to return an updated index. Undo takes only action and index. Supply data, never paths. No disk changes.',
  '为一个项目的 Markdown 计划编号。提供项目名或旧索引，默认预演。预留会返回更新后的索引，撤回只需 action 和 index。仅传数据，不传路径，不操作磁盘。')
if (args.includes('--help')||args.includes('-h')) {
  console.log('LXPlanOrrery 0.1.0 · MCP stdio\nnode main.cjs [--lang en|zh-CN] [--help]\n'+description+'\n'+
    tr('Use a local MCP client with name_plans. Example arguments','使用本地 MCP 客户端调用 name_plans。示例参数')+
    '\n{"project":"Atlas","action":"reserve","plans":[{"title":"First draft"}]}')
  process.exit(0)
}
const str={type:'string'}
const obj=properties=>({type:'object',properties,additionalProperties:false})
const tool={
  name:'name_plans', description,
  annotations:{readOnlyHint:true,openWorldHint:false,idempotentHint:true},
  inputSchema:obj({
    action:{...str,enum:['preview','reserve','undo'],default:'preview'},
    project:{...str,maxLength:60},
    index:{type:'object',description:tr('Previous v1 index, unchanged','上一轮的完整 v1 索引')},
    template:{...str,maxLength:100,description:tr(
      'Default PLAN-{n}-{slug}.md. One {n} or {n:4}, optional {slug}, {date}, {branch}.',
      '默认 PLAN-{n}-{slug}.md。保留一个 {n} 或 {n:4}，可用 {slug}、{date}、{branch}。')},
    start:{type:'integer',minimum:1,maximum:999999,description:tr('Optional first candidate, otherwise continue after the highest number.','可指定起点，默认从最大编号后继续。')},
    existing:{type:'array',maxItems:2000,items:str},
    date:{...str,format:'date'},branch:{...str,maxLength:80},
    plans:{type:'array',minItems:1,maxItems:50,items:{...obj({
      title:{...str,maxLength:120},body:{...str,maxLength:65536}
    }),required:['title']}}
  })
}
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const rpc=(id,result)=>({jsonrpc:'2.0',id,result})
const failure=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
const parseError=()=>failure(null,-32700,tr('Invalid UTF-8 JSON or line above 2 MiB.','JSON 或 UTF-8 无效，或消息超过 2 MiB。'))
let state='new'
function dispatch(m) {
  if(!object(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string'||
    ('id' in m && !Number.isSafeInteger(m.id) && typeof m.id!=='string'))
    return failure(null,-32600,tr('Invalid request.','请求格式错误。'))
  const {id,method,params:p={}}=m
  if(id===undefined) {
    if(method==='notifications/initialized' && state==='starting' && object(p)) state='ready'
    return
  }
  const invalid=()=>failure(id,-32602,tr('Check the method parameters and tool name.','请检查方法参数和工具名称。'))
  if(!object(p))return invalid()
  if(method==='ping') return rpc(id,{})
  if(method==='initialize'){
    if(state!=='new'||typeof p.protocolVersion!=='string'||!object(p.capabilities)
      ||!object(p.clientInfo)||typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string')return invalid()
    state='starting'
    return rpc(id,{protocolVersion,capabilities:{tools:{}},serverInfo:{name:'LXPlanOrrery',version:'0.1.0'}})
  }
  if(state!=='ready')return failure(id,-32002,tr('Initialize the session first.','请先初始化会话。'))
  if(method==='tools/list')return rpc(id,{tools:[tool]})
  if(method!=='tools/call')return failure(id,-32601,tr('Unknown method.','未知方法。'))
  if(p.name!==tool.name||!object(p.arguments))return invalid()
  try {
    const result=run(p.arguments)
    return rpc(id,{content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result})
  } catch(err) {
    return rpc(id,{isError:true,content:[{type:'text',text:explain(err,lang)}]})
  }
}

// Keep only one bounded frame. Discard oversize frames through LF, then resume.
async function serve(){
  const frame=Buffer.alloc(2*1024*1024)
  const decoder=new TextDecoder('utf-8',{fatal:true})
  let length=0,overflow=false
  for await(const chunk of process.stdin) {
    for(let pos=0;pos<chunk.length;) {
      const lf=chunk.indexOf(10,pos)
      const end=lf<0?chunk.length:lf
      if(length+end-pos>frame.length) overflow=true
      if(!overflow)length+=chunk.copy(frame,length,pos,end)
      if(lf<0) break
      pos=end+1
      let response
      try {
        response=overflow?parseError():dispatch(JSON.parse(decoder.decode(frame.subarray(0,length))))
      } catch { response=parseError() }
      length=0
      overflow=false
      if(response&&!process.stdout.write(JSON.stringify(response)+'\n'))
        await require('node:events').once(process.stdout,'drain')
    }
  }
}
serve().catch(()=>{process.exitCode=1})
