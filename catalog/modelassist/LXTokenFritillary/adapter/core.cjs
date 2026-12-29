'use strict';

// The same pure functions run in the offline page and the stdio process.
const Fritillary = (() => {
  const LIMIT=4096, MAX_COUNT=1e9, MAX_TIME=Number.MAX_SAFE_INTEGER;
  const integer=(v,max)=>Number.isSafeInteger(v) && v>=0 && v<=max;
  const record=v=>v && typeof v==='object' && !Array.isArray(v);
  function problem(lang, en, zh, row) {
    const cn=lang==='zh-CN';
    const prefix=row ? (cn?'事件 '+row+' · ':'Event '+row+' · ') : '';
    throw new Error(prefix+(cn?zh:en));
  }
  function parse(raw,lang='en') {
    if(typeof raw!=='string'||raw.length>1048576||new TextEncoder().encode(raw).length>1048576)
      problem(lang,'Use a UTF-8 log up to 1 MiB.','请使用不超过 1 MiB 的 UTF-8 日志。');
    const s=raw.trim();
    if(!s)problem(lang,'Paste events or open a log.','请粘贴事件或打开日志。');
    if(/^type\s*,/.test(s)){
      const rows=s.split(/\r?\n/).filter(x=>x.trim());
      if(rows.shift().replace(/\s/g,'')!=='type,ms,tokens')
        problem(lang,'Use the header type,ms,tokens.','请使用表头 type,ms,tokens。');
      if(rows.length>LIMIT)problem(lang,'Limit the log to 4096 events.','最多允许 4096 个事件。');
      return {events:rows.map((line,i)=>{
        const a=line.split(',').map(v=>v.trim());
        if(a.length!==3||!/^\d+$/.test(a[1])||!/^\d*$/.test(a[2]))
          problem(lang,'Check the three CSV fields and integer values.','请检查 CSV 的三个字段及整数格式。',i+1);
        const e={type:a[0],ms:Number(a[1])};
        if(a[2]) e.tokens=Number(a[2]);
        return e;
      })};
    }
    let data;
    try {data=JSON.parse(s);}
    catch {
      const rows=s.split(/\r?\n/).filter(x=>x.trim());
      if(rows.length>LIMIT)problem(lang,'Limit JSON Lines to 4096 events.','JSON Lines 最多允许 4096 个事件。');
      data=rows.map((line,i)=>{
        try{return JSON.parse(line);}
        catch{problem(lang,'Check the JSON syntax or use the CSV template.','请检查 JSON 语法，或使用 CSV 模板。',i+1);}
      });
    }
    if(Array.isArray(data)) return {events:data};
    if(record(data)&&Array.isArray(data.events))return {events:data.events,stallMs:data.stallMs};
    problem(lang,'Supply an event array, JSON Lines or a saved report.','请提供事件数组、JSON Lines 或已保存的报告。');
  }
  function measure(events,stallMs=500,lang='en') {
    const fail=(a,b,i)=>problem(lang,a,b,i);
    if(!Array.isArray(events)||events.length<3||events.length>LIMIT)
      fail('Use 3–4096 events for one request.','单次请求应包含 3–4096 个事件。');
    if(!integer(stallMs,3600000)||!stallMs)
      fail('Set a whole number from 1 to 3600000 ms.','请设置 1 到 3600000 毫秒之间的整数。');
    const normalized=[], arrivals=[];
    let previous=0, total=0, mode, origin;
    for(const [i,e] of events.entries()){
      const row=i+1;
      const type=i===0?'request':i===events.length-1?'end':'delta';
      if(!record(e)||e.type!==type)
        fail('Expected '+type+'. Use request, then delta rows, then end.','应为 '+type+'。请按 request、delta、end 排列。',row);
      if(Object.keys(e).some(k=>!['type','ms','tokens','text','characters'].includes(k)))
        fail('Remove unknown fields. See Input format.','请按输入格式移除未知字段。',row);
      if(!integer(e.ms,MAX_TIME)||e.ms<previous)
        fail('Use nondecreasing, nonnegative integer times in ms.','时间应为非负整数毫秒，并按先后顺序排列。',row);
      previous=e.ms;
      if(i===0)origin=e.ms;
      const count='tokens' in e, chars='characters' in e, text='text' in e;
      if((count&&chars)||(chars&&text)||(text&&(typeof e.text!=='string'||!e.text.isWellFormed())))
        fail('Use valid text or one cumulative counter.','请使用有效文本或一种累计计数。',row);
      if(i===0){
        if((count&&e.tokens!==0)||(chars&&e.characters!==0)||(text&&e.text!==''))
          fail('Start output at zero. Exclude the prompt.','请求的输出从零开始，请排除提示词。',row);
        normalized.push({type,ms:e.ms});
        continue;
      }
      const kind=count?'tokens':chars?'characters':text?'text':null;
      if((type==='delta'&&!kind)||(kind&&mode&&kind!==mode))
        fail('Give every delta a cumulative token count, or use only text deltas.','每条增量都需提供累计 token 数，或全部使用文本增量。',row);
      if(kind)mode=kind;
      let next=total;
      if(kind==='text') {for(const point of e.text) next++;}
      else if(kind) next=e[kind];
      if(!integer(next,MAX_COUNT)||next<total)
        fail('Use nondecreasing integer counts from 0 to 1000000000.','累计数应为 0 至 1000000000 的整数，且不能减少。',row);
      const key=mode==='tokens'?'tokens':'characters';
      normalized.push({type,ms:e.ms,[key]:next});
      if(next>total){
        const ms=e.ms-origin;
        if(arrivals.at(-1)?.ms===ms)arrivals.at(-1).total=next;
        else arrivals.push({ms,total:next});
      }
      total=next;
    }
    if(!total)fail('No output. Include at least one positive increment.','没有输出，请加入至少一次正增量。');
    const first=arrivals[0], last=arrivals.at(-1), durationMs=previous-origin;
    const segments=[];
    let peakRate=null, stallCount=0;
    for(let i=1;i<arrivals.length;i++){
      const a=arrivals[i-1], b=arrivals[i];
      const elapsedMs=b.ms-a.ms,delta=b.total-a.total,rate=1000*delta/elapsedMs;
      const stall=elapsedMs>=stallMs;
      segments.push({startMs:a.ms,endMs:b.ms,elapsedMs,delta,total:b.total,rate,stall});
      peakRate=Math.max(peakRate||0,rate);
      if(stall)stallCount++;
    }
    return {format:'LXTokenFritillary/1',unit:mode==='tokens'?'token':'character',stallMs,
      firstMs:first.ms,firstCount:first.total,total,durationMs,tailMs:durationMs-last.ms,
      meanRate:segments.length?1000*(total-first.total)/(last.ms-first.ms):null,
      peakRate,stallCount,segments,events:normalized};
  }
  function csv(r,lang='en'){
    const cn=lang==='zh-CN';
    const unit=r.unit==='token'?(cn?'token':'tokens'):(cn?'字符':'characters');
    const fields=cn?['区间','开始 (ms)','结束 (ms)','间隔 (ms)','增量','累计','速率 ('+unit+'/s)','停顿','阈值 (ms)']:
      ['Interval','Start (ms)','End (ms)','Gap (ms)','Added','Total','Rate ('+unit+'/s)','Stall','Threshold (ms)'];
    const rows=r.segments.map((s,i)=>[i+1,s.startMs,s.endMs,s.elapsedMs,s.delta,s.total,s.rate,
      cn?(s.stall?'是':'否'):(s.stall?'Yes':'No'),r.stallMs]);
    return [fields,...rows].map(row=>row.join(',')).join('\r\n')+'\r\n';
  }
  return {measure,parse,csv,LIMIT,MAX_COUNT,MAX_TIME};
})();
if(typeof module!=='undefined') module.exports=Fritillary;
