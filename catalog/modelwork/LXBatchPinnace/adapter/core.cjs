'use strict';
const Batch = (() => {
  const enc = new TextEncoder();
  const messages = {
    empty:['No data rows. Choose a populated CSV or JSONL file.','没有数据行。请选择有内容的 CSV 或 JSONL。'],
    header:['Use unique, nonempty CSV headers.','请使用非空且不重复的 CSV 表头。'],
    quote:['Check the CSV quotes on this line.','请检查这一行的 CSV 引号。'],
    width:['Field count differs from the CSV header.','这一行的字段数与 CSV 表头不符。'],
    json:['Expected a JSON object with unique keys and safe numbers.','请使用键名唯一、数值在安全范围内的 JSON 对象。'],
    field:['Choose an existing text field and ID field or generate IDs.','请选择有效的文本字段和编号字段，或自动编号。'],
    prompt:['Missing or blank prompt. Supply text for this row.','提示词缺失或为空。请补全这一行的文本。'],
    id:['Use a nonempty ID (up to 128 characters), without spaces or controls.','编号须为 1 至 128 个字符，不得含空白或控制字符。'],
    duplicate:['Duplicate ID. Check the indicated lines or generate IDs.','编号重复。请检查所列行，或选择自动编号。'],
    model:['Enter a model name without whitespace.','请填写不含空白的模型名。'],
    endpoint:['Choose chat or responses.','请选择 chat 或 responses。'],
    caps:['Use 1–50,000 requests and 1–200,000,000 bytes per part.','每份限 1–50,000 条请求、1–200,000,000 字节。'],
    large:['One request exceeds the byte limit. Raise it or shorten the prompt.','单条请求超出字节上限。请提高上限或缩短提示词。'],
    map:['Invalid map. Choose the original map.json from the request pack.','映射无效。请选择请求包中的原始 map.json。'],
    selection:['Select one or more unique failed IDs only.','请只选择一项或多项唯一匹配的失败编号。'],
    input:['Use a UTF-8 CSV or JSONL file.','请选择 UTF-8 编码的 CSV 或 JSONL 文件。'],
    io:['Check file access and use a new output directory.','请检查读写权限，并使用新的输出目录。'],
    args:['Invalid arguments. See --help.','参数错误。请查看 --help。'],
    limit:['Too much data for one run. Use smaller files.','本次数据过大。请分成多个较小的文件。']
  };
  function fail(code,line) {
    throw Object.assign(new Error(code),{code,line});
  }
  function message(e,lang) {
    const zh=lang==='zh-CN';
    return (e.line ? (zh?'行 ':'Line ')+e.line+' · ':'')+
      (Object.hasOwn(messages,e.code)?messages[e.code]:messages.io)[+zh];
  }
  const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
  function readObject(s) {
    // JSON.parse rejects syntax errors but silently overwrites duplicate object members.
    const stack=[];
    for(const t of s.matchAll(/"(?:[^"\\]|\\.)*"(\s*:)?|[{}[\]]/g)) {
      const k=t[0][0];
      if(k==='{'||k==='[') {
        if(stack.length>64) fail('json');
        stack.push(new Set());
      } else if(k==='}'||k===']') stack.pop();
      else if(t[1]) {
        const key=JSON.parse(t[0].slice(0,-t[1].length)), seen=stack.at(-1);
        if(!seen||seen.has(key)) fail('json');
        seen.add(key);
      }
    }
    const v=JSON.parse(s,(_,x)=>{
      if(typeof x==='number' && (!Number.isFinite(x) || Math.abs(x)>Number.MAX_SAFE_INTEGER)) fail('json');
      return x;
    });
    if(!object(v)) fail('json');
    return v;
  }
  function csv(s) {
    let fields, record=[],cell='',quoted=false,closed=false,line=1,start=1;
    const rows=[];
    function end() {
      record.push(cell);
      if(!fields) {
        if(record.some(x=>!x.trim())||new Set(record).size!==record.length) fail('header',start);
        fields=record;
      } else {
        if(record.length!==fields.length) fail('width',start);
        rows.push({line:start,source:Object.fromEntries(fields.map((f,i)=>[f,record[i]]))});
      }
      record=[];cell='';closed=false;
    }
    for(let i=0;i<s.length;i++) {
      const ch=s[i];
      if(ch==='\r'||ch==='\n') {
        const nl=ch==='\r'&&s[i+1]==='\n'?(i++,'\r\n'):ch;
        if(quoted) cell+=nl;
        else {if(record.length||cell||closed) end(); start=line+1;}
        line++; continue;
      }
      if(quoted) {
        if(ch!=='"') cell+=ch;
        else if(s[i+1]==='"'){cell+='"';i++;}
        else {quoted=false;closed=true;}
      } else if(ch===','){record.push(cell);cell='';closed=false;}
      else if(closed) fail('quote',line);
      else if(ch==='"'){if(cell) fail('quote',line);quoted=true;}
      else cell+=ch;
    }
    if(quoted) fail('quote',start);
    if(record.length||cell||closed) end();
    return {fields,rows};
  }
  function parse(text,format) {
    const s=text.replace(/^\ufeff/,'');
    let out;
    if(format==='csv') out=csv(s);
    else if(format==='jsonl') {
      const keys=new Set(), rows=[];
      s.split(/\r\n?|\n/).forEach((raw,i)=>{
        if(!raw.trim()) return;
        let source;
        try {source=readObject(raw);} catch {fail('json',i+1);}
        for(const key of Object.keys(source)) keys.add(key);
        rows.push({source,line:i+1});
      });
      out={fields:[...keys],rows};
    } else fail('input');
    if(!out.rows.length) fail('empty');
    return out;
  }
  const validId=x=>typeof x==='string'&& x.length>0 && x.length<=128 && !/[\s\x00-\x1f\x7f-\x9f]|\p{Cs}/u.test(x);
  function prepare(raw,settings,original=false) {
    const {id='',text,model,endpoint='chat',limit=50000,bytes=200000000}=settings;
    const options={id,text,model,endpoint,limit,bytes};
    if(typeof model!=='string'||!model||/[\s\x00-\x1f\x7f]/.test(model)) fail('model');
    if(!['chat','responses'].includes(endpoint)) fail('endpoint');
    if(!Number.isInteger(limit)||!Number.isInteger(bytes)||limit<1||bytes<1||limit>50000||bytes>200000000) fail('caps');
    if(!raw.fields.includes(text)||!text||(id!==''&&!raw.fields.includes(id))) fail('field');
    const seen=new Map(),parts=[],rows=[], map={schema:'pinnace/1',options,rows:[]};
    let part,total=0;
    for(const [i,r] of raw.rows.entries()) {
      const {source,line}=r;
      const index=original?r.index:i+1;
      if(!Number.isSafeInteger(index)||index<1||!Number.isSafeInteger(line)||line<1||
        (i&&(rows.at(-1).index>=index||rows.at(-1).line>=line))) fail('map');
      const key=id?(Object.hasOwn(source,id)?source[id]:null):'row-'+String(index).padStart(6,'0');
      const custom_id=Number.isSafeInteger(key)?String(key):key;
      if(!validId(custom_id)) fail('id',line);
      if(seen.has(custom_id)) fail('duplicate',seen.get(custom_id)+', '+line);
      seen.set(custom_id,line);
      const value=source[text];
      if(!Object.hasOwn(source,text)||typeof value!=='string'||!value.trim()) fail('prompt',line);
      const request={custom_id,method:'POST',url:endpoint==='chat'?'/v1/chat/completions':'/v1/responses',
        body:endpoint==='chat'?{model,messages:[{role:'user',content:value}]}:{model,input:value}};
      const data=JSON.stringify(request)+'\n',size=enc.encode(data).length;
      if(size>bytes) fail('large',line);
      if(!part||part.count===limit||part.bytes+size>bytes) {
        part={count:0,bytes:0,data:''};parts.push(part);
      }
      part.count++;part.bytes+=size;part.data+=data;total+=size;
      const entry={line,index,id:custom_id,source,part:parts.length};
      map.rows.push(entry);
      rows.push({...entry,request,bytes:size});
    }
    if(!rows.length) fail('empty');
    return {options,rows,map,parts,total};
  }
  function restore(s) {
    try {
      const m=readObject(s.replace(/^\ufeff/,''));
      if(m.schema!=='pinnace/1'||!Array.isArray(m.rows)||!object(m.options)) fail('map');
      if(!['id','text','model','endpoint','limit','bytes'].every(k=>Object.hasOwn(m.options,k))) fail('map');
      const fields=Object.keys(m.rows[0].source);
      const b=prepare({fields,rows:m.rows},m.options,true);
      if(m.rows.some((r,i)=>r.id!==b.rows[i].id||r.part!==b.rows[i].part||!object(r.source))) fail('map');
      return b;
    } catch {fail('map');}
  }
  function pack(b,retry=false) {
    const files={[retry?'retry-map.json':'map.json']:JSON.stringify(b.map)+'\n'};
    b.parts.forEach((p,i)=>{files[(retry?'retry-':'requests-')+String(i+1).padStart(3,'0')+'.jsonl']=p.data;});
    return files;
  }
  function classify(x) {
    const r=x.response, err=x.error;
    if(err!=null) {
      if(!object(err)||r!=null) return;
      const reason=[err.message,err.code].find(t=>typeof t==='string'&&t.trim());
      if(!reason) return;
      return ['failed',reason];
    }
    if(!object(r)||!Number.isInteger(r.status_code)||r.status_code<100||r.status_code>599) return;
    const body=r.body;
    if(r.status_code<200||r.status_code>=300) return ['failed',typeof body?.error?.message==='string'?body.error.message:'HTTP '+r.status_code];
    if(!object(body)) return;
    if(body.error||['failed','incomplete','cancelled'].includes(body.status)) {
      const reason=[body.error?.message,body.incomplete_details?.reason,body.status].find(t=>typeof t==='string'&&t.trim());
      return ['failed',reason||JSON.stringify(body.error)];
    }
    let value=body.choices?.[0]?.message?.content??body.output_text;
    if(value==null&&Array.isArray(body.output)) {
      const chunks=body.output.flatMap(o=>Array.isArray(o?.content)?o.content:[]).filter(c=>typeof c?.text==='string');
      if(chunks.length) value=chunks.map(c=>c.text).join('\n');
    }
    return ['success',typeof value==='string'?value:JSON.stringify(body)];
  }
  function match(batch,files) {
    const groups=new Map(),invalid=[],unknown=[],duplicates=[];
    const keys=new Set(batch.rows.map(r=>r.id));
    files.forEach((s,f)=>s.replace(/^\ufeff/,'').split(/\r\n?|\n/).forEach((raw,i)=>{
      if(!raw.trim()) return;
      const pos={file:f+1,line:i+1};
      let result;
      try {result=readObject(raw);} catch {invalid.push({...pos,reason:'json'});return;}
      const id=result.custom_id;
      if(!validId(id)){invalid.push({...pos,reason:'custom_id'});return;}
      const summary=classify(result);
      if(!summary) invalid.push({...pos,id,reason:'response'});
      if(!groups.has(id)) groups.set(id,[]);
      groups.get(id).push({...pos,result,summary});
    }));
    for(const [id,hits] of groups) {
      const info={id,hits};
      if(!keys.has(id)) unknown.push(info);
      if(hits.length>1) duplicates.push(info);
    }
    const missing=[];
    const rows=batch.rows.map(({line,id,source,index,part})=>{
      const hits=groups.get(id)||[];
      const [status,value]=hits.length>1?['duplicate','']:hits[0]?.summary||['missing',''];
      if(status==='missing') missing.push(id);
      return {line,index,id,part,source,status,value,results:hits.map(({result,file,line})=>({file,line,result}))};
    });
    return {rows,missing,invalid,unknown,duplicates};
  }
  function retry(b,m,ids) {
    const selected=new Set(ids);
    const allowed=new Set(m.rows.filter(r=>r.status==='failed').map(r=>r.id));
    const rows=b.rows.filter(r=>selected.has(r.id)&&allowed.has(r.id));
    if(!rows.length||rows.length!==ids.length||selected.size!==ids.length) fail('selection');
    return prepare({fields:Object.keys(rows[0].source),rows},b.options,true);
  }
  function cell(x) {
    let s=typeof x==='string'?x:JSON.stringify(x)??'';
    if(/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(s)) s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  }
  function reports({rows,...issues}) {
    const keys=new Set();
    for(const r of rows) for(const k of Object.keys(r.source)) keys.add(k);
    if(keys.size*rows.length>5000000) fail('limit');
    const fields=[...keys];
    const table=[['custom_id','source_line','status','value',...fields.map(k=>'source.'+k)].map(cell).join(',')];
    for(const r of rows) table.push([r.id,r.line,r.status,r.value,...fields.map(k=>Object.hasOwn(r.source,k)?r.source[k]:'')].map(cell).join(','));
    return {'joined.jsonl':rows.map(r=>JSON.stringify(r)).join('\n')+'\n',
      'joined.csv':'\ufeff'+table.join('\r\n')+'\r\n','issues.json':JSON.stringify(issues,null,2)+'\n'};
  }
  return {parse,prepare,restore,pack,match,retry,reports,fail,message};
})();
if(typeof module!=='undefined') module.exports=Batch;
