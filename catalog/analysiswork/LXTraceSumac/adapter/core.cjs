'use strict';
const Trace = (() => {
  const messages = {
    size:['Use up to 1 MiB, 10,000 rows, 64 columns, 60 groups and 256 characters per field.','请限制在 1 MiB、10000 行、64 列、60 组以内，每个字段最多 256 个字符。'],
    format:['Provide CSV with a header or a nonempty JSON array of flat records.','请提供含表头的 CSV 或非空的扁平 JSON 对象数组。'],
    columns:['Check quotes, unique nonempty headers and the number of columns.','请检查引号、非空且唯一的表头及各行列数。'],
    mapping:['Choose distinct existing columns for group and value and any optional fields.','请为实验组、数值和所需的可选字段选择不同的已有列。'],
    args:['Check the supplied arguments, types and filter names. Inline data only.','请检查参数、类型和筛选名称。只接受直接传入的数据。'],
    units:['Mixed or unknown units. Select one exact unit to compare.','单位混用或不存在。请选择一个确切的单位再比较。']
  };
  function fail(code) {throw Object.assign(new Error(messages[code][0]),{code});}
  function explain(e,lang) {return (messages[e.code]||messages.format)[Number(lang==='zh-CN')];}
  const record=x=>x!==null && typeof x==='object' && !Array.isArray(x);
  const text=x=>x==null?'':String(x);
  const label=x=>typeof x==='string' && x.trim() && x.length<=256;
  function keys(obj,allowed) {
    if (!record(obj)||Object.keys(obj).some(k=>!allowed.includes(k))) fail('args');
  }
  // Track physical lines even inside quoted fields.
  function csv(input) {
    let cols, cells=[], rows=[], cell='', quoted=false, end=false, line=1, start=1;
    function finish(){
      if (!cells.length && !cell.trim() && !end) {cell='';return;}
      cells.push(cell);
      if(!cols) {
        cols=cells.map(s=>s.trim());
        if(new Set(cols).size!==cols.length||cols.some(s=>!label(s)))fail('columns');
      } else {
        if(cells.length!==cols.length)fail('columns');
        rows.push({row:start,raw:Object.fromEntries(cols.map((k,i)=>[k,cells[i]]))});
      }
      cells=[];cell='';end=false;
    }
    for(let i=0;i<input.length;i++){
      let c=input[i];
      if(c==='\r'||c==='\n'){
        if(c==='\r'&&input[i+1]==='\n'){c+='\n';i++;}
        line++;
        if(quoted)cell+=c;
        else {finish();start=line;}
      }else if(quoted){
        if(c!=='"')cell+=c;
        else if(input[i+1]==='"'){cell+=c;i++;}
        else {quoted=false;end=true;}
      }else if(c===','){
        cells.push(cell);cell='';end=false;
      }else if(end)fail('columns');
      else if(c==='"'){
        if(cell)fail('columns');
        quoted=true;
      }else cell+=c;
      if(cells.length>=64||rows.length>10000||cell.length>256)fail('size');
    }
    if(quoted)fail('columns');
    finish();
    return rows;
  }
  function parse(data){
    if(typeof data!=='string'&&!Array.isArray(data))fail('format');
    let encoded;
    try {encoded=typeof data==='string'?data:JSON.stringify(data);}catch{fail('format');}
    if(encoded.length>1048576||new TextEncoder().encode(encoded).length>1048576)fail('size');
    let rows,format='json';
    if(typeof data==='string'){
      data=data.replace(/^\uFEFF/,'');
      if(/^\s*[\[{]/.test(data)){
        try {data=JSON.parse(data);}catch{fail('format');}
      }else {rows=csv(data);format='csv';}
    }
    if(!rows){
      if(!Array.isArray(data))fail('format');
      if(data.length>10000)fail('size');
      rows=data.map((raw,i)=>({row:i+1,raw}));
    }
    if(!rows.length)fail('format');
    if(rows.length>10000)fail('size');
    const all=new Set();
    for(const {raw} of rows){
      if(!record(raw))fail('format');
      for(const [k,v] of Object.entries(raw)){
        if(!label(k)||v!==null&&!['string','boolean','number'].includes(typeof v))fail('format');
        if(typeof v==='number'&&!Number.isFinite(v))fail('format');
        all.add(k);
        if(text(v).length>256||all.size>64)fail('size');
      }
    }
    if(!all.size)fail('columns');
    return {rows,fields:[...all],format};
  }
  function infer(fields) {
    const options={
      group:['group','model','tool','agent','team','实验组','模型','工具','组'],
      value:['value','latency','latency_ms','duration','duration_ms','throughput','数值','延时','吞吐量'],
      id:['id','sample','sample_id','run','run_id','样本','编号'],
      unit:['unit','units','单位'], time:['time','timestamp','date','时间']
    };
    const index=fields.map(k=>k.toLowerCase());
    return Object.fromEntries(Object.entries(options).map(([k,names])=>{
      const name=names.find(n=>index.includes(n));
      return [k,fields[index.indexOf(name)]||''];
    }));
  }
  const get=(raw,key)=>key&&Object.hasOwn(raw,key)?raw[key]:null;
  function units(ds,key){
    return key?[...new Set(ds.rows.map(r=>text(get(r.raw,key))).filter(v=>v.trim()))]:[];
  }
  // Use the shortest round-trip decimal for each finite input number.
  // 120 places cover 17 significant digits down to 1e-100. Eight ticks
  // per last place allow exact fourths (type 7) and half-IQR increments.
  function ticks(value){
    const [m,e='0']=String(value).split('e');
    const fraction=m.split('.')[1]?.length||0;
    return BigInt(m.replace('.',''))*10n**BigInt(120+Number(e)-fraction)*8n;
  }
  const numberFromTicks=x=>Number(String(x*125n)+'e-123');
  function quartile(values,k){
    const pos=(values.length-1)*k, i=Math.floor(pos/4), rem=BigInt(pos%4);
    return (values[i]*(4n-rem)+values[Math.ceil(pos/4)]*rem)/4n;
  }
  function summarize(name,values,outliers){
    const n=values.length;
    if(!n)return {name,n,low:null,q1:null,median:null,q3:null,high:null,iqr:null,
      lower:null,upper:null,small:false,constant:false,ties:false,outlierCount:0};
    values.sort((a,b)=>a.value-b.value);
    const series=values.map(item=>ticks(item.value));
    const first=quartile(series,1), last=quartile(series,3);
    const spread=last-first, min=first-spread*3n/2n, max=last+spread*3n/2n;
    const [q1,median,q3,iqr,lower,upper]=[first,quartile(series,2),last,spread,min,max].map(numberFromTicks);
    let low,high,ties=false,outlierCount=0;
    for(const [i,item] of values.entries()){
      const x=item.value;
      if(i&&x===values[i-1].value)ties=true;
      if(series[i]<min||series[i]>max){
        outliers.push({...item,side:series[i]<min?'low':'high'});outlierCount++;
      }else{low??=x;high=x;}
    }
    return {name,n,low,q1,median,q3,high,iqr,lower,upper,small:n<5,
      constant:values[0].value===values[n-1].value,ties,outlierCount};
  }
  function compute(ds,{mapping={},groups,unit,sort='median'}={}){
    keys(mapping,['group','value','id','time','unit']);
    const m={...infer(ds.fields),...mapping};
    const fields=Object.values(m).filter(k=>k!=='');
    if(!m.group||!m.value||fields.some(k=>!ds.fields.includes(k))||new Set(fields).size<fields.length)fail('mapping');
    if(!['median','iqr','name','count'].includes(sort)||unit!==undefined&&!label(unit))fail('args');
    if(groups!==undefined&&(!Array.isArray(groups)||!groups.length||groups.length>60||!groups.every(label)))fail('args');
    const available=units(ds,m.unit);
    if(m.unit && (unit===undefined&&available.length>1||unit!==undefined&&!available.includes(unit)))fail('units');
    const target=unit??available[0]??'';
    const bucket=new Map(),outliers=[],issues=[];
    let valid=0,excluded=0,missingIds=0;
    for(const {raw,row} of ds.rows){
      const group=text(get(raw,m.group)), id=text(get(raw,m.id)), time=text(get(raw,m.time));
      const u=text(get(raw,m.unit)), v=get(raw,m.value), str=text(v).trim();
      const issue=reason=>issues.push({row,group,id,reason});
      if(m.unit&&!u.trim()){issue('unit');continue;}
      if(m.unit&&u!==target){excluded++;continue;}
      if(!group.trim()){issue('group');continue;}
      if(groups&&!groups.includes(group)){excluded++;continue;}
      if(!bucket.has(group))bucket.set(group,[]);
      if(bucket.size>60)fail('size');
      if(!str){issue('missing');continue;}
      const value=Number(str);
      if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(str) ||
        !Number.isFinite(value)||Math.abs(value)>1e100 || (value!==0&&Math.abs(value)<1e-100) ||
        (value===0&&/[1-9]/.test(str.split(/e/i)[0]))){issue('number');continue;}
      if(!id.trim())missingIds++;
      bucket.get(group).push({row,group,id,time,value});
      valid++;
    }
    if(groups&&groups.some(k=>!bucket.has(k)))fail('args');
    const list=Array.from(bucket,([name,values])=>summarize(name,values,outliers));
    list.sort((a,b)=>Boolean(b.n)-Boolean(a.n)||
      (sort==='name'?0:sort==='count'?b.n-a.n:a[sort]-b[sort])||a.name.localeCompare(b.name,'en'));
    return {metric:m.value,unit:target,format:ds.format,total:ds.rows.length,valid,excluded,missingIds,
      method:'type-7',multiplier:1.5,groups:list,outliers,issues};
  }
  function analyze(input){
    keys(input,['data','mapping','unit','sort','groups']);
    return compute(parse(input.data),input);
  }
  return {parse,compute,analyze,infer,units,explain};
})();
if(typeof module!=='undefined')module.exports=Trace;
