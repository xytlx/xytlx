'use strict'
const {once}=require('node:events')
const {schedule,calendar,format,InputError}=require('./core.cjs')
const args=process.argv.slice(2)
const index=args.indexOf('--lang')
const zh=index>=0 && args.splice(index,2)[1]==='zh-CN'
const language=zh?'zh-CN':'en'
const tr=(en,cn)=>zh?cn:en
const limit=262144
const protocolVersion='2025-11-25'
const help=tr(
  'Usage: node main.cjs [schedule|calendar|--help] [--lang en|zh-CN]\nNo command starts MCP stdio. Pipe JSON (now, entries, optional alarmMinutes) to schedule or calendar. Output is JSON or iCalendar. Empty calendar means no future events.',
  '用法：node main.cjs [schedule|calendar|--help] [--lang en|zh-CN]\n不加命令会启动 MCP 标准输入输出服务。向 schedule 或 calendar 输入含 now、entries 和可选 alarmMinutes 的 JSON，分别输出排程 JSON 或日历文本。没有未来事件时日历输出为空。')
const time={type:'string',maxLength:80,pattern:format.source,description:tr(
  '2000–2099, YYYY-MM-DDTHH:mm[:ss]Z, numeric offset ±HH:MM, or YYYY-MM-DD HH:mm Area/City. Omit unknown entry times.',
  '2000–2099 年，YYYY-MM-DDTHH:mm[:ss]Z、数字偏移 ±HH:MM 或 YYYY-MM-DD HH:mm Area/City。未知的记录时间可省略。')}
const name={type:'string',minLength:1,maxLength:80,pattern:'^(?=.*\\S)[^\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029\\u202a-\\u202e\\u2066-\\u2069]+$'}
function item(kind,fields) {
  return {type:'object',additionalProperties:false,required:['id','service','kind'],
    properties:{id:{type:'string',pattern:'^[A-Za-z0-9_-]{1,64}$',
      description:tr('Unique stable ID, also used in calendar UIDs.','唯一且稳定的记录标识，也用于日历 UID。')},
      kind:{type:'string',const:kind},service:name,label:name,...fields}}
}
const inputSchema={type:'object',additionalProperties:false,required:['now','entries'],properties:{
  now:time,entries:{type:'array',maxItems:200,items:{oneOf:[
    item('reset',{startsAt:time,expiresAt:time,used:{type:'boolean',default:false}}),
    item('recovery',{recoverAt:time})]}},
  alarmMinutes:{type:'integer',minimum:0,maximum:10080,default:0,
    description:tr('Minutes before each calendar event. Zero disables alarms.','日历事件提前提醒的分钟数，0 关闭提醒。')}
}}
const tools=[
  ['quota_schedule',tr('Schedule explicit reset windows and recovery times against now. Returns local and UTC times, status and seconds. No account access.',
    '按给定的 now 为重置券及恢复时刻排程，返回本地时间、UTC、状态与剩余秒数。不读取账号。')],
  ['quota_calendar',tr('Return iCalendar text for known future openings, expiries and recovery times. Empty text if none. Does not install reminders.',
    '为已知的未来生效、失效与恢复时刻返回日历文本。没有事件时返回空文本。不会安装提醒。')]
].map(([name,description])=>({name,description,inputSchema,annotations:{readOnlyHint:true,openWorldHint:false}}))
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x)
const fault=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
const parseError=()=>fault(null,-32700,tr('Invalid UTF-8 JSON or line exceeds 256 KiB.','JSON 编码或语法无效，或单行超过 256 KiB。'))
const message=err=>err instanceof InputError?err.display(language):tr('Check the JSON input and 256 KiB limit.','请检查 JSON 输入和 256 KiB 上限。')
let phase='new'
function respond(request) {
  const invalid=()=>fault(null,-32600,tr('Invalid request.','请求无效。'))
  if(!object(request)||request.jsonrpc!=='2.0'||typeof request.method!=='string') return invalid()
  const {method,id,params={}}=request
  if(id===undefined) {
    if(method==='notifications/initialized' && phase==='negotiated' && object(params)) phase='ready'
    return null
  }
  if(!(typeof id==='string'||Number.isSafeInteger(id))) return invalid()
  const ok=result=>({jsonrpc:'2.0',id,result})
  const bad=()=>fault(id,-32602,tr('Invalid parameters or unknown tool.','参数无效或工具名未知。'))
  if(!object(params)) return bad()
  if(method==='ping') return ok({})
  if(method==='initialize') {
    if(phase!=='new'||typeof params.protocolVersion!=='string'||!object(params.capabilities)||
      !object(params.clientInfo)||typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string') return bad()
    phase='negotiated'
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXResetGnomon',version:'0.1.0'}})
  }
  if(phase!=='ready') return fault(id,-32002,tr('Initialize the session first.','请先初始化会话。'))
  if(method==='tools/list') return ok({tools})
  if(method!=='tools/call') return fault(id,-32601,tr('Unknown method.','未知方法。'))
  if(!tools.some(t=>t.name===params.name)||!object(params.arguments)) return bad()
  try {
    const plan=schedule(params.arguments)
    const asText=params.name==='quota_calendar'
    const text=asText?calendar(plan,language):JSON.stringify(plan)
    return ok({content:[{type:'text',text}],...asText?{}:{structuredContent:plan},isError:false})
  } catch(err) {
    return ok({content:[{type:'text',text:message(err)}],isError:true})
  }
}

// Read bounded UTF-8 frames and discard the remainder of any overlong line.
async function* frames(byLine) {
  const buf=Buffer.alloc(limit)
  let size=0,overflow=false
  function decode(){
    if(overflow) return undefined
    try {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,size)))}
    catch {return undefined}
  }
  for await(const chunk of process.stdin) {
    let start=0
    while(start<chunk.length) {
      const end=byLine?chunk.indexOf(10,start):-1
      const stop=end<0?chunk.length:end
      if(size+stop-start>limit) overflow=true
      if(!overflow) size+=chunk.copy(buf,size,start,stop)
      if(end===-1) break
      yield decode()
      size=0
      overflow=false
      start=end+1
    }
  }
  if(size||overflow||!byLine) yield decode()
}
async function main(){
  if(args.length===1 && args[0]==='--help') return console.log(help)
  if(args.length>1||args.length===1&&!['schedule','calendar'].includes(args[0])) {
    console.error(help)
    process.exitCode=2
    return
  }
  const rpc=args.length===0
  for await(const value of frames(rpc)) {
    if(rpc) {
      const answer=value===undefined?parseError():respond(value)
      if(answer&&!process.stdout.write(JSON.stringify(answer)+'\n')) await once(process.stdout,'drain')
    } else {
      if(value===undefined) throw Error()
      const result=schedule(value)
      process.stdout.write(args[0]==='calendar'?calendar(result,language):JSON.stringify(result,null,2)+'\n')
    }
  }
}
main().catch(err=>{
  if(args.length) console.error(message(err))
  process.exitCode=1
})
