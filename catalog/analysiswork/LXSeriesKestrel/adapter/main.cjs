'use strict';
const {once}=require('node:events');
const {render,msg,decode}=require('./core.cjs');
const args=process.argv.slice(2);
const language=args.indexOf('--lang');
const lang=language>=0 && args[language+1]==='zh-CN'?'zh-CN':'en';
if(language>=0) args.splice(language,2);
const local=(en,zh)=>lang==='zh-CN'?zh:en;
const LIMIT=512*1024;
const protocolVersion='2025-11-25';
const tool={
  name:'render_chart',
  description:local(
    'Render inline rows as a static SVG column and line chart. Supply distinct fields and one unit per axis. Blank or null numbers leave gaps.',
    '将传入的行渲染为静态 SVG 柱线图。字段不可重复，每轴一个单位。空白或 null 表示缺测。'),
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{
    type:'object',additionalProperties:false,required:['data','x','series'],
    properties:{
      title:{type:'string',maxLength:72},legend:{type:'boolean'},x:{type:'string',minLength:1,maxLength:48},
      data:{type:'array',minItems:1,maxItems:120,items:{
        type:'object',minProperties:2,maxProperties:16,
        additionalProperties:{anyOf:[{type:'string',maxLength:160},{type:'number'},{type:'null'}]}
      }},
      series:{type:'array',minItems:1,maxItems:4,items:{
        type:'object',additionalProperties:false,required:['field','type','axis','unit'],
        properties:{
          field:{type:'string',minLength:1,maxLength:48},unit:{type:'string',minLength:1,maxLength:16},
          type:{type:'string',enum:['bar','line']},axis:{type:'string',enum:['left','right']},hidden:{type:'boolean'}
        }
      }}
    }
  }
};
const plain=v=>v && typeof v==='object' && !Array.isArray(v);
let state='new';
function error(id,code,message){
  return {jsonrpc:'2.0',id,error:{code,message}};
}
function respond(req){
  const invalid=local('Invalid request.','请求格式无效。');
  if(!plain(req)||req.jsonrpc!=='2.0') return error(null,-32600,invalid);
  const {id,method,params={}}=req;
  if(!Object.hasOwn(req,'id') && typeof method==='string'){
    if(method==='notifications/initialized' && state==='negotiated' && plain(params)) state='ready';
    return;
  }
  if(!Number.isSafeInteger(id)&&typeof id!=='string') return error(null,-32600,invalid);
  if(typeof method!=='string') return error(id,-32600,invalid);
  const ok=result=>({jsonrpc:'2.0',id,result});
  const bad=()=>error(id,-32602,local('Check tool name and parameters.','请检查工具名和参数。'));
  if(!plain(params)) return bad();
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(state!=='new'||typeof params.protocolVersion!=='string'||!params.protocolVersion||
       !plain(params.capabilities)||!plain(params.clientInfo)||typeof params.clientInfo.name!=='string'||
       typeof params.clientInfo.version!=='string') return bad();
    state='negotiated';
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXSeriesKestrel',version:'0.1.1'}});
  }
  if(state!=='ready') return error(id,-32002,local('Initialize the session first.','请先初始化会话。'));
  if(method==='tools/list') return ok({tools:[tool]});
  if(method!=='tools/call') return error(id,-32601,local('Unknown method.','未知方法。'));
  if(params.name!==tool.name||!plain(params.arguments)) return bad();
  try{
    return ok({content:[{type:'text',text:render(params.arguments,lang).svg}]});
  }catch(e){
    return ok({isError:true,content:[{type:'text',text:e.message}]});
  }
}

async function write(s){
  if(!process.stdout.write(s+'\n')) await once(process.stdout,'drain');
}
async function serve(single){
  // Bound the frame before decoding or parsing. Discard excess until the next LF.
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,parts=[];
  async function finish(){
    const over=size>LIMIT;
    const raw=over?null:Buffer.concat(parts,size);
    size=0; parts=[];
    if(over){
      if(single) throw new Error(msg('size',lang));
      return write(JSON.stringify(error(null,-32600,msg('size',lang))));
    }
    let request;
    try{request=decode(decoder.decode(raw));}
    catch{
      const message=local('Check JSON, duplicate keys and numeric range.','请检查 JSON 格式、重复键名和数字范围。');
      if(single) throw new Error(message);
      return write(JSON.stringify(error(null,-32700,message)));
    }
    if(single) return write(render(request,lang).svg);
    const response=respond(request);
    if(response) await write(JSON.stringify(response));
  }
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const lf=single?-1:chunk.indexOf(10,start);
      const end=lf<0?chunk.length:lf;
      size+=end-start;
      if(size<=LIMIT) parts.push(chunk.subarray(start,end));
      else if(single) throw new Error(msg('size',lang));
      if(lf>=0) await finish();
      start=end+1;
    }
  }
  if(single||size) await finish();
}
if(args.length===1&&args[0]==='--help'){
  console.log(local(
    'Usage: node main.cjs [--lang en|zh-CN] [--render]\nDefault: MCP stdio (render_chart). --render reads one recipe JSON from stdin and prints SVG. Limit 512 KiB.',
    '用法：node main.cjs [--lang en|zh-CN] [--render]\n默认启动 MCP 标准输入输出服务（render_chart）。--render 从标准输入读一份配方 JSON 并输出 SVG。上限 512 KiB。'));
}else if(args.length===0||(args.length===1&&args[0]==='--render')){
  serve(args.length===1).catch(e=>{console.error(e.message); process.exitCode=1;});
}else{
  console.error(local('Unknown option. Run with --help.','未知选项，请使用 --help 查看用法。'));
  process.exitCode=1;
}
