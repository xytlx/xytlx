'use strict';
// Shared with the single-file edition. Event and rule positions are one-based.
const Sprig = (() => {
  const limit = 1048576;
  const own = (o,k)=>o != null && Object.hasOwn(o,k);
  const object = o=>o !== null && typeof o === 'object' && !Array.isArray(o);
  const keys = (o,list)=>object(o) && Object.keys(o).every(k=>list.includes(k));
  const label = s=>typeof s === 'string' && !!s.trim() && s.length<=100 && !/[\u0000-\u001f]/.test(s);
  function demand(ok,reason='shape'){
    if(!ok) throw new Error(reason);
  }
  function parse(text){
    demand(new TextEncoder().encode(text).length<=limit,'limit');
    try { return JSON.parse(text.replace(/^\uFEFF/,'')); }
    catch { throw new Error('syntax'); }
  }
  function validate(data){
    let nodes=0;
    function inspect(o,depth){
      demand(depth<=20 && ++nodes<=65000,'limit');
      if(typeof o === 'number') demand(Number.isFinite(o) && Math.abs(o)<=Number.MAX_SAFE_INTEGER,'number');
      if(o && typeof o === 'object') for(const v of Object.values(o)) inspect(v,depth+1);
    }
    inspect(data,0);
    demand(keys(data,['name','cases','baseline','candidate']) && (!own(data,'name')||label(data.name))
      && Array.isArray(data.cases) && object(data.baseline) && object(data.candidate));
    demand(data.cases.length<=100 && new TextEncoder().encode(JSON.stringify(data)).length<=limit,'limit');
    const ids=new Set();
    for(const c of data.cases){
      demand(keys(c,['id','title','rules']) && label(c.id) && (!own(c,'title')||label(c.title)) && Array.isArray(c.rules));
      demand(!ids.has(c.id),'duplicate');
      demand(c.rules.length<=32,'limit');
      ids.add(c.id);
    }
    for(const runs of [data.baseline,data.candidate]){
      demand(Object.keys(runs).length<=100,'limit');
      for(const [id,events] of Object.entries(runs)){
        demand(label(id) && Array.isArray(events),'event');
        demand(events.length<=500,'limit');
        for(const e of events){
          demand(keys(e,['tool','args','status']) && label(e.tool)
            && (!own(e,'args')||object(e.args)) && (!own(e,'status')||label(e.status)),'event');
        }
      }
    }
    return ids;
  }
  function valid(r){
    if(!object(r)) return false;
    if(r.kind==='order') return keys(r,['kind','tools']) && Array.isArray(r.tools) &&
        r.tools.length>=2 && r.tools.length<=32 && r.tools.every(label);
    if(!label(r.tool)) return false;
    switch(r.kind){
      case 'require':case 'forbid': return keys(r,['kind','tool']);
      case 'status': return keys(r,['kind','tool','status']) && label(r.status);
      case 'count': return keys(r,['kind','tool','min','max']) &&
        Number.isSafeInteger(r.min) && r.min>=0 && Number.isSafeInteger(r.max) && r.max>=r.min;
      case 'arg': return keys(r,['kind','tool','path','value','tolerance']) &&
        label(r.path) && r.path.split('.').every(label) &&
        (r.value===null || ['string','number','boolean'].includes(typeof r.value)) &&
        (!own(r,'tolerance') || (typeof r.value==='number' && Number.isFinite(r.tolerance) && r.tolerance>=0));
      default: return false;
    }
  }
  function match(value,r){
    if(value===r.value) return true;
    if(!r.tolerance || typeof value!=='number') return false;
    // Align the parsed numbers' canonical decimal strings before subtracting.
    const parts=[value,r.value,r.tolerance].map(n=>{
      const [mantissa,exp='0']=String(n).split('e');
      const [integer,fraction='']=mantissa.split('.');
      return [BigInt(integer+fraction),Number(exp)-fraction.length];
    });
    const scale=Math.min(...parts.map(p=>p[1]));
    const [a,b,t]=parts.map(([v,e])=>v*10n**BigInt(e-scale));
    return a>=b?a-b<=t:b-a<=t;
  }
  function inspectRule(r,rule,events){
    const end=events.length+1;
    const result=(state,reason,index,actual)=>({rule,state,reason,index,actual});
    const fail=(reason,index,actual)=>result('fail',reason,index,actual);
    const pass=actual=>result('pass','matched',null,actual);
    let hits=0, unknown;
    for(const [offset,e] of events.entries()){
      const i=offset+1;
      if(r.kind==='order'){
        if(e.tool===r.tools[hits] && ++hits===r.tools.length) return pass(hits);
        continue;
      }
      if(e.tool!==r.tool) continue;
      hits++;
      if(r.kind==='forbid') return fail('forbidden',i,e.tool);
      if(r.kind==='count' && hits>r.max) return fail('tooMany',i,hits);
      if(r.kind==='status'){
        if(!own(e,'status')) unknown ??= result('missing','noStatus',i,null);
        else if(e.status!==r.status) return fail('wrongStatus',i,e.status);
      }
      if(r.kind==='arg'){
        if(!own(e,'args')){
          unknown ??= result('missing','noArgs',i,null);
          continue;
        }
        let v=e.args;
        for(const k of r.path.split('.')){
          if(!(object(v)||Array.isArray(v)) || !own(v,k) || (Array.isArray(v)&&!/^(0|[1-9]\d*)$/.test(k)))
            return fail('noField',i,null);
          v=v[k];
        }
        if(!match(v,r)){
          const complex=v!==null && typeof v==='object';
          const clipped=typeof v==='string' && v.length>256;
          return {...fail('wrongArg',i,complex?null:clipped?v.slice(0,256):v),
            ...(complex?{actualType:Array.isArray(v)?'array':'object'}:{}),...(clipped?{truncated:true}:{})};
        }
      }
    }
    if(r.kind==='order') return fail('sequence',end,hits);
    if(r.kind==='count') return hits<r.min?fail('tooFew',end,hits):pass(hits);
    if(r.kind!=='forbid' && !hits) return fail('required',end,0);
    return unknown || pass(hits);
  }
  function run(c,runs,bad){
    const available=own(runs,c.id);
    const events=available?runs[c.id]:[];
    const base={available,total:events.length,checks:[],first:null,context:[]};
    if(bad) return {...base,state:'invalid',badRule:bad};
    if(!available) return {...base,state:'missing'};
    const checks=c.rules.map((rule,i)=>inspectRule(rule,i+1,events));
    const earliest=state=>checks.filter(x=>x.state===state).sort((a,b)=>a.index-b.index)[0];
    const first=earliest('fail') || earliest('missing') || null;
    const start=first?Math.max(0,first.index-2):0;
    const context=first?events.slice(start,first.index+1).map((e,i)=>({index:start+i+1,tool:e.tool,status:e.status??null})):[];
    return {...base,checks,first,context,state:first?.state||'pass'};
  }
  function evaluate(data){
    const ids=validate(data);
    const summary={total:ids.size,baseline:0,candidate:0,regression:0,improved:0,missing:0,invalid:0,stable:0,persistent:0};
    const cases=data.cases.map(c=>{
      const bad=c.rules.length?c.rules.findIndex(r=>!valid(r))+1:1;
      const baseline=run(c,data.baseline,bad),candidate=run(c,data.candidate,bad);
      const a=baseline.state,b=candidate.state;
      const change=bad?'invalid':a==='missing'||b==='missing'?'missing':
        a===b?(a==='pass'?'stable':'persistent'):a==='pass'?'regression':'improved';
      if(a==='pass') summary.baseline++;
      if(b==='pass') summary.candidate++;
      summary[change]++;
      return {id:c.id,title:c.title??c.id,rules:c.rules,baseline,candidate,change};
    });
    const extra=batch=>Object.keys(batch).filter(id=>!ids.has(id));
    return {name:data.name??'',summary,cases,unmatched:{baseline:extra(data.baseline),candidate:extra(data.candidate)}};
  }
  return {evaluate,valid,parse,limit};
})();
if(typeof module!=='undefined') module.exports=Sprig;
