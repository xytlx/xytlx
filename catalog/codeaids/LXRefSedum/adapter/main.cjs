'use strict';
const {once}=require('node:events');
const {expand,diagnostic,MAX}=require('./core.cjs');
const args=process.argv.slice(2);
const option=args.indexOf('--lang');
const lang=option>=0 && args.splice(option,2)[1]==='zh-CN'?'zh-CN':'en';
const local=(en,zh)=>lang==='zh-CN'?zh:en;
const protocol='2025-11-25';
const tool={
  name:'expand_yaml',
  description:local('Expand block YAML anchors, aliases and shallow merges. Return YAML and a row trace with source lines and masked values. No file access.',
    '展开块式 YAML 锚点、别名与浅合并，返回展开稿、逐行来源和被遮盖的值。只处理输入文本。'),
  inputSchema:{type:'object',required:['yaml'],additionalProperties:false,properties:{
    yaml:{type:'string',minLength:1,maxLength:MAX,description:local('One block YAML document, at most 64 KiB UTF-8.','单个块式 YAML 文档，UTF-8 最多 64 KiB。')}
  }},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
const rpcError=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let state='new';
function receive(bytes){
  let msg;
  try{msg=JSON.parse(decode(bytes));}
  catch{return rpcError(null,-32700,local('Invalid UTF-8 JSON or oversized frame.','JSON 编码错误或消息超长。'));}
  if(!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string' ||
    ('id' in msg && !(typeof msg.id==='string' || Number.isSafeInteger(msg.id))))
    return rpcError(null,-32600,local('Invalid request.','无效请求。'));
  const {id,method,params={}}=msg;
  if(id===undefined){
    if(method==='notifications/initialized' && state==='starting' && object(params)) state='ready';
    return;
  }
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>rpcError(id,-32602,local('Check the tool name and parameters. Supply only a nonempty YAML string as yaml.','请核对工具名与参数。工具只接收非空字符串参数 yaml。'));
  if(!object(params)) return invalid();
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(state!=='new'||typeof params.protocolVersion!=='string'||!object(params.capabilities)||
       !object(params.clientInfo)||typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string')
      return rpcError(id,-32602,local('Check initialization parameters and session state.','请检查初始化参数及会话状态。'));
    state='starting';
    return ok({protocolVersion:protocol,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXRefSedum',version:'0.1.1'}});
  }
  if(state!=='ready') return rpcError(id,-32002,local('Finish initialization first.','请先完成初始化。'));
  if(method==='tools/list') return params.cursor?invalid():ok({tools:[tool]});
  if(method!=='tools/call') return rpcError(id,-32601,local('Method not found.','方法不存在。'));
  const a=params.arguments;
  if(params.name!==tool.name || !object(a) || Object.keys(a).length!==1 ||
     typeof a.yaml!=='string' || !a.yaml.length || a.yaml.length>MAX) return invalid();
  try{
    const data=expand(a.yaml);
    return ok({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data,isError:false});
  }catch(e){
    return ok({isError:true,content:[{type:'text',text:JSON.stringify(diagnostic(e,lang))}]});
  }
}
async function server(){
  // One bounded frame at a time. Discard the remainder of an oversized line.
  const buf=Buffer.alloc(512*1024);
  let length=0,overflow=false;
  for await (const chunk of process.stdin){
    let offset=0;
    while(offset<chunk.length){
      const end=chunk.indexOf(10,offset);
      const stop=end<0?chunk.length:end;
      if(length+stop-offset>buf.length) overflow=true;
      if(!overflow) length+=chunk.copy(buf,length,offset,stop);
      if(end<0) break;
      const reply=receive(buf.subarray(0,overflow?0:length));
      length=0;overflow=false;offset=end+1;
      if(reply && !process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain');
    }
  }
}
async function cli(mode){
  const data=[];
  let length=0;
  try{
    for await (const b of process.stdin){
      length+=b.length;
      if(length>MAX) throw {code:'size',line:1};
      data.push(b);
    }
    const result=expand(decode(Buffer.concat(data)));
    process.stdout.write(mode==='--expand'?result.yaml:JSON.stringify(result)+'\n');
  }catch(e){
    const issue=diagnostic(e,lang);
    process.stderr.write(local('Line '+issue.line,'第 '+issue.line+' 行')+' · '+issue.message+'\n');
    process.exitCode=1;
  }
}
function main(){
  if(!args.length) return server();
  if(args.length===1 && ['--expand','--json'].includes(args[0])) return cli(args[0]);
  if(args.length===1 && args[0]==='--help'){
    console.log('LXRefSedum 0.1.1\nnode main.cjs [--lang en|zh-CN] [--expand | --json | --help]\n'+
      local('Default: MCP stdio. --expand reads UTF-8 block YAML on stdin and prints expanded YAML. --json includes the source table. Limit 64 KiB.',
        '默认运行 MCP 标准输入输出服务。--expand 从标准输入读取 UTF-8 块式 YAML 并打印展开稿。--json 另含来源表。上限 64 KiB。'));
  }else{
    console.error(local('Unknown option. Use --help.','选项无效。请查看 --help。'));process.exitCode=2;
  }
}
process.stdout.on('error',()=>process.exit(1));
Promise.resolve(main()).catch(()=>{process.exitCode=1;});
