'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {once}=require('node:events');
const {analyze,versions,validId,object,info,limits}=require('./core.cjs');
const preference=path.join(__dirname,'.lx-language');
const args=process.argv.slice(2);
const validLang=x=>x==='zh-CN'||x==='en';
function language(){
  try{
    const stat=fs.lstatSync(preference);
    if(stat.isFile()&&stat.size<=8&&fs.readFileSync(preference,'utf8').trim()==='zh-CN') return 'zh-CN';
  }catch{}
  return 'en';
}
let lang=language();
const t=(en,zh)=>lang==='zh-CN'?zh:en;
const fail=message=>{ process.stderr.write(message+'\n'); process.exitCode=2; };
function usage(){
  return t(
    'LXSignalChive · Diagnose a redacted MCP startup transcript offline.\nnode main.cjs                  Start the stdio server\nnode main.cjs --analyze        Read stdin and print a JSON report\nUse C> for client, S> for server, stderr: for logs. One frame per line.\n--lang en|zh-CN   This run only     --set-lang en|zh-CN   Save beside this program\n--help   Show help',
    'LXSignalChive · 离线诊断已脱敏的 MCP 启动握手记录。\nnode main.cjs                  启动 stdio 服务\nnode main.cjs --analyze        从标准输入读取并输出 JSON 报告\n每行一帧，C> 表示客户端，S> 表示服务端，stderr: 表示日志。\n--lang en|zh-CN   仅本次     --set-lang en|zh-CN   在程序目录记住语言\n--help   查看帮助');
}
function tool(){
  return {name:'diagnose_handshake',
    description:t('Replay one redacted MCP stdio startup transcript. Return diagnostic codes, line positions and synthetic fixes without raw text.',
      '回放一段已脱敏的 MCP 标准流启动握手，返回诊断代码、行号和合成修正示例，不含记录原文。'),
    inputSchema:{type:'object',properties:{transcript:{type:'string',minLength:1,maxLength:262144,
      description:t('One message per line, prefix C> (client), S> (server) or stderr:. Up to 256 KiB, 500 lines, 64 KiB per line.',
        '每行一条，前缀 C>（客户端）、S>（服务端）或 stderr:。最多 256 KiB、500 行、每行 64 KiB。')}},
      required:['transcript'],additionalProperties:false},
    annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}};
}
let phase=0;
function dispatch(m){
  const id=validId(m?.id)?m.id:null;
  const error=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
  const result=value=>({jsonrpc:'2.0',id,result:value});
  const invalid=()=>error(-32602,t('Invalid parameters.','参数无效。'));
  if(!object(m)||m.jsonrpc!=='2.0'||('id' in m&&id===null))
    return error(-32600,t('Invalid request.','请求无效。'));
  if(!('method' in m)&&id!==null&&('result' in m||'error' in m)) return;
  if(typeof m.method!=='string'||'error' in m||'result' in m)
    return error(-32600,t('Invalid request.','请求无效。'));
  if(id===null){
    if(m.method==='notifications/initialized'&&phase===1&&(!('params' in m)||object(m.params))) phase=2;
    return;
  }
  const p='params' in m?m.params:{};
  if(!object(p)) return invalid();
  if(m.method==='ping') return result({});
  if(m.method==='initialize'){
    if(phase) return error(-32600,t('Already initialized.','已经初始化。'));
    if(typeof p.protocolVersion!=='string'||!p.protocolVersion||!object(p.capabilities)||!info(p.clientInfo)) return invalid();
    phase=1;
    return result({protocolVersion:versions[0],capabilities:{tools:{}},serverInfo:{name:'LXSignalChive',version:'0.1.0'}});
  }
  if(phase!==2) return error(-32002,t('Complete initialization first.','请先完成初始化。'));
  if(m.method==='tools/list') return 'cursor' in p?invalid():result({tools:[tool()]});
  if(m.method!=='tools/call') return error(-32601,t('Unknown method.','未知方法。'));
  if(p.name!==tool().name) return invalid();
  const bad=text=>result({isError:true,content:[{type:'text',text}]});
  if(!object(p.arguments)||typeof p.arguments.transcript!=='string'||Object.keys(p.arguments).length!==1)
    return bad(t('Pass only a transcript string.','请只提供字符串参数 transcript。'));
  try{
    const report=analyze(p.arguments.transcript,lang).report;
    return result({isError:false,structuredContent:report,content:[{type:'text',text:JSON.stringify(report)}]});
  }catch(e){
    if(e instanceof RangeError) return bad(e.message);
    throw e;
  }
}
// Bound memory even when the next newline never arrives. Respect stdout backpressure.
async function* frames(limit,split){
  let parts=[],size=0;
  for await(const chunk of process.stdin){
    let pos=0;
    while(pos<chunk.length){
      const end=split?chunk.indexOf(10,pos):-1;
      const part=chunk.subarray(pos,end<0?chunk.length:end);
      size+=part.length;
      if(size<=limit) parts.push(part);
      if(end<0) break;
      yield size>limit?null:Buffer.concat(parts);
      pos=end+1;parts=[];size=0;
    }
  }
  if(size||!split) yield size>limit?null:Buffer.concat(parts);
}
async function run(){
  if(args[0]==='--set-lang'&&args.length===2&&validLang(args[1])){
    lang=args[1];
    try{
      if(fs.existsSync(preference)){
        const stat=fs.lstatSync(preference);
        if(!stat.isFile()||stat.nlink!==1||stat.size>8) throw Error();
        fs.writeFileSync(preference,lang);
      }else fs.writeFileSync(preference,lang,{flag:'wx'});
      console.log(t('Language saved.','语言已保存。'));
    }catch{fail(t('Cannot save. Use --lang instead.','无法保存，请使用 --lang。'));}
    return;
  }
  const index=args.indexOf('--lang');
  if(index!==-1){
    if(!validLang(args[index+1])) return fail('Use --lang en | zh-CN');
    lang=args[index+1];args.splice(index,2);
  }
  if(args.length===1&&args[0]==='--help') return console.log(usage());
  if(args.length>1||(args.length&&args[0]!=='--analyze')) return fail(usage());
  const server=args.length===0;
  for await(const frame of frames(server?2097152:262144,server)){
    let response;
    try{
      if(frame===null) throw new RangeError(limits.size[lang==='zh-CN'?1:0]);
      const text=new TextDecoder('utf-8',{fatal:true}).decode(frame);
      response=server?dispatch(JSON.parse(text)):analyze(text,lang).report;
    }catch(e){
      if(!server) return fail(e instanceof RangeError?e.message:t('Use a UTF-8 transcript.','请使用 UTF-8 记录。'));
      response={jsonrpc:'2.0',id:null,error:{code:-32700,message:t('Invalid JSON or frame over 2 MiB.','JSON 无效或消息超过 2 MiB。')}};
    }
    if(response&&!process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
  }
}
run().catch(()=>fail(t('Input or output unavailable.','输入或输出不可用。')));
