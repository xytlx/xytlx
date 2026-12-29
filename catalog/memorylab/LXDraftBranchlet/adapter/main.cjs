'use strict';
const {parse,branch,pathTo}=require('./core.cjs');
const {once}=require('node:events');
const args=process.argv.slice(2);
const option=name=>args.includes(name)?args[args.indexOf(name)+1]:undefined;
const zh=option('--lang')==='zh-CN';
const tr=(en,cn)=>zh?cn:en;
const call=option('--call');
const version='2025-11-25';
const limit=4*1024*1024;
const record=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const help=tr(
  'Usage: node main.cjs [--lang en|zh-CN] [--call create_branch|extract_path]\nDefault: MCP stdio (2025-11-25). --call reads one JSON argument object per line.\nSupply graph, nodeId and, for a new draft, mode (rewrite or continue) and content. No file paths or generated replies.',
  '用法 node main.cjs [--lang en|zh-CN] [--call create_branch|extract_path]\n默认运行 MCP stdio (2025-11-25)。--call 从标准输入逐行读取 JSON 参数对象。\n传入 graph 和 nodeId。新建草稿还需 mode（rewrite 改写或 continue 接续）和 content。只收数据，不读路径，不生成回复。'
);
if(args.includes('--help') || args.includes('-h')){
  console.log(help);process.exit(0);
}
for(let i=0;i<args.length;i+=2){
  if(!['--lang','--call'].includes(args[i]) || !args[i+1] ||
     (args[i]==='--call' && !['create_branch','extract_path'].includes(args[i+1]))){
    console.error(help);process.exit(2);
  }
}
const common={
  graph:{type:'object',description:tr(
    'One inline conversation with nodes [{id,parent,role,content}], a messages array or mapping. The first parent is null. No paths.',
    '直接提供含 nodes 数组（id、parent、role、content）、messages 数组或 mapping 的单段对话对象。首条 parent 为 null。禁止路径。')},
  nodeId:{type:'string',minLength:1,maxLength:128,pattern:'^[a-zA-Z0-9_~:-][a-zA-Z0-9_~:.-]*$',
    description:tr('Existing message ID in graph.','图中已有的消息 ID。')}
};
function tool(name,description,properties,required){
  return {name,description,inputSchema:{type:'object',properties,required,additionalProperties:false},
    annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}};
}
const tools=[
  tool('create_branch',tr(
    'Return a new tree with a draft at right. Rewrite as a sibling or continue as a child. Never sends or generates text.',
    '创建分支并返回新树，right 指向草稿。可同级改写或向后接续，不发送或生成内容。'),{
      ...common,mode:{type:'string',enum:['rewrite','continue']},content:{type:'string',minLength:1,maxLength:32000},
      role:{type:'string',enum:['user','assistant'],description:tr('Only for continue. Defaults to user.','只用于接续，默认 user。')}
    },['graph','nodeId','mode','content']),
  tool('extract_path',tr('Return only ancestors and the selected message, in order.','按顺序返回祖先及所选消息，不含旁支。'),common,['graph','nodeId'])
];
const errors={
  '-32700':tr('Invalid JSON or UTF-8. Send one object per line.','JSON 或 UTF-8 无效，请每行发送一个对象。'),
  '-32600':tr('Invalid request. Check JSON-RPC 2.0, id and method.','请求无效，请检查 JSON-RPC 2.0、id 和 method。'),
  '-32601':tr('Unknown method.','未知方法。'),
  '-32602':tr('Invalid parameters. Check tools/list and use inline data only.','参数无效，请按 tools/list 提供内联数据。'),
  '-32002':tr('Complete initialization first.','请先完成初始化。'),
  '-32001':tr('Already initialized.','已经初始化。'),
  '-32000':tr('Input exceeds the size or nesting limit.','输入大小或嵌套层数超限。')
};
function failure(id,code){return {jsonrpc:'2.0',id,error:{code,message:errors[code]}}}
const problems={
  endpoint:tr('Choose an existing message ID.','请指定图中已有的消息 ID。'),
  cycle:tr('Remove the cycle in the parent links.','请修正父级引用环。'),
  orphan:tr('Include all parent messages.','请补齐父节点。'),
  duplicate:tr('Assign unique IDs and JSON keys.','请使用唯一 ID 和 JSON 键。'),
  links:tr('Fix inconsistent child links.','请修正不一致的子节点清单。'),
  empty:tr('Supply non-empty message text.','请提供非空消息文本。'),
  limit:errors[-32000]
};
function execute(name,p){
  const spec=tools.find(t=>t.name===name)?.inputSchema;
  if(!spec || !record(p) || Object.keys(p).some(k=>!Object.hasOwn(spec.properties,k)) ||
     spec.required.some(k=>!Object.hasOwn(p,k)) || !record(p.graph) || typeof p.nodeId!=='string' ||
     !/^[a-zA-Z0-9_~:-][a-zA-Z0-9_~:.-]{0,127}$/.test(p.nodeId)) return null;
  const create=name==='create_branch';
  if(create && (!['rewrite','continue'].includes(p.mode) || typeof p.content!=='string' ||
      !p.content.length || p.content.length>32000 ||
      (p.role!==undefined && (p.mode!=='continue' || !['user','assistant'].includes(p.role))))) return null;
  try{
    const data=create?branch(p.graph,p.nodeId,p.content,p.mode,p.role):pathTo(p.graph,p.nodeId);
    return {content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data};
  }catch(e){
    return {isError:true,content:[{type:'text',text:problems[e.message]||tr(
      'Invalid conversation. Check message IDs, roles, text and links.','对话结构无效，请检查 ID、角色、文本和父子关系。')}]};
  }
}
let phase='new';
function respond(m){
  if(call){
    const value=execute(call,m);
    if(!value || value.isError){process.exitCode=1;return {error:value?.content[0].text||errors[-32602]}}
    return value.structuredContent;
  }
  if(!record(m) || m.jsonrpc!=='2.0' || typeof m.method!=='string' ||
     ('id' in m && !(typeof m.id==='string' || Number.isSafeInteger(m.id)))) return failure(null,-32600);
  const {method,id,params:p={}}=m;
  if(!('id' in m)){
    if(method==='notifications/initialized' && phase==='ack' && record(p)) phase='ready';
    return;
  }
  const ok=result=>({jsonrpc:'2.0',id,result});
  if(!record(p)) return failure(id,-32602);
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(phase!=='new') return failure(id,-32001);
    if(typeof p.protocolVersion!=='string' || !p.protocolVersion || !record(p.capabilities) ||
       !record(p.clientInfo) || typeof p.clientInfo.name!=='string' ||
       typeof p.clientInfo.version!=='string') return failure(id,-32602);
    phase='ack';
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXDraftBranchlet',version:'0.1.1'}});
  }
  if(phase!=='ready') return failure(id,-32002);
  if(method==='tools/list') return ok({tools});
  if(method==='tools/call'){
    const result=execute(p.name,p.arguments);
    return result?ok(result):failure(id,-32602);
  }
  return failure(id,-32601);
}
async function emit(bytes){
  let response;
  try{
    if(!bytes) throw Error('limit');
    response=respond(parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  }catch(e){
    const code=e.message==='limit'?-32000:-32700;
    if(call){response={error:errors[code]};process.exitCode=1}
    else response=failure(null,code);
  }
  if(response && !process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
}
// Keep partial UTF-8 sequences intact and discard overlong frames up to the next LF.
async function run(){
  let length=0,parts=[];
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const index=chunk.indexOf(10,start);
      const part=chunk.subarray(start,index===-1?chunk.length:index);
      length+=part.length;
      if(length<=limit) parts.push(part);
      if(index===-1) break;
      await emit(length>limit?null:Buffer.concat(parts,length));
      length=0;parts=[];start=index+1;
    }
  }
  if(length) await emit(length>limit?null:Buffer.concat(parts,length));
}
run().catch(()=>{process.exitCode=1});
