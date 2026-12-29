#!/usr/bin/env node
'use strict';
const core=require('./core.cjs');
const argv=process.argv.slice(2);
const flag=argv.indexOf('--lang');
const language=flag===-1?'en':argv.splice(flag,2)[1];
const zh=language==='zh-CN';
const say=(en,cn)=>zh?cn:en;
const usage='LXAssemblyRook 0.1.1\nnode main.cjs [--lang en|zh-CN] [--review | --help]\n'+say(
  'Default: local MCP stdio. --review reads one JSON object (diff, threads) from stdin and writes Markdown. No file paths as input.',
  '默认启动本机 MCP 标准输入输出服务。--review 从标准输入读取一个含 diff 和 threads 的 JSON 对象，输出审阅清单。请勿传入文件路径。');
if(argv.length>1||(argv.length&&!['--help','--review'].includes(argv[0]))){
  console.error(usage);process.exitCode=2;
}else if(argv[0]==='--help') console.log(usage);
else start(argv[0]==='--review').catch(()=>{process.exitCode=1});

const version='2025-11-25';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const message={type:'string',minLength:1,maxLength:2000};
const number={type:'integer',minimum:1,maximum:999999999};
const schema={type:'object',required:['path','side','start','text'],additionalProperties:false,
  properties:{path:{type:'string',maxLength:512},side:{enum:['old','new'],type:'string'},start:number,end:number,
    text:message,replies:{type:'array',items:message,maxItems:30},resolved:{type:'boolean'},anchor:{type:'object'},status:{type:'string'}}};
const tools=[
  ['list_diff',say('Read both sets of line numbers and text hunks from an explicit unified diff.',
    '从明确传入的统一差异中列出两侧行号和文本块。')],
  ['review_handoff',say('Build a review checklist from diff and threads. Use side-relative paths and inclusive line numbers in one hunk. Retain anchor for rechecks.',
    '按差异和讨论生成审阅清单。使用对应侧相对路径、同块首尾行号，复核时保留 anchor。')]
].map(([name,description],i)=>({name,description,annotations:{readOnlyHint:true,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,required:i?['diff','threads']:['diff'],
    properties:{diff:{type:'string',maxLength:400000},...(i?{threads:{type:'array',items:schema,maxItems:80}}:{})}}}));
let phase=0;
const invalid=()=>fault(-32602,say('Invalid parameters. Check the tool schema.','参数无效。请检查工具输入格式。'));
function fault(code,message){return {error:{code,message}}}
function execute(name,args){
  const tool=tools.find(t=>t.name===name);
  if(!tool||!object(args)||typeof args.diff!=='string'||Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)))return invalid();
  if(name==='review_handoff'&&(!Array.isArray(args.threads)||args.threads.some(t=>!object(t)||
    Object.keys(t).some(k=>!Object.hasOwn(schema.properties,k))||('status' in t&&typeof t.status!=='string')))) return invalid();
  try{
    let structuredContent,text;
    if(name==='list_diff'){
      structuredContent={files:core.parse(args.diff)};
      text=JSON.stringify(structuredContent);
    }else{
      const report=core.review(args.diff,args.threads);
      structuredContent=core.handoff(report);
      text=core.markdown(report,zh);
    }
    return {result:{content:[{type:'text',text}],structuredContent}};
  }catch(e){return {result:{content:[{type:'text',text:core.reason(e,zh)}],isError:true}}}
}
function dispatch(req){
  const id=req?.id;
  if(!object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||
    (id!==undefined&&typeof id!=='string'&&!Number.isSafeInteger(id)))return {id:null,...fault(-32600,say('Invalid request','无效请求'))};
  const p=req.params??{};
  if(id===undefined){
    if(phase===1&&req.method==='notifications/initialized'&&object(p)) phase=2;
    return;
  }
  if(!object(p)) return invalid();
  if(req.method==='initialize'){
    if(phase||typeof p.protocolVersion!=='string'||!object(p.clientInfo)||!object(p.capabilities))return invalid();
    phase=1;
    return {result:{protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXAssemblyRook',version:'0.1.1'}}};
  }
  if(req.method==='ping')return {result:{}};
  if(phase!==2)return fault(-32002,say('Initialize the session first','请先初始化会话'));
  if(req.method==='tools/list')return {result:{tools}};
  if(req.method==='tools/call')return execute(p.name,p.arguments);
  return fault(-32601,say('Method not found','未知方法'));
}
async function start(cli){
  const cap=4194304;
  let chunks=[],size=0;
  function consume(b){
    size+=b.length;
    if(size<=cap)chunks.push(b);
  }
  async function flush(){
    let data,reply;
    try{
      if(size>cap)throw new Error('limit');
      data=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks)));
      if(cli){
        const r=Object.hasOwn(data,'format')?core.restore(data):core.review(data.diff,data.threads);
        process.stdout.write(core.markdown(r,zh));return;
      }
      reply=dispatch(data);
    }catch(e){
      if(cli){console.error(core.reason(e,zh));process.exitCode=1;return}
      reply=fault(-32700,size>cap?core.reason(e,zh):say('Invalid JSON','无效 JSON'));
    }finally{chunks=[];size=0}
    if(reply&&!process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:data?.id??null,...reply})+'\n'))
      await new Promise(resolve=>process.stdout.once('drain',resolve));
  }
  for await(const chunk of process.stdin){
    if(cli){consume(chunk);continue}
    let i=0,j;
    while((j=chunk.indexOf(10,i))!==-1){
      consume(chunk.subarray(i,j)); await flush(); i=j+1;
    }
    if(i<chunk.length) consume(chunk.subarray(i));
  }
  if(size||cli)await flush();
}
