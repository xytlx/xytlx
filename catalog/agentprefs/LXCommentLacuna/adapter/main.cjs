'use strict';
const {parse,edit,MAX}=require('./core.cjs');
const explain=require('./errors.cjs');
const args=process.argv.slice(2);
const zh=args.includes('--lang') && args[args.indexOf('--lang')+1]==='zh-CN';
const tr=(en,cn)=>zh?cn:en;
if (args.includes('--help') || args.includes('-h')) {
  console.log('LXCommentLacuna 0.1.0\nnode main.cjs [--lang en|zh-CN]\n'+
    tr('MCP stdio. Pass text to jsonc_convert for strict JSON or add path and replacement to jsonc_edit.',
       'MCP 标准输入输出服务。用 jsonc_convert 将 text 转为标准 JSON，或向 jsonc_edit 另传 path 和 replacement。')+
    '\n'+tr('Example','示例')+'  {"text":"[1,]","path":"$[0]","replacement":"2"}');
  process.exit(0);
}
const version='2025-11-25';
const fields={
  text:{type:'string',maxLength:MAX,description:tr('JSONC text. No file access.','JSONC 文本，不读取文件。')},
  path:{type:'string',maxLength:4096,description:tr('Existing scalar, e.g. $.rules[0] or $["a.b"].','已有标量路径，如 $.rules[0] 或 $["a.b"]。')},
  replacement:{type:'string',maxLength:MAX,description:tr('JSON scalar as text. Quote strings inside the text.','JSON 标量原文，字符串须包含双引号。')}
};
function tool(name,description,properties) {
  return {name,description,inputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false},
    annotations:{readOnlyHint:true,openWorldHint:false}};
}
const tools=[
  tool('jsonc_edit',tr('Replace one scalar and return edited JSONC, strict JSON and original UTF-16 offsets.',
    '替换一个标量，返回修改后的 JSONC、标准 JSON 和原文的 UTF-16 偏移。'),fields),
  tool('jsonc_convert',tr('Return strict JSON and a comment count without rounding numbers.',
    '返回标准 JSON 和注释数，数字保留原文。'),{text:fields.text})
];
const record=v=>v!==null && typeof v==='object' && !Array.isArray(v);
let state='new';
function reply(msg) {
  const base={jsonrpc:'2.0',id:null};
  const error=(code,message)=>({...base,error:{code,message}});
  const invalid=()=>error(-32600,tr('Invalid request','请求无效'));
  const paramsError=()=>error(-32602,tr('Check the tool name, argument names, lengths and types.','请检查工具名、参数名、长度及类型。'));
  const ok=result=>({...base,result});
  if (!record(msg) || msg.jsonrpc!=='2.0') return invalid();
  if (msg.method===undefined && ('result' in msg || 'error' in msg)) return;
  if (typeof msg.method!=='string') return invalid();
  if (!Object.hasOwn(msg,'id')) {
    if (msg.method==='notifications/initialized' && state==='init' && (msg.params===undefined || record(msg.params)))
      state='ready';
    return;
  }
  if (typeof msg.id!=='string' && !Number.isSafeInteger(msg.id)) return invalid();
  base.id=msg.id;
  const p=msg.params===undefined ? {} : msg.params;
  if (!record(p)) return paramsError();
  if (msg.method==='ping') return ok({});
  if (msg.method==='initialize') {
    if (state!=='new') return invalid();
    if (typeof p.protocolVersion!=='string' || !p.protocolVersion || !record(p.capabilities) ||
        !record(p.clientInfo) || typeof p.clientInfo.name!=='string' || typeof p.clientInfo.version!=='string') return paramsError();
    state='init';
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXCommentLacuna',version:'0.1.0'}});
  }
  if (state!=='ready') return error(-32002,tr('Initialize first','请先完成初始化'));
  if (msg.method==='tools/list') return p.cursor===undefined ? ok({tools}) : paramsError();
  if (msg.method!=='tools/call') return error(-32601,tr('Unknown method','未知方法'));
  const desc=tools.find(t=>t.name===p.name);
  const input=p.arguments;
  if (!desc || !record(input)) return paramsError();
  const schema=desc.inputSchema;
  if (Object.keys(input).length!==schema.required.length ||
      schema.required.some(k=>!Object.hasOwn(input,k) || typeof input[k]!=='string' ||
        input[k].length>schema.properties[k].maxLength)) return paramsError();
  try {
    let data;
    if (p.name==='jsonc_edit') data=edit(input.text,input.path,input.replacement);
    else {
      const {json,comments}=parse(input.text);
      data={json,comments};
    }
    return ok({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data});
  } catch(e) {
    return ok({isError:true,content:[{type:'text',text:explain(e,zh)}]});
  }
}

// Bound the frame before decoding. Drain overlong lines through LF and resume.
async function serve() {
  const frame=Buffer.alloc(2*1024*1024);
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0, overflow=false;
  for await (const chunk of process.stdin) {
    let start=0;
    while (start<chunk.length) {
      const lf=chunk.indexOf(10,start);
      const end=lf===-1?chunk.length:lf;
      if (size+end-start>frame.length) overflow=true;
      if (!overflow) size+=chunk.copy(frame,size,start,end);
      if (lf===-1) break;
      let response;
      try {
        if (overflow) throw Error();
        response=reply(JSON.parse(decoder.decode(frame.subarray(0,size))));
      } catch {
        response={jsonrpc:'2.0',id:null,error:{code:-32700,message:tr('Invalid or oversized JSON line','JSON 行无效或过长')}};
      }
      size=0;
      overflow=false;
      start=lf+1;
      if (response && !process.stdout.write(JSON.stringify(response)+'\n'))
        await new Promise(resolve=>process.stdout.once('drain',resolve));
    }
  }
}
serve().catch(()=>{process.exitCode=1;});
