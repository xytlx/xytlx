'use strict';
const Starwort = (() => {
  const MAX = 2147483647;
  const units = {GiB:1073741824,GB:1000000000};
  const num = (minimum,maximum,integer=false) => ({type:integer?'integer':'number',minimum,maximum});
  const obj = properties => ({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
  const bytes = num(1,Number.MAX_SAFE_INTEGER,true);
  const tokens = num(1,MAX,true);
  const sessions = num(1,4096,true);
  const amount = num(0,1000000);
  const pool = {budget:num(1e-12,1000000),fixed:amount,reserve:amount};
  const cpu = obj({...pool,weightPercent:num(0,100),cachePercent:num(0,100)});
  const common = {
    name:{type:'string',minLength:1,maxLength:64,pattern:'^(?!.*[\\u0000-\\u001f\\u007f])(?=.*\\S).+$'},
    unit:{type:'string',enum:['GiB','GB']},...pool,
    weights:{oneOf:[obj({bytes}),obj({size:num(1e-12,1000000)}),
      obj({parameters:bytes,bits:num(0.01,128)})]},
    cache:{oneOf:[obj({bytesPerToken:num(1e-12,Number.MAX_SAFE_INTEGER)}),
      obj({measuredBytes:bytes,tokens,sessions})]},
    context:tokens,sessions,uncertainty:num(0,99)
  };
  function schema(lang) {
    const zh = lang==='zh-CN';
    const item = {oneOf:[
      obj({...common,mode:{type:'string',enum:['cpu','gpu','unified']}}),
      obj({...common,mode:{type:'string',enum:['split']},cpu})
    ],description:zh ?
      'budget 为可用空间，fixed 为固定开销，reserve 为安全预留，三者和 size 均使用 unit。split 主池为 GPU，cpu 中分别给出权重和缓存百分比，其余归 GPU。uncertainty 是权重与缓存的上下浮动百分比。context 为每路词元数。parameters 填实际个数，bits 为有效位宽。measuredBytes 是全部实测会话的缓存总字节。' :
      'budget is free capacity, fixed is overhead, reserve is protected. These and size use unit. In split mode the main pool is GPU. Set CPU shares (%) of weights and cache separately, remainder on GPU. uncertainty is ± percent of weights and cache. context is tokens per session. parameters is a count, bits is effective bits per parameter. measuredBytes is total cache bytes across the measured sessions.'};
    return obj({cases:{type:'array',items:item,minItems:1,maxItems:32}});
  }

  // Validate only known schema branches, never traverse arbitrary properties.
  function check(v,s,path,zh) {
    const fail = (en,cn) => {throw new RangeError(path+' — '+(zh?cn:en))};
    if (s.oneOf) {
      const option=s.oneOf.find(branch=>matchesShape(v,branch) &&
        (!branch.properties.mode || branch.properties.mode.enum.includes(v.mode)));
      if(!option) fail('Check the mode and required fields. Use one input method only.',
        '请检查模式和必填项，每项仅选一种输入方式。');
      return check(v,option,path,zh);
    }
    if(s.type==='object') {
      if(!matchesShape(v,s)) fail('Check required fields and remove extras.','请补全必填项，移除多余字段。');
      for(const key of s.required) check(v[key],s.properties[key],path+'.'+key,zh);
    } else if(s.type==='array') {
      if(!Array.isArray(v)||v.length<s.minItems||v.length>s.maxItems) fail('Use 1–32 cases.','需要 1 至 32 个方案。');
      for(let i=0;i<v.length;i++) check(v[i],s.items,path+'['+i+']',zh);
    } else if(s.type==='string') {
      if(typeof v!=='string'||(s.enum?!s.enum.includes(v):
        !v.trim()||[...v].length>s.maxLength||/[\u0000-\u001f\u007f\u2028\u2029]/.test(v)))
        fail(s.enum?s.enum.join(' / '):'Enter a single-line name (1–64 characters).',
          s.enum?s.enum.join(' / '):'请输入单行名称（1 至 64 个字符）。');
    } else if(!Number.isFinite(v)||v<s.minimum||v>s.maximum||
       (s.type==='integer'&&!Number.isSafeInteger(v))) {
      const limits=s.minimum+' – '+s.maximum;
      fail((s.type==='integer'?'Integer ':'Number ')+limits,(s.type==='integer'?'整数 ':'数值 ')+limits);
    }
  }
  function matchesShape(v,s) {
    return v!==null && typeof v==='object' && !Array.isArray(v) &&
      Object.keys(v).length===s.required.length && s.required.every(k=>Object.hasOwn(v,k));
  }

  // Exact rational arithmetic on the decimal representation of accepted JS numbers.
  // The only downward rounding is the final per-session token limit.
  function q(value) {
    const [m,e='0']=String(value).split('e');
    const places=(m.split('.')[1]||'').length-Number(e);
    return [BigInt(m.replace('.',''))*10n**BigInt(Math.max(0,-places)),
      10n**BigInt(Math.max(0,places))];
  }
  const add=([a,b],[c,d])=>[a*d+c*b,b*d];
  const sub=([a,b],[c,d])=>[a*d-c*b,b*d];
  const mul=([a,b],[c,d])=>[a*c,b*d];
  const div=([a,b],[c,d])=>[a*d,b*c];
  function number([n,d]) {
    // Handle long decimal denominators without overflowing the intermediate Number.
    const a=String(n<0n?-n:n), b=String(d);
    if(a.length<300 && b.length<300) return Number(n)/Number(d);
    return (n<0n?-1:1)*Number(a.slice(0,16))/Number(b.slice(0,16))*
      10**(Math.max(0,a.length-16)-Math.max(0,b.length-16));
  }
  function limit(room,rate) {
    if(room[0]<0n) return 0;
    if(rate[0]===0n) return MAX;
    const [n,d]=div(room,rate);
    return Number(n/d>BigInt(MAX)?BigInt(MAX):n/d);
  }
  function evaluate(c) {
    const w=c.weights,k=c.cache,unit=q(units[c.unit]);
    const weights=w.bytes!==undefined?q(w.bytes):w.size!==undefined?mul(q(w.size),unit):
      div(mul(q(w.parameters),q(w.bits)),q(8));
    const cache=k.bytesPerToken!==undefined?q(k.bytesPerToken):
      div(q(k.measuredBytes),mul(q(k.tokens),q(k.sessions)));
    const rate=mul(cache,q(c.sessions)), delta=div(q(c.uncertainty),q(100));
    function calculate(pool,p,ws,ks) {
      const budget=mul(q(p.budget),unit), fixed=mul(q(p.fixed),unit), reserve=mul(q(p.reserve),unit);
      function at(scale) {
        const weight=mul(mul(weights,ws),scale), perToken=mul(mul(rate,ks),scale);
        const kv=mul(perToken,q(c.context)),used=add(add(weight,kv),fixed),planned=add(used,reserve);
        const remaining=number(sub(budget,planned));
        const room=sub(sub(sub(budget,reserve),fixed),weight);
        return {weightBytes:number(weight),cacheBytes:number(kv),usedBytes:number(used),
          plannedBytes:number(planned),remainingBytes:remaining,shortfallBytes:Math.max(0,-remaining),
          maxContext:limit(room,perToken)};
      }
      return {pool,budgetBytes:number(budget),fixedBytes:number(fixed),reserveBytes:number(reserve),
        nominal:at(q(1)),low:at(sub(q(1),delta)),high:at(add(q(1),delta))};
    }
    const pools=[];
    if(c.mode==='split') {
      const ws=div(q(c.cpu.weightPercent),q(100)),ks=div(q(c.cpu.cachePercent),q(100));
      pools.push(calculate('gpu',c,sub(q(1),ws),sub(q(1),ks)),calculate('cpu',c.cpu,ws,ks));
    } else pools.push(calculate(c.mode,c,q(1),q(1)));
    const min=(level,key)=>Math.min(...pools.map(p=>p[level][key]));
    const remainingBytes=min('nominal','remainingBytes');
    const remainingLowBytes=min('high','remainingBytes'), remainingHighBytes=min('low','remainingBytes');
    const status=remainingHighBytes<0?'over':remainingLowBytes<0?'uncertain':
      remainingBytes===0?'edge':'within';
    return {name:c.name,mode:c.mode,unit:c.unit,context:c.context,sessions:c.sessions,
      weightBytes:number(weights),bytesPerToken:number(cache),pools,
      limitingPool:pools.find(p=>p.nominal.remainingBytes===remainingBytes).pool,
      status,remainingBytes,remainingLowBytes,remainingHighBytes,
      maxContext:min('nominal','maxContext'),maxContextLow:min('high','maxContext'),
      maxContextHigh:min('low','maxContext')};
  }
  function compare(input,lang='en') {
    check(input,schema(lang),'input',lang==='zh-CN');
    return {results:input.cases.map(evaluate),assumptions:lang==='zh-CN'?[
      '权重只计一次。每路缓存随上下文线性增长，各路等长，不共享缓存。1 GiB = 1073741824 B，1 GB = 1000000000 B。',
      '浮动比例同时作用于权重和缓存。固定开销与预留不变。余量取各池最小值，最大上下文按每路向下取整，上限 2147483647。',
      '仅为预算估算，不探测设备。未计入的峰值、分配策略和模型上限可能改变结果。'
    ]:[
      'Weights are shared once. Cache grows linearly across equal, independent sessions. 1 GiB = 1073741824 B and 1 GB = 1000000000 B.',
      'Uncertainty scales weights and cache together. Fixed costs and reserve stay constant. Margins use the smallest pool balance. Per-session limits round down and cap at 2147483647.',
      'Budget estimate only. No device probing. Unspecified peaks, allocation policies and model limits can change outcomes.'
    ]};
  }
  return {compare,schema,units,MAX};
})();
if(typeof module!=='undefined') module.exports=Starwort;
