'use strict';
const K=require('./core.cjs');
const args=process.argv.slice(2);
const index=args.indexOf('--lang');
const zh=index>=0 && args.splice(index,2)[1]==='zh-CN';
const tr=(en,cn)=>zh?cn:en;
const protocolVersion='2025-11-25';
const help=tr(
  'LXMergeKestrel 0.1.1 · Node 20+\nnode main.cjs [inspect | merge | --help] [--lang en|zh-CN]\nNo command: MCP on stdio. inspect: marked UTF-8 stdin → JSON. merge: JSON {text,version,sourceId,choices} → merged text. See README.md for choices.',
  'LXMergeKestrel 0.1.1 · Node 20+\nnode main.cjs [inspect | merge | --help] [--lang en|zh-CN]\n无命令时启动 MCP 标准输入输出服务。inspect 从标准输入读取 UTF-8 冲突文本并输出 JSON。merge 读取 {text,version,sourceId,choices} 并输出合并文本。选择格式见 README.md。');
const max=8*1024*1024;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const schema=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const textType={type:'string',maxLength:K.limit};
const id={type:'integer',minimum:1,maximum:500};
const tools=[
  {name:'inspect_conflicts',description:tr('Parse marked conflict text. Returns version, sourceId and numbered blocks. Missing base is null.',
    '解析带冲突标记的原文，返回版本、原文摘要与编号冲突块。缺失的基线为 null。'),
    inputSchema:schema({text:textType})},
  {name:'merge_conflicts',description:tr('Resolve every conflict in the exact inspected text using explicit choices. Returns merged text. Empty manual text deletes the block.',
    '按显式选择解决已解析原文中的所有冲突，返回合并文本。手写空文本会删除该块。'),
    inputSchema:schema({text:textType,version:{type:'integer',const:1},sourceId:{type:'string',pattern:'^[0-9a-f]{64}$'},
      choices:{type:'array',minItems:1,maxItems:500,items:{oneOf:[
        schema({id,choice:{type:'string',enum:['ours','theirs','ours-first','theirs-first']}}),
        schema({id,choice:{type:'string',const:'manual'},text:textType})]}}})}
];
const invalid=tr('Invalid arguments. Check the tool schema.','参数无效，请核对工具字段。');
async function run(name,a){
  const inspect=name===tools[0].name;
  if(!K.exact(a,inspect?['text']:['text','version','sourceId','choices'])) throw new Error('args');
  const {text,...p}=a;
  const doc=await K.parse(text);
  const {version,sourceId,blocks}=doc;
  if(inspect) return {version,sourceId,blocks};
  return {text:K.merge(doc,p)};
}
const explain=e=>e.message==='args'?invalid:K.explain(e,zh);
const send=o=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...o})+'\n');
let phase=0;
async function dispatch(req){
  const hasId=obj(req)&&Object.hasOwn(req,'id');
  const validId=hasId&&(typeof req.id==='string'||Number.isSafeInteger(req.id));
  const id=validId?req.id:null;
  const error=(code,message)=>send({id,error:{code,message}});
  const ok=result=>send({id,result});
  if(!obj(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||(hasId&&!validId))
    return error(-32600,tr('Invalid request','请求格式无效'));
  const {method,params:p={}}=req;
  if(!hasId){
    if(method==='notifications/initialized'&&phase===1&&obj(p)) phase=2;
    return;
  }
  if(!obj(p)) return error(-32602,invalid);
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(phase!==0||typeof p.protocolVersion!=='string'||!obj(p.capabilities)||!obj(p.clientInfo)
      ||typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string') return error(-32602,invalid);
    phase=1;
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXMergeKestrel',version:'0.1.1'}});
  }
  if(phase!==2) return error(-32002,tr('Initialize first','请先初始化'));
  if(method==='tools/list') return ok({tools});
  if(method!=='tools/call') return error(-32601,tr('Unknown method','未知方法'));
  if(!tools.some(t=>t.name===p.name)||!obj(p.arguments)) return error(-32602,invalid);
  try {
    const data=await run(p.name,p.arguments);
    return ok({content:[{type:'text',text:JSON.stringify(data)}],isError:false});
  }catch(e){
    return ok({content:[{type:'text',text:explain(e)}],isError:true});
  }
}
const decode=b=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(b);
async function line(bytes){
  let req;
  try { req=JSON.parse(decode(bytes)); }
  catch {return send({id:null,error:{code:-32700,message:tr('Invalid UTF-8 JSON','无效的 UTF-8 JSON')}});}
  await dispatch(req);
}
// Cap memory even if a client never sends a newline. Drop only the offending frame.
async function stdio(){
  let parts=[],length=0,drop=false;
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const end=chunk.indexOf(10,start),slice=chunk.subarray(start,end<0?chunk.length:end);
      length+=slice.length;
      if(length>max) drop=true;
      if(!drop) parts.push(slice);
      if(end<0) break;
      if(drop) send({id:null,error:{code:-32600,message:tr('Frame exceeds 8 MiB','单行超过 8 MiB')}});
      else await line(Buffer.concat(parts));
      parts=[];length=0;drop=false;start=end+1;
      if(process.stdout.writableNeedDrain) await new Promise(resolve=>process.stdout.once('drain',resolve));
    }
  }
  if(length&&!drop) await line(Buffer.concat(parts));
}
async function main(){
  if(!args.length) return stdio();
  if(args.length===1&&args[0]==='--help') return console.log(help);
  if(args.length!==1||!['inspect','merge'].includes(args[0])) throw new Error('args');
  const parts=[];
  let size=0;
  for await(const chunk of process.stdin){
    size+=chunk.length;
    if(size>max) throw Object.assign(new Error('size'),{code:'size'});
    parts.push(chunk);
  }
  const s=decode(Buffer.concat(parts));
  if(args[0]==='inspect') console.log(JSON.stringify(await run(tools[0].name,{text:s})));
  else {
    let input;
    try {input=JSON.parse(s);} catch {throw new Error('args');}
    process.stdout.write((await run(tools[1].name,input)).text);
  }
}
main().catch(e=>{console.error(explain(e));process.exitCode=1;});
