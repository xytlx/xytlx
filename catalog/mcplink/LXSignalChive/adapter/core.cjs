'use strict';
// Only the event vocabulary, physical positions and diagnostic constants cross the reporting boundary.
const Chive = (() => {
  const versions = ['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
  const bytes = value => new TextEncoder().encode(value).length;
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const validId = x => typeof x === 'string' || Number.isSafeInteger(x);
  const info = x => object(x) && typeof x.name === 'string' && typeof x.version === 'string';
  const request = 'C> {"jsonrpc":"2.0","id":7,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"Orbit","version":"1.0"}}}';
  const result = 'S> {"jsonrpc":"2.0","id":7,"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{}},"serverInfo":{"name":"Delta","version":"1.2"}}}';
  const notice = 'C> {"jsonrpc":"2.0","method":"notifications/initialized"}';
  const list = 'C> {"jsonrpc":"2.0","id":8,"method":"tools/list"}';
  const reply = 'S> {"jsonrpc":"2.0","id":8,"result":{"tools":[]}}';
  const success = [request,result,notice,list,reply];
  const fixtures = {
    bad: [request,'C> {"jsonrpc":"2.0","id":9,"method":"ping"}',
      'S> {"jsonrpc":"2.0","id":9,"result":{}}', result.replace(':7,',':"7",')].join('\n'),
    version: success.map((s,i)=>i===1?s.replace('2025-11-25','2025-06-18'):s).join('\n'),
    good: success.join('\n'),
    log: [request,'S> Starting tool service…',result,notice,list,reply].join('\n'),
    early: [request,result,list,notice,reply].join('\n'),
    partial: [request,'stderr: Loading tools…'].join('\n')
  };
  const pair = request + '\n' + result;
  const rules = {
    order:['Out-of-order start','初始化顺序异常','Place initialize before the response, ready signal and tool requests. Check the capture order.','初始化请求应早于响应、就绪通知和工具请求。请核对采集顺序。',pair+'\n'+notice],
    direction:['Direction missing','方向缺失','Prefix each frame with C> or S>. Keep stderr separate.','每行以 C> 或 S> 标记方向，单独标记 stderr。',request],
    stdout:['Log on stdout','标准输出混入日志','Send server logs to stderr. Reserve stdout for MCP messages.','服务端日志应写入 stderr，stdout 只发送 MCP 消息。','stderr: Loading tools…\n'+result],
    rpc:['Invalid JSON-RPC frame','JSON-RPC 消息格式错误','Use one JSON-RPC 2.0 object. A response needs exactly one result or error.','每行使用一个 JSON-RPC 2.0 对象，响应只能包含 result 或 error 之一。',pair],
    json:['Invalid JSON','JSON 无法解析','Keep each complete message on one physical line. Check commas and quotes.','每个完整消息独占一行。检查逗号和引号。',request],
    id_type:['Request ID type mismatch','请求 ID 类型不匹配','Echo the request ID with its original type. A number and a quoted string are different IDs.','响应必须保留请求 ID 的类型。数字和带引号的字符串属于不同 ID。',pair],
    id_value:['Response ID mismatch','响应 ID 值不匹配','Reply with the ID of the outstanding request. Check for missing frames.','使用对应请求的原始 ID 响应，核对是否漏掉了消息。',pair],
    bad_id:['Invalid request ID','请求 ID 无效','Use a string or a safe integer. Omit the ID only on notifications.','使用字符串或安全整数。只有通知能省略 ID。',request],
    duplicate_init:['Repeated initialize','重复初始化','Send one initialize request per session. Split separate launches.','每个会话只发送一次 initialize。请拆分多次启动的记录。',pair],
    duplicate_ready:['Repeated ready signal','重复就绪通知','Send one initialized notification after the response.','响应后只发送一次 initialized 通知。',notice],
    duplicate_reply:['Repeated response','重复响应','Return exactly one response to each request.','每个请求只能有一条响应。',pair],
    reused:['Request ID reused','请求 ID 被复用','Choose a new ID for every request from the same side.','同一方每次请求都应使用新 ID。',request+'\n'+list],
    side:['Wrong direction','方向错误','Verify which side sent this message. The client starts initialization.','核对发送方。初始化由客户端发起。',pair],
    early_ready:['Premature ready signal','就绪通知过早','Wait for a valid initialize result before notifying the server.','收到有效的初始化结果后再通知服务端。',result+'\n'+notice],
    early_call:['Request before ready','就绪前发起请求','Wait for the initialize result, then send notifications/initialized before calling tools.','先等待初始化响应，再发出 notifications/initialized，之后再使用工具。',result+'\n'+notice+'\n'+list],
    notification:['Notification has an ID','通知带有 ID','Remove the ID. Notifications do not expect responses.','去掉 ID。通知无需响应。',notice],
    version:['Invalid protocol version','协议版本格式无效','Supply protocolVersion as a dated revision (YYYY-MM-DD).','用 YYYY-MM-DD 格式填写 protocolVersion。',pair],
    unsupported:['Unrecognized version','版本不在支持范围内','This revision is outside the local reference set. Verify both peers before continuing.','该版本超出本地校验范围。请核对双方实际支持的版本。',pair],
    fallback:['Version changed','协商版本有变','A server may propose a different revision. Verify that the client accepts it.','服务端可以提出另一个版本。请核对客户端是否支持。',pair],
    info:['Peer information incomplete','端点信息不完整','Provide name and version strings in clientInfo or serverInfo.','在 clientInfo 或 serverInfo 中提供字符串 name 和 version。',pair],
    capabilities:['Invalid capabilities','能力声明格式错误','Use objects for known capabilities and booleans for their change flags.','用对象声明各项已知能力。变更通知开关应为布尔值。',result],
    no_tools:['Tools not advertised','服务端未声明工具能力','Only request tools if the server advertises tools in its initialize result.','仅在服务端初始化响应声明 tools 后请求工具。',result],
    list_result:['Invalid tool list','工具列表格式无效','Return an array under result.tools. It may be empty.','在 result.tools 中返回数组，允许为空。',reply],
    rejected:['Request rejected','请求被拒绝','Inspect the matching error locally. Correct the request before retrying.','在本地检查对应错误。修正请求后再试。',pair],
    missing_init:['No initialize request','缺少初始化请求','Include the start of a single session with both directions marked.','补充同一会话从开始处起的双向记录。',request],
    orphan:['No matching request','缺少对应请求','Check for omitted request lines or an incorrect direction.','检查是否漏掉请求行或标错方向。',pair],
    missing_reply:['No initialize response','未见初始化响应','Include the server reply. This excerpt alone cannot explain a disconnect.','请补充服务端响应。仅凭此片段无法判断断开原因。',result],
    missing_ready:['No ready signal','未见就绪通知','Capture the client notification that follows a successful response.','补充初始化成功后由客户端发出的就绪通知。',notice],
    missing_list:['No tools/list response','未见工具列表响应','Include the reply for the first tools/list request.','请补充第一个 tools/list 请求的响应。',reply]
  };
  const limits = {
    empty:['Paste a directed transcript first.','请先粘贴带方向的记录。'],
    size:['Use at most 256 KiB, 500 lines and 64 KiB per line.','最多 256 KiB、500 行，每行不超过 64 KiB。']
  };
  function analyze(text,lang='en'){
    const z = lang==='zh-CN' ? 1 : 0;
    if(typeof text!=='string'||!text.trim()) throw new RangeError(limits.empty[z]);
    if(text.length>262144||bytes(text)>262144) throw new RangeError(limits.size[z]);
    const lines=text.replace(/\r\n?/g,'\n').split('\n');
    if(lines.at(-1)==='') lines.pop();
    if(lines.length>500||lines.some(line=>bytes(line)>65536)) throw new RangeError(limits.size[z]);
    const events=[],findings=[];
    const seen={C:new Map(),S:new Map()};
    let init,answer,ready,discovery,tools=false,offer,selected;
    function add(ev,code,level='error',related){
      const r=rules[code];
      findings.push({line:ev.line,level,code,title:r[z],advice:r[2+z],example:r[4],...(related?{related:related.line}:{})});
    }
    // Known optional capabilities have object shape. Leave vendor extensions alone.
    function validCaps(caps,client){
      const known=client?{roots:['listChanged'],sampling:[],elicitation:[],experimental:[],tasks:[]}:
        {tools:['listChanged'],prompts:['listChanged'],resources:['subscribe','listChanged'],logging:[],completions:[],experimental:[],tasks:[]};
      return object(caps)&&Object.entries(known).every(([name,flags])=>
        !(name in caps)||(object(caps[name])&&flags.every(k=>!(k in caps[name])||typeof caps[name][k]==='boolean')));
    }
    function negotiate(ev,params,client){
      const v=params?.protocolVersion;
      if(typeof v!=='string'||!/^\d{4}-\d\d-\d\d$/.test(v)) add(ev,'version');
      else if(!versions.includes(v)) add(ev,'unsupported','warning');
      else {
        ev.version=v;
        if(client) offer=v;
        else {
          selected=v;
          if(offer && v!==offer) add(ev,'fallback','warning',init);
        }
      }
      const caps=params?.capabilities;
      if(!validCaps(caps,client)) add(ev,'capabilities');
      else if(!client) tools=ev.tools=object(caps.tools);
      if(!info(params?.[client?'clientInfo':'serverInfo'])) add(ev,'info');
    }
    function correlate(ev,msg){
      const entries=seen[ev.from==='C'?'S':'C'];
      const ticket=entries.get(msg.id);
      if(!ticket){
        const waiting=[...entries.values()].filter(t=>!t.done);
        const same=waiting.find(t=>String(t.id)===String(msg.id));
        if(same) return add(ev,'id_type','error',same.ev);
        if(seen[ev.from].has(msg.id)) return add(ev,'side','error',seen[ev.from].get(msg.id).ev);
        if(waiting.length) return add(ev,'id_value','error',waiting.length===1?waiting[0].ev:undefined);
        return add(ev,'orphan','incomplete');
      }
      ev.related=ticket.ev.line;
      ev.kind=ticket.ev.kind+'Reply';
      if(ticket.done) return add(ev,'duplicate_reply','error',ticket.done);
      ticket.done=ev;
      if(msg.error){
        if(ticket.ev===init||ticket.ev===discovery) add(ev,'rejected','error',ticket.ev);
        else ev.operationError=true;
        return;
      }
      if(ticket.ev===init){
        answer=ev;
        negotiate(ev,msg.result,false);
      }else if(ticket.ev===discovery && !Array.isArray(msg.result.tools)) add(ev,'list_result');
    }
    function accept(raw,index){
      if(!raw.trim()) return;
      const match=raw.trim().match(/^(C>|S>|client:|server:|stdin:|stdout:|stderr:|->|<-)\s*(.*)$/i);
      const from=!match?'?':/^(c>|client:|stdin:|->)$/i.test(match[1])?'C':/^stderr:$/i.test(match[1])?'E':'S';
      const ev={line:index+1,from,kind:from==='E'?'stderr':'unknown'};
      events.push(ev);
      if(!match) return add(ev,'direction','incomplete');
      if(from==='E') return;
      let msg;
      try {msg=JSON.parse(match[2]);}
      catch{
        if(from==='S'&&!/^[{[]/.test(match[2])){ev.kind='log';return add(ev,'stdout');}
        return add(ev,'json');
      }
      if(!object(msg)||msg.jsonrpc!=='2.0') return add(ev,'rpc');
      const hasId='id' in msg;
      if(hasId && !validId(msg.id)) return add(ev,'bad_id');
      if(hasId) ev.idType=typeof msg.id;
      if(!('method' in msg)){
        ev.kind='response';
        if(!hasId||('error' in msg)===('result' in msg)||'params' in msg||
          ('error' in msg?(!Number.isInteger(msg.error?.code)||typeof msg.error.message!=='string'):!object(msg.result))) return add(ev,'rpc');
        return correlate(ev,msg);
      }
      const m=msg.method;
      if(typeof m!=='string'||!m||'result' in msg||'error' in msg||('params' in msg&&!object(msg.params))) return add(ev,'rpc');
      ev.kind=m==='initialize'?'init':m==='notifications/initialized'?'ready':m==='tools/list'?'list':
        m==='ping'?'ping':m==='tools/call'?'call':hasId?'other':'notice';
      if(['init','ready','list','call'].includes(ev.kind)&&from!=='C') return add(ev,'side');
      if(m.startsWith('notifications/')&&hasId) return add(ev,'notification');
      if(ev.kind==='ready'){
        if(ready) return add(ev,'duplicate_ready','error',ready);
        if(!answer) return add(ev,init?'early_ready':'missing_init',init?'error':'incomplete',init);
        ready=ev;
        return;
      }
      if(!hasId){
        if(!['notice','other'].includes(ev.kind)) add(ev,'bad_id');
        return;
      }
      if(ev.kind==='init'&&init) return add(ev,'duplicate_init','error',init);
      if(seen[from].has(msg.id)) return add(ev,'reused','error',seen[from].get(msg.id).ev);
      seen[from].set(msg.id,{id:msg.id,ev});
      if(ev.kind==='init'){
        init=ev;
        return negotiate(ev,msg.params,true);
      }
      if(ev.kind==='ping') return;
      if(!ready){
        if(!init) add(ev,'missing_init','incomplete');
        else add(ev,'early_call',['call','list'].includes(ev.kind)?'error':'warning',init);
      }
      if(ev.kind==='list'||ev.kind==='call'){
        if(answer&&!tools) add(ev,'no_tools','error',answer);
        if(ev.kind==='list'&&!discovery) discovery=ev;
      }
    }
    lines.forEach(accept);
    // A leading fragment is inconclusive until the same transcript supplies a later start.
    if(init) for(let i=0;i<findings.length;i++){
      const f=findings[i];
      if(f.line<init.line&&['orphan','missing_init'].includes(f.code)){
        const r=rules.order;
        findings[i]={line:f.line,code:'order',level:'error',title:r[z],advice:r[2+z],example:r[4],related:init.line};
      }
    }
    if(!findings.some(f=>f.level==='error')){
      if(!init&&!findings.length) add(events[0],'missing_init','incomplete');
      if(init&&!answer) add(init,'missing_reply','incomplete');
      else if(answer&&!ready) add(answer,'missing_ready','incomplete');
      else if(discovery&&![...seen.C.values()].find(t=>t.ev===discovery)?.done) add(discovery,'missing_list','incomplete');
    }
    const first=['error','incomplete','warning'].map(level=>findings.find(f=>f.level===level)).find(Boolean)||null;
    const report={status:first?.level||'ok',frames:events.length,requested:offer,negotiated:selected,
      tools:answer?tools:undefined,first,findings,steps:events};
    return {events,report};
  }
  return {analyze,versions,fixtures,object,validId,info,limits,rules};
})();
if(typeof module!=='undefined') module.exports=Chive;
