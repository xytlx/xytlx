'use strict';
const Truss = (() => {
  const MAX = 1048576;
  const encoder = new TextEncoder();
  const bytes = value => encoder.encode(JSON.stringify(value)).length;
  const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const text = x => typeof x === 'string' && x.length <= 128 && x.trim() && !/[\u0000-\u001f]/.test(x);
  const only = (x,keys) => object(x) && Object.keys(x).every(k=>keys.includes(k));
  const num = (n,limit) => Number.isSafeInteger(n) && n>=0 && n<=limit;
  const messages = {
    json:['Invalid JSON. Check quotes and commas.','JSON 格式错误。请检查引号和逗号。'],
    size:['Use at most 1 MiB, 48 levels and 2,000 entries per side.','请控制在 1 MiB、48 层以内，每侧最多 2,000 项。'],
    shape:['Provide 1–32 uniquely named sources with reported and visible lists.','请提供 1 至 32 个名称唯一的来源，各含上报和可见清单。'],
    list:['Use an array, tools or result.tools. Reported entries must be objects.','请使用数组、tools 或 result.tools。上报项必须是对象。'],
    page:['More pages remain. Combine all pages into one array first.','清单还有下一页。请先将所有页合并为一个数组。'],
    tool:['Check names (1–128 characters), description strings and schema objects.','请检查名称（1 至 128 个字符）、字符串描述和模式对象。'],
    settings:['Use whole numbers for budget (0–1000000000) and keep (0–1048576 or null).','字节上限须为 0 至 1000000000 的整数，保留长度为 0 至 1048576 的整数或 null。'],
    order:['List each source name exactly once in order.','请在 order 中列出全部来源名，每个恰好一次。'],
    number:['Use finite numbers within safe integer precision.','请使用有限数，整数须在安全精度以内。']
  };
  function check(ok,code,at='') {
    if (!ok) throw Object.assign(new Error(code),{code,at});
  }
  function explain(err,lang) {
    const msg = Object.hasOwn(messages, err.code) ? messages[err.code] : messages.json;
    return (err.at ? err.at+' · ' : '') + msg[lang==='zh-CN'?1:0];
  }
  function depth(x,d=0) {
    check(d<=48,'size');
    if (typeof x==='number') check(Number.isFinite(x) && (!Number.isInteger(x)||Number.isSafeInteger(x)),'number');
    if (x && typeof x==='object') for (const v of Object.values(x)) depth(v,d+1);
  }
  function parse(s) {
    check(typeof s==='string' && encoder.encode(s).length<=MAX,'size');
    let data;
    try { data=JSON.parse(s.replace(/^\uFEFF/,'')); } catch { check(false,'json'); }
    depth(data);
    return data;
  }
  const shortName=Symbol();
  function list(data,visible,at) {
    const page = object(data) && Object.hasOwn(data,'result') ? data.result : data;
    check(!object(page) || page.nextCursor==null,'page',at);
    const entries=Array.isArray(page)?page:page?.tools;
    check(Array.isArray(entries),'list',at);
    return entries.map((entry,i)=>{
      const row=at+'['+i+']';
      if (visible && typeof entry==='string') {
        check(text(entry),'tool',row);
        return {name:entry, [shortName]:true};
      }
      check(object(entry),'list',row);
      check(text(entry.name) && (!('description' in entry)||typeof entry.description==='string')
        && ['inputSchema','outputSchema'].every(k=>!(k in entry)||object(entry[k])),'tool',row);
      return entry;
    });
  }

  // Structural, not semantic, equality. Cap the list of paths, never the change flag.
  function changes(a,b) {
    const paths=[];
    function walk(x,y,path) {
      if (paths.length>=13 || x===y) return;
      if ((object(x)&&object(y)) || (Array.isArray(x)&&Array.isArray(y))) {
        const keys = new Set([...Object.keys(x),...Object.keys(y)]);
        for (const key of keys) {
          const next=path+'/'+key.replaceAll('~','~0').replaceAll('/','~1');
          if (Object.hasOwn(x,key)&&Object.hasOwn(y,key)) walk(x[key],y[key],next);
          else paths.push(next);
          if (paths.length>=13) break;
        }
      } else paths.push(path);
    }
    for(const k of ['inputSchema','outputSchema']) walk(a[k],b[k],'/'+k);
    return paths;
  }
  function audit(data) {
    depth(data);
    check(only(data,['sources','budget','keep','order']) && Array.isArray(data.sources)
      && data.sources.length>=1 && data.sources.length<=32,'shape');
    check(bytes(data)<=MAX,'size');
    const {sources,budget=64000,keep=null}=data;
    check(num(budget,1e9) && (keep===null||num(keep,MAX)),'settings');
    const index=new Map(), owners=new Map();
    let countA=0,countB=0;
    sources.forEach((s,i)=>{
      const at='sources['+i+']';
      check(only(s,['name','reported','visible']) && text(s.name) && !index.has(s.name),'shape',at);
      const a=list(s.reported,false,at+'.reported'), b=list(s.visible,true,at+'.visible');
      countA+=a.length;
      countB+=b.length;
      check(countA<=2000 && countB<=2000,'size');
      const groups=new Map(), pairs=[];
      for (const [side,items] of [['a',a],['b',b]]) {
        items.forEach((t,j)=>{
          if (!owners.has(t.name)) owners.set(t.name,new Set());
          owners.get(t.name).add(s.name);
          if (!groups.has(t.name)) groups.set(t.name,{a:0,b:0,items:[]});
          const group=groups.get(t.name);
          const slot=group[side]++;
          if (!group.items[slot]) {
            group.items[slot]={name:t.name,occurrence:slot+1};
            pairs.push(group.items[slot]);
          }
          Object.assign(group.items[slot],{[side]:t,[side+'Index']:j});
        });
      }
      index.set(s.name,{a,b,pairs,groups});
    });
    const {order=[...index.keys()]}=data;
    check(Array.isArray(order)&&order.length===index.size&&new Set(order).size===index.size
      && order.every(k=>index.has(k)),'order');
    const summary={reported:countA,visible:countB,missing:0,added:0,changed:0,unknown:0,same:0,
      sharedNames:[...owners.values()].filter(o=>o.size>1).length,duplicateGroups:0,
      bytes:0,simBytes:0,fit:0,over:0};
    const rows=[], totals=[];
    let firstOver=null;
    for (const source of order) {
      const {a,b,pairs,groups}=index.get(source);
      const total={source,reported:a.length,visible:b.length,bytes:0,simBytes:0,
        start:summary.simBytes,missing:0,over:0};
      for (const pair of pairs) {
        const {name,occurrence,a:left,b:right}=pair;
        const group=groups.get(name);
        const duplicate=group.a>1 || group.b>1;
        if (duplicate && occurrence===1) summary.duplicateGroups++;
        const comparable=left?.inputSchema && right?.inputSchema;
        const paths=comparable?changes(left,right):[];
        const status=!left?'added':!right?'missing':!comparable?'unknown':paths.length?'changed':'same';
        summary[status]++;
        if(status==='missing') total.missing++;
        const row={source,name,occurrence,duplicate,shared:owners.get(name).size>1,status,
          reportedIndex:pair.aIndex??null,visibleIndex:pair.bIndex??null,
          descriptionChanged:left&&right&&'description' in right?left.description!==right.description:null,
          changes:paths.slice(0,12),moreChanges:paths.length>12,
          bytes:null,visibleBytes:right?(right[shortName]?null:bytes(right)):null,
          simBytes:null,start:null,end:null,fits:null};
        if (left) {
          row.bytes=bytes(left);
          row.simBytes=keep!==null && typeof left.description==='string'
            ? bytes({...left,description:Array.from(left.description).slice(0,keep).join('')}) : row.bytes;
          summary.bytes+=row.bytes;
          total.bytes+=row.bytes;
          total.simBytes+=row.simBytes;
          row.start=summary.simBytes;
          row.end=summary.simBytes+=row.simBytes;
          row.fits=row.end<=budget;
          if (row.fits) summary.fit++;
          else {
            total.over++;
            summary.over++;
            if (!firstOver) firstOver={source,name,occurrence,end:row.end};
          }
        }
        rows.push(row);
      }
      totals.push({...total,end:summary.simBytes});
    }
    return {method:'compact-json-utf8-prefix-v1',budget,keep,order,summary,sources:totals,rows,firstOver,cause:null};
  }
  return {MAX,parse,audit,explain,object,bytes,list};
})();
if (typeof module!=='undefined') module.exports=Truss;
