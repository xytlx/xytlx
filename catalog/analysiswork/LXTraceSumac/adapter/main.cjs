'use strict';
const trace=require('./core.cjs');
const argv=process.argv.slice(2);
const at=argv.indexOf('--lang');
const lang=at<0?'en':(argv.splice(at,2)[1]==='zh-CN'?'zh-CN':'en');
const t=(en,zh)=>lang==='zh-CN'?zh:en;
const version='2025-11-25', max=2*1024*1024;
const help=t(
  'LXTraceSumac 0.1.1 • Local run analysis\nnode main.cjs [--lang en|zh-CN] [--help | --analyze]\nDefault: MCP stdio. --analyze reads one JSON object on stdin. No file paths.\nExample input',
  'LXTraceSumac 0.1.1 • 本地分布分析\nnode main.cjs [--lang en|zh-CN] [--help | --analyze]\n默认启动 MCP 标准输入输出服务。--analyze 从标准输入读取一个 JSON 对象。只接受数据，不接受路径。\n输入示例'
)+'\n{"data":"group,value\\nA,1\\nA,2\\nA,3\\nA,4\\nA,30","unit":"ms"}';
const column=(en,zh,minLength=0)=>({type:'string',minLength,maxLength:256,description:t(en,zh)});
const tool={
  name:'analyze_runs',
  description:t('Compare recorded groups using type 7 quartiles, observed whiskers and 1.5 IQR outlier rows. Flags are not failures. Inline data only.',
    '按实验组计算第 7 型分位数、样本须端和超出 1.5 倍四分位距围栏的记录。离群不代表失败。仅处理直接传入的数据。'),
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,required:['data'],properties:{
    data:{description:t('Header CSV, JSON text or flat records, up to 1 MiB. Default keys group, value, id, unit and time.',
      '带表头 CSV、JSON 文本或扁平记录数组，最多 1 MiB。默认键为 group、value、id、unit 和 time。'),
      oneOf:[{type:'string',minLength:1,maxLength:1048576},
        {type:'array',minItems:1,maxItems:10000,items:{type:'object',maxProperties:64,
          propertyNames:{type:'string',minLength:1,maxLength:256},
          additionalProperties:{type:['string','number','boolean','null'],maxLength:256}}}]},
    mapping:{type:'object',additionalProperties:false,description:t('Override detected fields. Set optional columns to an empty string to disable.',
      '覆盖识别出的字段。可选列传空字符串表示禁用。'),properties:{
        group:column('Group column','实验组列',1),value:column('Measurement column','数值列',1),
        id:column('Sample identifier column','样本编号列'),unit:column('Unit column','单位列'),time:column('Time column','时间列')}},
    unit:column('Exact unit to select, or label when there is no unit column','准确匹配的单位，无单位列时作为标签',1),
    groups:{type:'array',items:column('Group name','实验组名',1),minItems:1,maxItems:60},
    sort:{type:'string',enum:['median','iqr','name','count'],default:'median'}
  }}
};
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
let phase=0;
function request(m){
  const id=object(m)&&(typeof m.id==='string'||Number.isSafeInteger(m.id))?m.id:null;
  const error=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
  const ok=result=>({jsonrpc:'2.0',id,result});
  const bad=()=>error(-32602,t('Check method parameters.','请检查方法参数。'));
  if(!object(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string'||('id' in m&&id===null))
    return error(-32600,t('Invalid request.','请求格式无效。'));
  if(!('id'in m)){
    if(m.method==='notifications/initialized'&&phase===1)phase=2;
    return;
  }
  const p=m.params===undefined?{}:m.params;
  if(!object(p))return bad();
  if(m.method==='initialize'){
    if(phase||typeof p.protocolVersion!=='string'||!object(p.capabilities)||!object(p.clientInfo)||
      typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string')return bad();
    phase=1;
    return ok({protocolVersion:version,serverInfo:{name:'LXTraceSumac',version:'0.1.1'},capabilities:{tools:{listChanged:false}}});
  }
  if(m.method==='ping')return ok({});
  if(phase!==2)return error(-32002,t('Initialize the session first.','请先初始化会话。'));
  if(m.method==='tools/list')return ok({tools:[tool]});
  if(m.method!=='tools/call')return error(-32601,t('Unknown method.','方法不存在。'));
  if(p.name!==tool.name)return bad();
  try{
    const result=trace.analyze(p.arguments);
    return ok({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:false});
  }catch(e){
    return ok({content:[{type:'text',text:trace.explain(e,lang)}],isError:true});
  }
}
function decode(bytes){return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
function parseError(){
  return {jsonrpc:'2.0',id:null,error:{code:-32700,message:t('Use one UTF-8 JSON message per line, up to 2 MiB.','每行请发送一条 UTF-8 JSON 消息，最多 2 MiB。')}};
}
async function write(value){
  if(value&&!process.stdout.write(JSON.stringify(value)+'\n'))await require('node:events').once(process.stdout,'drain');
}
// Discard an oversized packet through its newline and keep the session alive.
async function serve(cli){
  let parts=[],size=0;
  function append(chunk){
    size+=chunk.length;
    if(size<=max)parts.push(chunk);
  }
  async function flush(){
    const bytes=size>max?null:Buffer.concat(parts);
    parts=[];size=0;
    if(cli){
      let result;
      try{result=trace.analyze(decode(bytes));}
      catch(e){process.stderr.write(trace.explain(e,lang)+'\n');process.exitCode=2;return;}
      return write(result);
    }
    let message;
    try{message=decode(bytes);}catch{return write(parseError());}
    return write(request(message));
  }
  for await(const chunk of process.stdin){
    if(cli){append(chunk);continue;}
    let start=0,end;
    while((end=chunk.indexOf(10,start))>=0){
      append(chunk.subarray(start,end));await flush();start=end+1;
    }
    append(chunk.subarray(start));
  }
  if(size||cli)await flush();
}
if(argv.length===1&&argv[0]==='--help')process.stdout.write(help+'\n');
else if(argv.length===0||argv.length===1&&argv[0]==='--analyze')serve(!!argv.length).catch(()=>{process.exitCode=1;});
else{process.stderr.write(help+'\n');process.exitCode=2;}
