'use strict';
const {paginate,html}=require('./core.cjs');
const {once}=require('node:events');
const maxBytes=1024*1024;
const tool={
  name:'lxprintsedgelet_paginate',
  description:'Paginate supplied source text. Returns script-free printable HTML, neutral page rows and a page index. No path access or code execution. 200,000 UTF-16 units total, 200 pages. 将源码文本转换为打印网页、页结构和索引，不读取路径或执行代码。',
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,required:['files'],properties:{
    files:{type:'array',minItems:1,maxItems:20,description:'Files in print order / 按打印顺序排列',items:{
      type:'object',additionalProperties:false,required:['name','text'],properties:{
        name:{type:'string',minLength:1,maxLength:255,description:'Single-line label only / 文件名标签'},
        text:{type:'string',minLength:1,maxLength:200000,description:'Source text, never a path / 源码文本'},
        start:{type:'integer',minimum:1,maximum:10000000,default:1,description:'First original line number / 首行行号'},
        ranges:{type:'string',maxLength:256,default:'',description:'Ascending inclusive original numbers, e.g. 3-7,10. Empty means all. 原行号升序，含首尾，留空全选。'}
      }
    }},
    paper:{type:'string',enum:['A4','Letter'],default:'A4'},
    size:{type:'integer',minimum:9,maximum:14,default:12,description:'Font size in points / 字号（磅）'},
    numbers:{type:'boolean',default:true,description:'Print original line numbers / 显示原行号'},
    separate:{type:'boolean',default:true,description:'Start each file on a new page / 文件另起一页'},
    wrap:{type:'boolean',default:true,description:'Wrap long lines or reject overflow / 长行折行，关闭后超宽报错'},
    header:{type:'string',maxLength:80,default:'',description:'One-line heading / 单行页眉'},
    lang:{type:'string',enum:['en','zh-CN'],default:'en',description:'Generated labels and errors / 输出语言'}
  }}
};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let initialized=false;
function dispatch(message){
  if(!object(message)||message.jsonrpc!=='2.0'||typeof message.method!=='string'||
     ('id' in message&&typeof message.id!=='string'&&!Number.isSafeInteger(message.id)))
    return error(null,-32600,'Invalid request');
  const {id,method,params={}}=message;
  if(id===undefined)return;
  const ok=result=>({jsonrpc:'2.0',id,result});
  if(!object(params))return error(id,-32602,'Expected named parameters');
  if(method==='ping')return ok({});
  if(method==='initialize'){
    if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||!object(params.clientInfo))
      return error(id,-32602,'Provide protocolVersion, capabilities and clientInfo');
    initialized=true;
    return ok({protocolVersion:'2025-11-25',serverInfo:{name:'LXPrintSedgelet',version:'0.1.0'},capabilities:{tools:{listChanged:false}}});
  }
  if(!initialized)return error(id,-32002,'Initialize first');
  if(method==='tools/list')return ok({tools:[tool]});
  if(method!=='tools/call')return error(id,-32601,'Method not found');
  if(params.name!==tool.name)return error(id,-32602,'Unknown tool');
  if(params.arguments!==undefined&&!object(params.arguments))return error(id,-32602,'Expected arguments object');
  try{
    const job=paginate(params.arguments||{});
    const result={...job,html:html(job)};
    return ok({isError:false,content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result});
  }catch(e){
    return ok({isError:true,content:[{type:'text',text:e instanceof RangeError?'Input limit exceeded':e.message}]});
  }
}

// Discard an over-limit frame until LF. Never let a client buffer unbounded input.
const decoder=new TextDecoder('utf-8',{fatal:true});
async function serve(){
  let parts=[],length=0;
  async function respond(){
    let reply;
    if(length>maxBytes)reply=error(null,-32600,'Message exceeds 1 MiB');
    else{
      try{reply=dispatch(JSON.parse(decoder.decode(Buffer.concat(parts,length))));}
      catch{reply=error(null,-32700,'Invalid UTF-8 JSON');}
    }
    parts=[];length=0;
    if(reply&&!process.stdout.write(JSON.stringify(reply)+'\n'))await once(process.stdout,'drain');
  }
  for await(const chunk of process.stdin){
    for(let pos=0;pos<chunk.length;){
      const nl=chunk.indexOf(10,pos);
      const end=nl<0?chunk.length:nl;
      length+=end-pos;
      if(length<=maxBytes)parts.push(chunk.subarray(pos,end));
      if(nl>=0)await respond();
      pos=end+1;
    }
  }
  if(length)await respond();
}
serve().catch(()=>{process.exitCode=1;});
