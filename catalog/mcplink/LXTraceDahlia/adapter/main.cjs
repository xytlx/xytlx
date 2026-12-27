'use strict';
const {Trace,key,allowed,object,split,MAX,ROWS}=require('./core.cjs');
const argv=process.argv.slice(2);
const ix=argv.indexOf('--lang');
const zh=ix>=0 && argv.splice(ix,2)[1]==='zh-CN';
const tr=(en,cn)=>zh?cn:en;
const help=tr(
  'MCP progress monitor. No mode starts the stdio server. Use --analyze for a JSON report or --follow for one update per JSONL input line. Times in ms. Pipe UTF-8 via stdin.',
  'MCP 进度观察台。无模式参数时启动 stdio 服务。--analyze 生成 JSON 报告，--follow 每读一行输出一次更新。时间单位为毫秒。通过标准输入提供 UTF-8 JSONL。');
const usage='node main.cjs [--lang en|zh-CN] [--help | (--analyze | --follow) [--stall-ms 10000]]';
const bad=tr('Check the JSONL, arguments and input limits.','请检查逐行 JSON、参数和输入上限。');
const tool={
  name:'analyze_progress',
  description:tr('Analyze MCP JSONL by call and token. Supply _meta.progressToken on tools/call for real batch progress. Times are milliseconds.',
    '按调用和令牌分析 MCP 逐行 JSON 进度。请求携带 _meta.progressToken 可接收实际批次通知。时间单位为毫秒。'),
  inputSchema:{type:'object',additionalProperties:false,required:['jsonl'],properties:{
    jsonl:{type:'string',minLength:1,maxLength:MAX,description:tr('One JSON-RPC object per line, optional ts in ms or ISO UTC.','每行一个 JSON-RPC 对象，ts 可用毫秒或 ISO UTC。')},
    appendJsonl:{type:'string',maxLength:MAX,description:tr('Extra lines appended to this input only.','仅本次分析追加的事件行。')},
    stallMs:{type:'integer',minimum:1,maximum:86400000,default:10000,description:tr('Silence threshold in ms.','静默阈值，单位毫秒。')},
    throughLine:{type:'integer',minimum:1,maximum:ROWS,description:tr('Replay up to this line, inclusive.','回放至此行，包含该行。')}
  }}
};

