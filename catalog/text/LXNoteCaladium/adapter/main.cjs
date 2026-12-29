'use strict';
const {once}=require('node:events');
const {analyze,apply,LIMIT,MAX_MARKS}=require('./core.cjs');
const language=process.argv[2]==='--language' && process.argv[3]==='zh-CN' ? 'zh-CN' : 'en';
const say=(en,zh,lang=language)=>lang==='zh-CN'?zh:en;
const base={
  markdown:{type:'string',maxLength:LIMIT,description:say(
    'Full Markdown text. Up to 1,000,000 UTF-16 units, 50,000 lines and 20,000 footnote markers.',
    '完整 Markdown 文稿。上限为 100 万个 UTF-16 单元、5 万行和 2 万个脚注标记。')},
  language:{type:'string',enum:['en','zh-CN'],default:language,description:say('Response language','回复语言')}
};
const choices={
  merge:{oneOf:[{type:'string',const:'all'},{type:'array',items:{type:'string',pattern:'^L[1-9][0-9]{0,4}$'},
    maxItems:MAX_MARKS,uniqueItems:true}],default:[],description:say(
    'Group IDs from analyze on this exact text, or "all". Select only with the author’s approval.',
    '针对同一原稿分析得到的组 ID 列表，或 all。仅在作者确认后选择。')},
  renumber:{type:'boolean',default:false,description:say(
    'Number in first-reference order, skipping reserved labels.','按首次引用顺序编号，跳过保留标号。')}
};
const tools=['analyze','apply'].map((verb,i)=>({
  name:'lxcaladium_'+verb,
  description:i?say('Merge selected exact matches and optionally renumber. Return a new draft, source line mapping and issues. No file access.',
    '归并选定的相同脚注，可选按引用重编号。返回新稿、原行号映射与问题。不读写文件。'):
    say('Find duplicate footnotes and report conflicting, missing, empty and unused Markdown definitions. Return group IDs for apply.',
    '查找相同脚注、重名异文、缺失、空白及未引用定义，返回可供归并的组 ID。'),
  inputSchema:{type:'object',additionalProperties:false,properties:i?{...base,...choices}:base,required:['markdown']},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}));
const record=x=>x!==null && typeof x==='object' && !Array.isArray(x);
function call(tool,args) {
  const lang=base.language.enum.includes(args?.language)?args.language:language;
  const t=(en,zh)=>say(en,zh,lang);
  try {
    if (!record(args) || Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)) ||
        (args.language!==undefined && !base.language.enum.includes(args.language))) throw Error('args');
    const {markdown,language:_,...opts}=args;
    if (Array.isArray(opts.merge) && (opts.merge.length>MAX_MARKS ||
        new Set(opts.merge).size!==opts.merge.length || opts.merge.some(id=>typeof id!=='string'|| !/^L[1-9][0-9]{0,4}$/.test(id))))
      throw Error('selection');
    const data=tool===tools[0]?analyze(markdown):apply(markdown,opts);
    data.summary=tool===tools[0]?t(
      data.groups.length+' matching groups, '+data.issues.length+' issues.',
      '同文组 '+data.groups.length+'，待核项 '+data.issues.length+'。'):t(
      data.removed+' definitions removed, '+data.issues.length+' issues retained.',
      '归并移除 '+data.removed+' 条定义，保留 '+data.issues.length+' 条待核项。');
    return {isError:false,structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]};
  } catch (e) {
    const message=e.message==='limit'?t('Split the draft into smaller parts. See the tool limits.','文稿超限。请按工具上限分段处理。'):
      e.message==='selection'?t('Analyze the same draft again and choose valid group IDs.','请重新分析同一原稿，选择有效组 ID。'):
      t('Provide Markdown text and valid options from tools/list.','请提供 Markdown 文本并按 tools/list 检查参数。');
    return {isError:true,content:[{type:'text',text:message}]};
  }
}
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let initialized=false;
function respond(req) {
  if (!record(req) || req.jsonrpc!=='2.0' || typeof req.method!=='string' ||
      (Object.hasOwn(req,'id') && !(typeof req.id==='string' || Number.isSafeInteger(req.id))))
    return error(null,-32600,say('Invalid request','请求无效'));
  if (!Object.hasOwn(req,'id')) return;
  const {id,method,params={}}=req;
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,say('Invalid parameters or unknown tool','参数无效或工具不存在'));
  if (!record(params)) return invalid();
  if (method==='ping') return ok({});
  if (method==='initialize') {
    if (typeof params.protocolVersion!=='string' || !record(params.clientInfo) || !record(params.capabilities)) return invalid();
    initialized=true;
    return ok({protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXNoteCaladium',version:'0.1.0'}});
  }
  if (!initialized) return error(id,-32002,say('Initialize first','请先初始化'));
  if (method==='tools/list') return ok({tools});
  if (method==='tools/call') {
    const tool=tools.find(t=>t.name===params.name);
    return tool?ok(call(tool,params.arguments)):invalid();
  }
  return error(id,-32601,say('Method not found','找不到方法'));
}

// Discard an oversized frame through LF, keeping the next frame usable.
async function serve() {
  const cap=6300000;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let parts=[],size=0;
  async function finish() {
    let out;
    try {
      if (size>cap) throw Error();
      out=respond(JSON.parse(decoder.decode(Buffer.concat(parts,size))));
    } catch { out=error(null,-32700,say('Invalid or oversized JSON line','JSON 行无效或过长')); }
    parts=[]; size=0;
    if (out && !process.stdout.write(JSON.stringify(out)+'\n')) await once(process.stdout,'drain');
  }
  for await (const chunk of process.stdin) {
    let pos=0;
    while (pos<chunk.length) {
      const lf=chunk.indexOf(10,pos),end=lf<0?chunk.length:lf;
      size+=end-pos;
      if (size<=cap) parts.push(chunk.subarray(pos,end));
      if (lf<0) break;
      await finish();
      pos=end+1;
    }
  }
  if (size) await finish();
}
process.stdout.on('error',()=>process.exit(1));
serve().catch(()=>{process.exitCode=1;});
