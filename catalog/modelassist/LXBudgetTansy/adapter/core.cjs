'use strict';
// Shared by the stdio process and the offline HTML. No I/O.
const Tansy = (() => {
  const max = 1_000_000_000;
  const bytes = s => new TextEncoder().encode(s).length;
  const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const str = v => typeof v === 'string';
  const label = v => str(v) && v.trim().length > 0 && [...v].length <= 256;
  const integer = v => Number.isInteger(v) && v >= 0 && v <= max;
  const keys = (obj,list) => object(obj) && Object.keys(obj).every(k => list.includes(k));
  const count = v => v === undefined || integer(v);

  // Quarter-token weights. Do not imply a particular tokenizer or wire format.
  function estimate(s) {
    let units = 0;
    for (const c of s) units += c.codePointAt(0) < 128 ? 1 : 4;
    return Math.ceil(units / 4);
  }
  function pack(args) {
    const zh = args?.lang === 'zh-CN';
    function check(condition,en,cn,where='') {
      if (!condition) throw new Error((where ? where+' · ' : '') + (zh ? cn : en));
    }
    check(keys(args,['window','reserve','messages','attachments','fixedSystems','requiredTurns','lang']),
      'Use a plan object with supported fields only.','请提供装箱对象，并移除不支持的字段。');
    const {window:limit,reserve=0,messages,attachments=[],requiredTurns=[],lang='en'} = args;
    check(integer(limit) && limit>0,'Window must be an integer from 1 to 1,000,000,000.','窗口须为 1 到 1,000,000,000 的整数。');
    check(integer(reserve),'Reserve must be an integer from 0 to 1,000,000,000.','预留量须为 0 到 1,000,000,000 的整数。');
    check(['en','zh-CN'].includes(lang),'Use en or zh-CN.','语言仅支持 en 和 zh-CN。');
    check(Array.isArray(messages) && messages.length>0 && messages.length<=2000,
      'Supply 1–2,000 messages.','请提供 1 至 2,000 条消息。');
    check(Array.isArray(attachments) && attachments.length<=500,
      'Supply at most 500 attachments in an array.','附件须为数组，最多 500 项。');
    let size;
    try { size = bytes(JSON.stringify(args)); } catch { size = Infinity; }
    check(size <= 1048576,'Reduce compact JSON to 1 MiB or less.','请将紧凑 JSON 缩减至 1 MiB 以内。');
    const systems=[], turns=[], source=[], pending=new Set(), seen=new Set();
    let current;
    function group(type,list,index) {
      const g={type,number:list.length+1,start:index,length:0,tokens:0,estimated:false,
        attachments:[],calls:0,included:false};
      list.push(g);
      return g;
    }
    messages.forEach((m,i)=>{
      const at='messages['+i+']';
      check(keys(m,['role','content','name','tokens','tool_calls','tool_call_id']) &&
        ['system','user','assistant','tool'].includes(m.role) && count(m.tokens) &&
        (m.name===undefined || label(m.name)), 'Check role, name, tokens and fields.',
        '请检查角色、名称、token 数和字段。',at);
      const {tokens,...clean}=m;
      const hasCalls=m.tool_calls!==undefined;
      check(str(m.content) || (m.role==='assistant' && hasCalls && m.content===null),
        'Use text content. Only a tool-calling assistant may have null content.',
        '请使用文本内容。仅调用工具的助手消息可将 content 设为 null。',at);
      check((m.role==='tool' ? label(m.tool_call_id) && pending.delete(m.tool_call_id)
        : m.tool_call_id===undefined && !pending.size),
        'Match each tool call immediately with one result by ID.','请在工具调用后紧接着按 ID 逐一提供结果。',at);
      if(m.role==='system'){
        check(!turns.length,'Move system messages to the start.','请将系统消息移到开头。',at);
        current=group('system',systems,i);
      }else if(m.role==='user') current=group('turn',turns,i);
      else check(turns.length,'Begin the turn with a user message.','每轮须从用户消息开始。',at);
      if(hasCalls) {
        check(m.role==='assistant' && Array.isArray(m.tool_calls) && m.tool_calls.length>0 && m.tool_calls.length<=128,
          'Use 1–128 assistant tool calls.','助手的工具调用应为 1 至 128 项。',at);
        for(const c of m.tool_calls) {
          check(keys(c,['id','type','function']) && label(c.id) && !seen.has(c.id) &&
            c.type==='function' && keys(c.function,['name','arguments']) &&
            label(c.function.name) && str(c.function.arguments),
            'Check tool call IDs (unique), type, function name and argument string.',
            '请检查工具调用 ID 的唯一性、类型、函数名和参数字符串。',at);
          pending.add(c.id);
          seen.add(c.id);
          current.calls++;
        }
      }
      current.length++;
      current.estimated ||= tokens===undefined;
      current.tokens += tokens ?? (4 + estimate(m.content ?? '') + estimate(m.name ?? '') +
        estimate(m.tool_call_id ?? '') + (hasCalls ? estimate(JSON.stringify(m.tool_calls)) : 0));
      source.push(clean);
    });
    check(!pending.size,'Missing tool result at the end.','末尾缺少工具调用结果。');
    const {fixedSystems=systems.map(g=>g.number)}=args;
    function choose(list,items,key) {
      check(Array.isArray(list) && list.length<=items.length && new Set(list).size===list.length &&
        list.every(n=>Number.isInteger(n) && n>=1 && n<=items.length),
        'Use unique, existing numbers starting at 1.','编号从 1 开始，不能重复或越界。',key);
      const picked=new Set(list);
      for(const g of items) g.pinned=picked.has(g.number);
    }
    choose(fixedSystems,systems,'fixedSystems');
    choose(requiredTurns,turns,'requiredTurns');
    attachments.forEach((a,i)=>{
      const at='attachments['+i+']';
      check(keys(a,['turn','name','tokens','text']) && Number.isInteger(a.turn) && a.turn>=1 &&
        a.turn<=turns.length && label(a.name) && !/[\r\n]/.test(a.name) &&
        count(a.tokens) && (str(a.text) || (a.text===undefined && integer(a.tokens))),
        'Use an existing turn number, a name and text or tokens.',
        '请填写有效轮次编号、附件名，以及 text 或 tokens。',at);
      const g=turns[a.turn-1];
      const suffix=a.text===undefined ? '' : '\n\n['+a.name+']\n'+a.text;
      const cost=a.tokens ?? estimate(suffix);
      g.tokens+=cost;
      g.estimated ||= a.tokens===undefined;
      g.attachments.push({name:a.name,tokens:cost,estimated:a.tokens===undefined,reference:a.text===undefined});
      source[g.start].content+=suffix;
    });
    const groups=[...systems,...turns];
    const pinned=groups.reduce((sum,g)=>sum+(g.pinned?g.tokens:0),0);
    const deficit=Math.max(0,pinned+reserve-limit);
    let remaining=limit-reserve-pinned;
    for(const g of [...groups].reverse()){
      if(g.type==='system' && !g.pinned) g.reason='disabled';
      else if(deficit) g.reason=g.pinned?'required_overflow':'blocked';
      else if(g.pinned) g.included=true;
      else if(g.tokens<=remaining){
        g.included=true;
        remaining-=g.tokens;
      }else{
        g.reason='capacity';
        g.shortfall=g.tokens-remaining;
      }
    }
    const output=[], included=new Map();
    for(const g of groups) if(g.included) {
      if(g.type==='turn') included.set(g.number,output.length);
      output.push(...source.slice(g.start,g.start+g.length));
    }
    const kept=attachments.filter(a=>included.has(a.turn));
    return {ok:!deficit, window:limit,reserve,pinned,deficit,remaining:Math.max(0,remaining),
      used:deficit ? 0 : limit-reserve-remaining,estimated:groups.some(g=>g.estimated),
      groups,omitted:groups.filter(g=>!g.included),messages:output,attachments:kept.map(({text,...meta})=>({
        ...meta,reference:text===undefined,messageIndex:included.get(meta.turn)
      })),
      references:kept.filter(a=>a.text===undefined).length};
  }
  return {pack,bytes};
})();
if(typeof module!=='undefined') module.exports=Tansy;
