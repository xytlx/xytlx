'use strict';
const { once } = require('node:events');
const { pack } = require('./core.cjs');
const version='2025-11-25';
const chinese=process.argv.includes('--lang=zh-CN');
const text={type:'string'};
const name={type:'string',minLength:1,maxLength:256,pattern:'\\S'};
const tokens={type:'integer',minimum:0,maximum:1000000000};
const number={type:'integer',minimum:1,maximum:2000};
const object=(properties,required)=>({type:'object',properties,required,additionalProperties:false});
const array=(items,maxItems,minItems=0)=>({type:'array',items,minItems,maxItems});
const choices=description=>({...array(number,2000),uniqueItems:true,description});
const call=object({id:name,type:{const:'function'},function:object({name,arguments:text},['name','arguments'])},['id','type','function']);
const message={
  ...object({role:{enum:['system','user','assistant','tool']},content:{type:['string','null']},
    name,tokens,tool_call_id:name,tool_calls:array(call,128,1)},['role','content']),
  allOf:[
    {if:{properties:{role:{const:'tool'}}},then:{required:['tool_call_id']},else:{not:{required:['tool_call_id']}}},
    {if:{required:['tool_calls']},then:{properties:{role:{const:'assistant'}}},else:{properties:{content:text}}}
  ]
};
const attachment={...object({turn:number,name:{...name,allOf:[{pattern:'^[^\\r\\n]+$'}]},tokens,text},['turn','name']),
  anyOf:[{required:['tokens']},{required:['text']}]};
const tool={
  name:'budget_tansy_pack',
  description:chinese?'在上下文窗口内保留完整轮次和成对工具消息。缺少 token 数时估算。先检查 ok、omitted 和 references。':
    'Pack full user turns with matched tool results, newest first after pins. Missing token counts are estimates. Check ok, omitted and references before using messages.',
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{ $schema:'https://json-schema.org/draft/2020-12/schema',
    ...object({
      window:{...tokens,minimum:1,description:chinese?'上下文总 token 数':'Total context tokens'},
      reserve:{...tokens,default:0,description:chinese?'预留回复量':'Tokens reserved for the reply'},
      messages:{...array(message,2000,1),description:chinese?'系统消息在前。每轮从 user 开始，工具调用后须紧跟匹配结果。':'Leading systems, then user-led turns. Tool calls must be followed by matching results. Supplied counts include framing.'},
      attachments:{...array(attachment,500),description:chinese?'轮次从 1 起。无文本时只计入容量，需另附原件。':'One-based turn. Text is appended. Without text, count only and attach separately.'},
      fixedSystems:choices(chinese?'系统消息编号，默认全部':'One-based system numbers to include. Defaults to all.'),
      requiredTurns:choices(chinese?'必留轮次编号，默认空':'One-based mandatory turns. Defaults to none.'),
      lang:{enum:['en','zh-CN'],default:chinese?'zh-CN':'en'}
    },['window','messages'])}
};
const dict=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const messages={
  'Parse error':'JSON 解析失败',
  'Invalid Request':'请求格式无效',
  'Invalid params':'参数无效',
  'Invalid initialize params':'初始化参数无效',
  'Initialize first':'请先初始化服务',
  'Method not found':'找不到此方法',
  'Unknown tool or invalid arguments':'工具不存在或参数无效',
  'Request exceeds 2 MiB':'请求超过 2 MiB'
};
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message:chinese?messages[message]:message}});
let initialized=false;
function dispatch(line){
  let req;
  try{req=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(line));}
  catch{return error(null,-32700,'Parse error');}
  if(!dict(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||
      ('id' in req && typeof req.id!=='string' && !Number.isSafeInteger(req.id)))
    return error(null,-32600,'Invalid Request');
  const {id,method,params={}}=req;
  if(id===undefined) return;
  const answer=result=>({jsonrpc:'2.0',id,result});
  if(!dict(params))return error(id,-32602,'Invalid params');
  if(method==='initialize'){
    if(typeof params.protocolVersion!=='string'||!dict(params.capabilities)||!dict(params.clientInfo))
      return error(id,-32602,'Invalid initialize params');
    initialized=true;
    return answer({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXBudgetTansy',version:'0.1.0'}});
  }
  if(method==='ping')return answer({});
  if(!initialized)return error(id,-32002,'Initialize first');
  if(method==='tools/list')return answer({tools:[tool]});
  if(method!=='tools/call')return error(id,-32601,'Method not found');
  if(params.name!==tool.name||!dict(params.arguments))return error(id,-32602,'Unknown tool or invalid arguments');
  try{
    const plan=pack({lang:chinese?'zh-CN':'en',...params.arguments});
    return answer({isError:!plan.ok,structuredContent:plan,content:[{type:'text',text:JSON.stringify(plan)}]});
  }catch(e){
    const safe=e.constructor===Error ? e.message : (chinese?'输入无效':'Invalid input');
    return answer({isError:true,content:[{type:'text',text:safe}]});
  }
}
// Consume bytes until LF. Never accumulate an unbounded partial request.
async function serve(){
  const cap=2*1024*1024;
  const buffer=Buffer.alloc(cap);
  let length=0;
  async function flush(){
    if(length===0)return;
    const response=length>cap ? error(null,-32600,'Request exceeds 2 MiB') : dispatch(buffer.subarray(0,length));
    length=0;
    if(response&&!process.stdout.write(JSON.stringify(response)+'\n'))await once(process.stdout,'drain');
  }
  for await(const chunk of process.stdin){
    let from=0;
    while(from<chunk.length){
      const end=chunk.indexOf(10,from);
      const until=end<0?chunk.length:end;
      if(length+until-from<=cap)chunk.copy(buffer,length,from,until);
      length+=until-from;
      if(end<0)break;
      await flush();
      from=end+1;
    }
  }
  await flush();
}
process.stdout.on('error',()=>{process.exitCode=1;process.stdin.destroy();});
serve().catch(()=>{process.exitCode=1;});