const send=x=>process.stdout.write(JSON.stringify(x)+'\n');
const reply=(id,result)=>send({jsonrpc:'2.0',id,result});
const error=(id,code,message)=>send({jsonrpc:'2.0',id,error:{code,message}});
const invalid=id=>error(id,-32602,bad);
const parseError=()=>error(null,-32700,tr('Invalid UTF-8 JSON or frame too large.','UTF-8 JSON 无效或单行过大。'));
const finish=(id,text,isError=false)=>reply(id,{isError,content:[{type:'text',text}]});
const jobs=new Map(),tokens=new Set();
function stop(job) {
  if (!job) return;
  jobs.delete(job.id);
  if (job.token!==undefined) tokens.delete(job.token);
}
function launch(id,p) {
  const args=p.arguments, token=p._meta?.progressToken;
  if (p.name!==tool.name || !object(args) || (p._meta!==undefined&&!object(p._meta)) ||
      (token!==undefined && (!key(token)||tokens.has(token))) || jobs.size>=8 ||
      Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)) ||
      !args.jsonl || typeof args.jsonl!=='string' ||
      (args.appendJsonl!==undefined && typeof args.appendJsonl!=='string') ||
      (args.stallMs!==undefined && !allowed(args.stallMs))) return invalid(id);
  let lines;
  try {
    lines=split(args.jsonl+(args.appendJsonl? (args.jsonl.endsWith('\n')?'':'\n')+args.appendJsonl:''));
  } catch {return invalid(id);}
  const n=args.throughLine===undefined?lines.length:args.throughLine;
  if (!Number.isSafeInteger(n)||n<1||n>lines.length) return invalid(id);
  const job={id,token}, trace=new Trace(args.stallMs), batch=Math.ceil(n/32);
  jobs.set(id,job);
  if (token!==undefined) tokens.add(token);
  let pos=0;
  // Yield between batches for ping, interleaving and cancellation. No artificial delay.
  function advance() {
    if (jobs.get(id)!==job) return;
    try {
      const until=Math.min(n,pos+batch);
      while(pos<until) trace.push(lines[pos++]);
      if (token!==undefined) send({jsonrpc:'2.0',method:'notifications/progress',params:{
        progressToken:token,progress:pos,total:n,
        message:tr('Analyzed lines','已分析行数')+' '+pos+' / '+n
      }});
      if (pos<n) return setImmediate(advance);
      stop(job);
      if (trace.events.every(e=>e.type==='invalid')) return finish(id,bad,true);
      finish(id,JSON.stringify(trace.report()));
    } catch {stop(job);finish(id,bad,true);}
  }
  setImmediate(advance);
}
let state='new';
function handle(line) {
  let msg;
  try {msg=JSON.parse(line);} catch {return parseError();}
  if (!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string'||!msg.method)
    return error(null,-32600,tr('Invalid request.','无效请求。'));
  const {method,id,params:p={}}=msg;
  if (id===undefined) {
    if (method==='notifications/initialized' && state==='init') state='ready';
    if (method==='notifications/cancelled') stop(jobs.get(p?.requestId));
    return;
  }
  if (!key(id)||jobs.has(id)) return error(null,-32600,tr('Invalid or active request ID.','请求编号无效或仍在使用。'));
  if (!object(p)) return invalid(id);
  if (method==='ping') return reply(id,{});
  if (method==='initialize') {
    if (state!=='new'||typeof p.protocolVersion!=='string'||!p.protocolVersion) return invalid(id);
    state='init';
    const protocolVersion=['2025-11-25','2025-06-18','2025-03-26'].includes(p.protocolVersion)?p.protocolVersion:'2025-11-25';
    return reply(id,{protocolVersion,capabilities:{tools:{}},serverInfo:{name:'LXTraceDahlia',version:'0.1.0'}});
  }
  if (state!=='ready') return error(id,-32002,tr('Initialize first.','请先完成初始化。'));
  if (method==='tools/list') return reply(id,{tools:[tool]});
  if (method==='tools/call') return launch(id,p);
  error(id,-32601,tr('Method not found.','找不到该方法。'));
}

// Bound each frame before decoding it, even when no newline arrives.
async function* frames(limit) {
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let buf=[],bytes=0;
  function decode() {
    try {return bytes>limit?null:decoder.decode(Buffer.concat(buf));}
    catch {return null;}
    finally {buf=[];bytes=0;}
  }
  for await (const b of process.stdin) {
    let start=0;
    while (start<b.length) {
      const i=b.indexOf(10,start), end=i<0?b.length:i;
      bytes+=end-start;
      if (bytes<=limit) buf.push(b.subarray(start,end));
      if (i>=0) yield decode();
      start=end+1;
    }
  }
  if (bytes) yield decode();
}
async function main() {
  if (!argv.length) {
    for await(const line of frames(2097152)) {
      if (line===null) parseError(); else handle(line);
      if (process.stdout.writableNeedDrain) await require('node:events').once(process.stdout,'drain');
    }
    return;
  }
  if (argv[0]==='--help') return console.log(usage+'\n'+help);
  const [mode,flag,value]=argv;
  if (!['--analyze','--follow'].includes(mode) || !(argv.length===1 || argv.length===3 && flag==='--stall-ms')) throw Error();
  const t=new Trace(value===undefined?undefined:Number(value));
  for await(const line of frames(MAX)) {
    if (line===null) throw Error();
    const event=t.push(line.replace(/\r$/,''));
    if (mode==='--follow') {
      const {calls,clock}=t.report();
      const call=calls.find(x=>x.line===event.call);
      const stalled=calls.filter(x=>x.status==='stalled').map(x=>x.line);
      if (!send({event,call,clock,stalled})) await require('node:events').once(process.stdout,'drain');
    }
  }
  if (t.events.every(e=>e.type==='invalid')) throw Error();
  if(mode==='--analyze') send(t.report());
}
main().catch(()=>{process.stderr.write(bad+'\n'+usage+'\n'); process.exitCode=1;});
