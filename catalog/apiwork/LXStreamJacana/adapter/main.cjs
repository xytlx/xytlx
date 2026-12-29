'use strict'
const {once}=require('node:events')
const {pack,schedule,explain,maxBytes}=require('./core.cjs')
const protocolVersion='2025-11-25'
const defaultLang=process.argv.includes('--lang=zh-CN')?'zh-CN':'en'
const zh=defaultLang==='zh-CN'
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
const schema=(properties,required)=>({type:'object',properties,required,additionalProperties:false})
const position={type:'integer',minimum:1,maximum:5000}
const common={
  text:{type:'string',minLength:1,maxLength:maxBytes,description:zh?'直接提供 JSON 或 JSONL 内容，最大 2 MiB。':'Inline JSON or JSONL records or a jacana/1 set, up to 2 MiB. No paths.'},
  clips:{type:'array',minItems:1,maxItems:100,description:zh?'按顺序拼接，各段从 1 开始，两端均计入。':'Join in this order. Use one-based inclusive positions in each session.',
    items:schema({session:{type:'string',minLength:1,maxLength:160},from:position,to:position},['session','from','to'])},
  language:{type:'string',enum:['en','zh-CN'],default:defaultLang}
}
const tools=['jacana_pack','jacana_replay'].map((name,i)=>({
  name,description:i?
    (zh?'生成本地回放时间表和已遮盖会话集，无网络操作。':'Compute a local replay schedule and masked set. Never transmits frames.'):
    (zh?'将日志按会话分组，遮盖常见认证字段，按需合并选段。':'Group logs by session, mask common credentials and optionally join clips into a reusable set.'),
  inputSchema:schema(i?{...common,speed:{type:'number',minimum:0.25,maximum:8,default:1}}:common,['text']),
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}))
function valid(x,s){
  if(s.type==='object')return object(x)&&s.required.every(k=>Object.hasOwn(x,k))&&
    Object.keys(x).every(k=>Object.hasOwn(s.properties,k)&&valid(x[k],s.properties[k]))
  if(s.type==='array')return Array.isArray(x)&&x.length>=s.minItems&&x.length<=s.maxItems&&x.every(v=>valid(v,s.items))
  if(s.type==='string')return typeof x==='string'&&(s.enum?s.enum.includes(x):x.length>=s.minLength&&x.length<=s.maxLength)
  return Number.isFinite(x)&&(s.type!=='integer'||Number.isInteger(x))&&x>=s.minimum&&x<=s.maximum
}
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
let initialized=false
function handle(q){
  if(!object(q)||q.jsonrpc!=='2.0'||typeof q.method!=='string'||
    ('id' in q&&!(Number.isSafeInteger(q.id)||typeof q.id==='string'&&q.id.length<=256)))
    return error(null,-32600,zh?'请求无效':'Invalid request')
  const {id,method,params={}}=q
  if(id===undefined)return
  const ok=result=>({jsonrpc:'2.0',id,result})
  const lang=params?.arguments?.language??defaultLang
  const bad=()=>error(id,-32602,lang==='zh-CN'?'工具名或参数无效':'Invalid tool name or parameters')
  if(!object(params))return bad()
  if(method==='ping')return ok({})
  if(method==='initialize'){
    if(typeof params.protocolVersion!=='string')return bad()
    initialized=true
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXStreamJacana',version:'0.1.0'}})
  }
  if(!initialized)return error(id,-32002,zh?'请先初始化':'Initialize first')
  if(method==='tools/list')return ok({tools})
  if(method!=='tools/call')return error(id,-32601,zh?'未知方法':'Method not found')
  const tool=tools.find(t=>t.name===params.name)
  const args=params.arguments
  if(!tool||!valid(args,tool.inputSchema))return bad()
  try{
    const set=pack(args.text,args.clips)
    const replay=tool.name==='jacana_replay'
    const message=lang==='zh-CN'?
      (replay?'已生成本地回放时间表。':'会话集已生成。')+'分享前请检查遮盖结果。':
      (replay?'Local replay schedule ready. ':'Session set ready. ')+'Review masking before sharing.'
    const result={message,set}
    if(replay)result.schedule=schedule(set,args.speed)
    return ok({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:false})
  }catch(e){
    return ok({isError:true,content:[{type:'text',text:explain(e,lang)}]})
  }
}
// Bound raw bytes before decoding, drop an overlong line, then accept the next request.
async function serve(){
  const cap=8*1024*1024, decoder=new TextDecoder('utf-8',{fatal:true})
  let parts=[],length=0
  async function flush(){
    let response
    if(length>cap)response=error(null,-32600,zh?'请求行过长':'Line too long')
    else if(length){
      try{response=handle(JSON.parse(decoder.decode(Buffer.concat(parts))))}
      catch{response=error(null,-32700,zh?'解析失败':'Parse error')}
    }
    length=0
    parts=[]
    if(response&&!process.stdout.write(JSON.stringify(response)+'\n'))await once(process.stdout,'drain')
  }
  for await(const chunk of process.stdin){
    let start=0
    while(start<chunk.length){
      const lf=chunk.indexOf(10,start)
      const end=lf===-1?chunk.length:lf
      length+=end-start
      if(length<=cap)parts.push(chunk.subarray(start,end))
      if(lf!==-1)await flush()
      start=end+1
    }
  }
  await flush()
}
serve().catch(()=>{process.exitCode=1})
