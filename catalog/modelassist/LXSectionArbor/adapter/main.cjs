'use strict';
const {once}=require('node:events');
const {split,messages}=require('./core.cjs');
const argv=process.argv.slice(2);
const lang=argv.indexOf('--lang');
const zh=lang>=0 && argv[lang+1]==='zh-CN';
if(lang>=0 && argv[lang+1] && !argv[lang+1].startsWith('-')) argv.splice(lang,2);
const say=(en,cn)=>zh?cn:en;
const version='2025-11-25';
const maxFrame=6*1024*1024;
const help=say(
  'Usage: node main.cjs [--lang en|zh-CN] [--split | --help]\nDefault: MCP stdio. --split reads one JSON object from stdin and returns JSON.\nMarkdown example: {"markdown":"# A\\nOak","unit":"chars","limit":320,"overlap":0}',
  '用法：node main.cjs [--lang en|zh-CN] [--split | --help]\n默认启动 MCP 标准输入输出服务。--split 从标准输入读取一个 JSON 对象，切分后返回 JSON。\nMarkdown 示例：{"markdown":"# A\\nOak","unit":"chars","limit":320,"overlap":0}');
function tool(indexed) {
  const properties={
    markdown:{type:'string',minLength:1,description:say('Literal Markdown text. No file access.','Markdown 原文，不读取文件路径。')},
    sections:{type:'array',minItems:1,maxItems:1024,items:{
      type:'object',required:['level','title','text'],additionalProperties:false,
      properties:{level:{type:'integer',minimum:1,maximum:6},
        title:{type:'string',minLength:1,maxLength:256},text:{type:'string',minLength:1}}}},
    limit:{type:'integer',minimum:4,maximum:65536,default:320},
    overlap:{type:'integer',minimum:0,maximum:65535,default:0,description:say('Less than limit. Within a section only.','小于上限，仅限同一节。')},
    unit:{type:'string',enum:['chars','bytes'],default:'chars'}
  };
  if(indexed) properties.index={type:'integer',minimum:0,maximum:4095};
  return {name:indexed?'read_passage':'split_document',
    description:indexed?
      say('Resubmit the same source and options to read a single zero-based passage. No cache.',
        '重新提交相同的原文和参数，按从零开始的索引读取单片。无缓存。'):
      say('Split Markdown or explicit sections, up to 1 MiB. Count Unicode code points or UTF-8 bytes. Returns paths, offsets and original text.',
        '切分 Markdown 或显式章节，正文最多 1 MiB。按 Unicode 码点或 UTF-8 字节计数，返回路径、偏移和原文。'),
    annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true},
    inputSchema:{type:'object',properties,additionalProperties:false,required:indexed?['index']:[],
      oneOf:[{required:['markdown']},{required:['sections']}]}};
}
const tools=[tool(false),tool(true)];
const object=o=>o!==null && typeof o==='object' && !Array.isArray(o);
const problem=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const invalid=say('Invalid request','请求格式无效');
const badArgs=say('Invalid parameters','参数无效');
const badLine=say('Expected one UTF-8 JSON message up to 6 MiB.','每行需要一条不超过 6 MiB 的 UTF-8 JSON 消息。');
const detail=e=>Object.hasOwn(messages,e.code)?messages[e.code][zh?1:0]:badArgs;
const failure=text=>({isError:true,content:[{type:'text',text}]});
let state='new';
function respond(m) {
  if(!object(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string')
    return problem(null,-32600,invalid);
  const {id,method,params={}}=m;
  if(id===undefined){
    if(method==='notifications/initialized' && state==='starting' && object(params)) state='ready';
    return;
  }
  if(typeof id!=='string' && !Number.isSafeInteger(id)) return problem(null,-32600,invalid);
  const ok=result=>({jsonrpc:'2.0',id,result});
  if(!object(params)) return problem(id,-32602,badArgs);
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(state!=='new' || typeof params.protocolVersion!=='string' || !object(params.capabilities) ||
       !object(params.clientInfo) || typeof params.clientInfo.name!=='string' || typeof params.clientInfo.version!=='string')
      return problem(id,-32602,badArgs);
    state='starting';
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXSectionArbor',version:'0.1.0'}});
  }
  if(state!=='ready') return problem(id,-32002,say('Initialize the session first.','请先完成会话初始化。'));
  if(method==='tools/list') return ok({tools});
  if(method!=='tools/call') return problem(id,-32601,say('Unknown method','未知方法'));
  const {name,arguments:args}=params;
  if(!tools.some(t=>t.name===name)||!object(args)) return problem(id,-32602,badArgs);
  try{
    let result;
    if(name==='read_passage'){
      const {index,...source}=args;
      if(!Number.isInteger(index)||index<0) return problem(id,-32602,badArgs);
      const {passages,...meta}=split(source);
      if(index>=passages.length) return ok(failure(say('Index outside document.','索引超出文档范围。')));
      result={...meta,passage:passages[index]};
    } else result=split(args);
    const text=JSON.stringify(result);
    if(Buffer.byteLength(text)>8*1024*1024) return ok(failure(say('Large response. Use read_passage.','响应过长，请用 read_passage 逐片读取。')));
    return ok({content:[{type:'text',text}],structuredContent:result});
  }catch(e){ return ok(failure(detail(e))); }
}

// Keep a bounded buffer even if the peer never terminates a frame.
async function pump(single){
  const buffer=Buffer.alloc(maxFrame);
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let used=0;
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const lf=single?-1:chunk.indexOf(10,start);
      const end=lf===-1?chunk.length:lf;
      if(used+end-start<=maxFrame) chunk.copy(buffer,used,start,end);
      used+=end-start;
      if(lf===-1) break;
      await flush();
      start=end+1;
    }
  }
  if(used||single) await flush();
  async function flush(){
    let reply;
    try{
      if(used>maxFrame) throw new RangeError();
      const m=JSON.parse(decoder.decode(buffer.subarray(0,used)));
      reply=single?split(m):respond(m);
    }catch(e){
      if(single) {
        console.error(Object.hasOwn(messages,e.code)?detail(e):badLine);
        process.exitCode=2;
        return;
      }
      reply=problem(null,-32700,badLine);
    }
    used=0;
    if(reply && !process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain');
  }
}
if(argv.length>1 || (argv.length && !['--split','--help','-h'].includes(argv[0]))){
  console.error(help);
  process.exitCode=2;
} else if(argv[0]==='--help' || argv[0]==='-h') console.log(help);
else pump(argv[0]==='--split').catch(()=>{process.exitCode=1});
