'use strict';
const {measure,LIMIT,MAX_COUNT,MAX_TIME}=require('./core.cjs');
const {once}=require('node:events');
const name='lxtf_measure';
const counter={type:'integer',minimum:0,maximum:MAX_COUNT};
const tool={
  name,title:'Measure one stream / 逐次生成速度测量',
  description:'Measure first output, interval rates and stalls from one request, delta(s), end. Use cumulative output tokens or text fragments. 单次流的首输出、分段速度和停顿。提供累计 token 或文本片段。',
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{
    type:'object',additionalProperties:false,required:['events'],
    properties:{
      language:{type:'string',enum:['en','zh-CN'],default:'en',description:'Summary and validation language / 摘要与校验语言'},
      stallMs:{type:'integer',minimum:1,maximum:3600000,default:500,description:'Arrival gap threshold, inclusive / 停顿间隔下限，含等号'},
      events:{type:'array',minItems:3,maxItems:LIMIT,description:'One ordered stream in milliseconds / 一条有序毫秒事件流',
        items:{type:'object',additionalProperties:false,required:['type','ms'],
          properties:{
            type:{type:'string',enum:['request','delta','end']},
            ms:{type:'integer',minimum:0,maximum:MAX_TIME,description:'Time on one clock / 同一时钟的时间'},
            tokens:{...counter,description:'Cumulative output only / 累计输出 token 数'},
            text:{type:'string',description:'New fragment. Counts code points if tokens are absent / 新文本片段，缺少 token 时按码点计数'},
            characters:{...counter,description:'Replay cumulative code points / 重放累计码点数'}
          },
          allOf:[
            {if:{properties:{type:{const:'delta'}}},then:{anyOf:[{required:['tokens']},{required:['text']},{required:['characters']}]}},
            {if:{required:['characters']},then:{not:{anyOf:[{required:['text']},{required:['tokens']}]}}},
            {if:{properties:{type:{const:'request'}}},then:{properties:{tokens:{const:0},characters:{const:0},text:{const:''}}}}
          ]
        }}
    }
  }
};
let phase=0;
const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const failure=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
function invoke(args){
  const cn=args?.language==='zh-CN';
  const bad=text=>({isError:true,content:[{type:'text',text}]});
  if(!object(args)||Object.keys(args).some(k=>!['language','events','stallMs'].includes(k))||
    ('language' in args&&!['en','zh-CN'].includes(args.language)))
    return bad(cn?'请检查 events、stallMs 和 language。':'Check events, stallMs and language (en or zh-CN).');
  try{
    const report=measure(args.events,args.stallMs,args.language);
    const word=report.unit==='token'?(cn?'token':'tokens'):(cn?'字符':'characters');
    const summary=cn?'首个输出 '+report.firstMs+' ms，累计 '+report.total+' '+word+'，停顿 '+report.stallCount+' 次。':
      'First output '+report.firstMs+' ms, '+report.total+' '+word+', '+report.stallCount+' stalls.';
    const structuredContent={...report,summary};
    return {content:[{type:'text',text:JSON.stringify(structuredContent)}],structuredContent,isError:false};
  }catch(e){return bad(e.message);}
}
function dispatch(m){
  if(!object(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string'||
    ('id' in m&&typeof m.id!=='string'&&!Number.isSafeInteger(m.id)))
    return failure(null,-32600,'Invalid request');
  const {id,method,params={}}=m;
  if(id===undefined){
    if(method==='notifications/initialized'&&phase===1)phase=2;
    return;
  }
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>failure(id,-32602,'Invalid params');
  if(!object(params))return invalid();
  if(method==='ping')return ok({});
  if(method==='initialize'){
    if(phase!==0||typeof params.protocolVersion!=='string'||!object(params.capabilities)||
      !object(params.clientInfo)||typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string')return invalid();
    phase=1;
    return ok({protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXTokenFritillary',version:'0.1.0'}});
  }
  if(phase!==2)return failure(id,-32002,'Initialize the server first');
  if(method==='tools/list')return params.cursor===undefined?ok({tools:[tool]}):invalid();
  if(method==='tools/call')return params.name===name?ok(invoke(params.arguments)):invalid();
  return failure(id,-32601,'Method not found');
}

// Bound even an unterminated line; recover at the next newline. Respect backpressure.
async function serve(){
  const line=Buffer.alloc(2*1024*1024);
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let length=0,overflow=false;
  async function complete(){
    let result;
    if(overflow)result=failure(null,-32600,'Message exceeds 2 MiB');
    else {
      try{result=dispatch(JSON.parse(decoder.decode(line.subarray(0,length))));}
      catch{result=failure(null,-32700,'Parse error');}
    }
    if(result&&!process.stdout.write(JSON.stringify(result)+'\n'))await once(process.stdout,'drain');
    length=0;overflow=false;
  }
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const end=chunk.indexOf(10,start), stop=end<0?chunk.length:end;
      if(!overflow && length+stop-start<=line.length){
        length+=chunk.copy(line,length,start,stop);
      }else overflow=true;
      if(end<0)break;
      await complete();
      start=stop+1;
    }
  }
  if(length||overflow)await complete();
}
process.stdout.on('error',()=>process.exit(1));
serve().catch(()=>{process.exitCode=1;});
