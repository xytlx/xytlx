'use strict';
const {inspect,render,limits:L}=require('./core.cjs');
const version='2025-11-25';
const obj=x=>typeof x==='object'&&x!==null&&!Array.isArray(x);
const key={type:'string',pattern:'^[\\p{L}_][\\p{L}\\p{N}_]{0,63}$',not:{enum:['__proto__','prototype','constructor']}};
const dictionary=additionalProperties=>({type:'object',maxProperties:L.names,propertyNames:key,additionalProperties});
const rule={type:'object',additionalProperties:false,properties:{
 type:{type:'string',enum:['text','choice','number','date'],default:'text'},
 required:{type:'boolean',default:true},
 default:{type:'string',maxLength:L.cell,description:'Literal fallback for absent or blank values.'},
 options:{type:'array',items:{type:'string',minLength:1,maxLength:256},minItems:1,maxItems:64,uniqueItems:true}
},if:{properties:{type:{const:'choice'}},required:['type']},then:{required:['options']},else:{not:{required:['options']}}};
const common={
 template:{type:'string',minLength:1,maxLength:L.template,description:'Plain system instruction with {{field}} placeholders.'},
 fields:dictionary(rule),
 language:{type:'string',enum:['en','zh-CN'],default:'en',description:'Diagnostic language only.'}
};
const sources={
 rows:{type:'array',minItems:1,maxItems:L.rows,items:dictionary({oneOf:[{type:'string',maxLength:L.cell},{type:'number'}]}),description:'One object per prompt. Supply explicit dates.'},
 table:{type:'string',minLength:1,maxLength:L.input,description:'CSV or TSV with field names on the first line.'}
};
const tools=['inspect','render'].map((op,i)=>({
 name:'lxpromptacanthus_'+op,
 description:i?'Render one or more literal system prompts. Supply either rows or table. Returns ordered results and diagnostics. No evaluation or model calls.':'Find placeholders, positions and invalid rules in a plain system prompt. No execution.',
 inputSchema:{type:'object',required:['template'],additionalProperties:false,properties:i?{...common,...sources}:common,
  ...(i?{oneOf:[{required:['rows']},{required:['table']}]}:{})},
 annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}));
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let initialized=false;
function handle(m){
 const id=m?.id;
 if(!obj(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string'||(id!==undefined&&typeof id!=='string'&&!Number.isInteger(id)))
  return error(null,-32600,'Invalid request');
 if(id===undefined)return;
 const reply=result=>({jsonrpc:'2.0',id,result});
 const invalid=msg=>error(id,-32602,msg);
 const p=m.params===undefined?{}:m.params;
 if(!obj(p))return invalid('Expected a parameter object.');
 if(m.method==='ping')return reply({});
 if(m.method==='initialize'){
  if(typeof p.protocolVersion!=='string'||!obj(p.capabilities)||!obj(p.clientInfo))return invalid('Provide protocolVersion, capabilities and clientInfo.');
  initialized=true;
  return reply({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXPromptAcanthus',version:'0.1.0'}});
 }
 if(!initialized)return error(id,-32002,'Initialize first.');
 if(m.method==='tools/list')return reply({tools});
 if(m.method!=='tools/call')return error(id,-32601,'Method not found');
 const tool=tools.find(t=>t.name===p.name),args=p.arguments;
 if(!tool)return invalid('Unknown tool.');
 if(!obj(args)||typeof args.template!=='string'||Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k))||
   (args.language!==undefined&&!['en','zh-CN'].includes(args.language)))
  return invalid(args?.language==='zh-CN'?'请检查参数名称、模板及语言。':'Check argument names, template and language.');
 const data=tool===tools[0]?inspect(args):render(args);
 const isError=data.errors.length>0||Boolean(data.results&&data.valid!==data.results.length);
 return reply({isError,content:[{type:'text',text:JSON.stringify(data)}]});
}
// Limit each physical line before decoding. Discard overflow up to its delimiter.
const max=2*1024*1024,buffer=Buffer.alloc(max),decoder=new TextDecoder('utf-8',{fatal:true});
let size=0;
async function accept(){
 let result;
 try{
  if(size>max)throw new Error();
  const msg=JSON.parse(decoder.decode(buffer.subarray(0,size)));
  try{result=handle(msg)}catch{result=error(null,-32603,'Internal error')}
 }catch{result=error(null,-32700,'Expected a UTF-8 JSON line of at most 2 MiB.')}
 size=0;
 if(result&&!process.stdout.write(JSON.stringify(result)+'\n'))await new Promise(resolve=>process.stdout.once('drain',resolve));
}
async function serve(){
 for await(const chunk of process.stdin){
  let begin=0;
  while(begin<chunk.length){
   const next=chunk.indexOf(10,begin),end=next<0?chunk.length:next;
   if(size+end-begin<=max)chunk.copy(buffer,size,begin,end);
   size+=end-begin;
   if(next>=0)await accept();
   begin=end+1;
  }
 }
 if(size)await accept();
}
serve().catch(()=>{process.exitCode=1});
