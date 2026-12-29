'use strict';

const {once}=require('node:events');
const {flow}=require('./core.cjs');
const name='orbit_saxifrage_flow';
const label={type:'string',minLength:1,maxLength:48,description:'Exact nonblank single-line name / 非空单行节点名'};
const number={type:'number',maximum:1000000000,multipleOf:0.000001};
const tool={
  name,
  description:'Render weighted directed circular flows and recalculate visible balances. Returns edges, nodes, SVG and CSV. Use text or edges. / 绘制带权循环流量图，重算可见收支，返回边、节点、SVG 与 CSV。文本和边数组二选一。',
  inputSchema:{
    type:'object',additionalProperties:false,
    oneOf:[{required:['text']},{required:['edges']}],
    properties:{
      text:{type:'string',minLength:1,maxLength:65536,description:'CSV or TSV. Source, target, value. Optional header. / 来源、去向、量值，可含表头。'},
      edges:{type:'array',minItems:1,maxItems:200,description:'Up to 32 nodes / 至多 32 个节点',items:{
        type:'object',required:['source','target','value'],additionalProperties:false,
        properties:{source:label,target:label,value:{...number,exclusiveMinimum:0}}
      }},
      language:{type:'string',enum:['en','zh-CN'],default:'en'},
      mode:{type:'string',enum:['all','loop','feedback','repeat'],default:'all',description:'Classify on the complete table / 按完整表分类'},
      minimum:{...number,minimum:0,default:0,description:'Inclusive threshold / 含下限'},
      node:{...label,description:'Keep incident edges / 仅保留该节点相关边'},
      rotation:{type:'integer',minimum:-360,maximum:360,default:0,description:'Clockwise degrees / 顺时针角度'}
    }
  },
  annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true}
};
const version='2025-11-25';
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
let initialized=false;
function dispatch(msg) {
  if(!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string'||
     ('id' in msg && !(typeof msg.id==='string'||Number.isSafeInteger(msg.id)))) {
    return error(null,-32600,'Invalid request');
  }
  if(!('id' in msg)) return;
  const {id,method,params={}}=msg;
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,'Invalid parameters');
  if(!object(params)) return invalid();
  if(method==='ping') return ok({});
  if(method==='initialize') {
    if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||!object(params.clientInfo)) return invalid();
    initialized=true;
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXOrbitSaxifrage',version:'0.1.0'}});
  }
  if(!initialized) return error(id,-32002,'Initialize first');
  if(method==='tools/list') return ok({tools:[tool]});
  if(method!=='tools/call') return error(id,-32601,'Method not found');
  if(params.name!==name || !object(params.arguments)) return invalid();
  try {
    const data=flow(params.arguments);
    return ok({isError:false,content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data});
  } catch(e) {
    return ok({isError:true,content:[{type:'text',text:e.code?e.message:'Unable to process input'}]});
  }
}

// Discard an oversized line until LF. Never accumulate the next line into it.
async function serve() {
  const max=262144;
  let size=0, chunks=[];
  for await(const buf of process.stdin) {
    for(let from=0;from<buf.length;) {
      const end=buf.indexOf(10,from);
      const part=buf.subarray(from,end<0?buf.length:end);
      size+=part.length;
      if(size<=max) chunks.push(part);
      if(end<0) break;
      let response;
      if(size>max) response=error(null,-32600,'Line exceeds 256 KiB');
      else {
        try {
          const line=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
          response=dispatch(JSON.parse(line));
        } catch {response=error(null,-32700,'Parse error')}
      }
      size=0;chunks=[];from=end+1;
      if(response&&!process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
    }
  }
}
serve().catch(()=>{process.exitCode=1});
