'use strict';

// The page embeds this same closure. No clocks, I/O or random sources.
const Engine = (() => {
  const errors=['timeout','rate_limit','server','network','auth','invalid'];
  const outcomes=['ok',...errors];
  const actions=['retry','switch','stop'];
  const object=(properties,required=Object.keys(properties)) =>
    ({type:'object',properties,required,additionalProperties:false});
  const list=(items,maxItems)=>({type:'array',items,minItems:1,maxItems});
  const integer=(minimum=0,maximum=3600000)=>({type:'integer',minimum,maximum});
  const choice=values=>({type:'string',enum:values});
  const event=object({outcome:choice(outcomes),ms:integer(),retryAfterMs:integer()},['outcome','ms']);
  event.if={required:['retryAfterMs']};
  event.then={properties:{outcome:{const:'rate_limit'}}};
  const model=object({
    name:{type:'string',minLength:1,maxLength:64,pattern:'^(?!\\s*$)[^\\u0000-\\u001f\\u007f]+$'},
    events:list(event,21)
  });
  const policy=object({
    timeoutMs:integer(1),retries:integer(0,20),mode:choice(['fixed','exponential']),
    backoffMs:integer(),rateLimitMs:integer(),budgetMs:integer(1,86400000),
    rules:object(Object.fromEntries(errors.map(k=>[k,choice(actions)])))
  });
  const inputSchema=object({
    models:{...list(model,12),description:'Ordered unique model names. Each strategy starts at event 1 per model. retryAfterMs only applies to rate_limit.'},
    A:{...policy,description:'Baseline. Retries per model after the initial attempt. Delays count toward budgetMs.'},
    B:{...policy,description:'Alternative, evaluated independently on the same events.'},
    language:{...choice(['en','zh-CN']),description:'Language for summaries and validation. Defaults to English.'}
  },['models','A','B']);

  class InputError extends Error {
    constructor(field,en,zh){
      super(field+' — '+en);
      this.name='InputError';
      this.field=field;
      this.zh=field+' — '+zh;
    }
  }
  function validate(node,value,path){
    const fail=(en,zh)=>{throw new InputError(path,en,zh)};
    if(node.type==='object'){
      if(!value || typeof value!=='object'||Array.isArray(value))fail('Expected an object','需要对象');
      if(Object.keys(value).some(k=>!Object.hasOwn(node.properties,k)))
        fail('Remove unknown fields','请移除未知字段');
      for(const [key,child] of Object.entries(node.properties)){
        if(Object.hasOwn(value,key)||node.required.includes(key))
          validate(child,value[key],path+'.'+key);
      }
      if(node===event && Object.hasOwn(value,'retryAfterMs') && value.outcome!=='rate_limit')
        fail('Use retryAfterMs only for rate limits','只有限流事件可以设置 retryAfterMs');
    } else if(node.type==='array'){
      if(!Array.isArray(value)||value.length<1||value.length>node.maxItems)
        fail('Provide 1–'+node.maxItems+' items','请提供 1–'+node.maxItems+' 项');
      for(let i=0;i<value.length;i++) validate(node.items,value[i],path+'['+i+']');
    } else if(node.type==='integer'){
      if(!Number.isSafeInteger(value)||value<node.minimum||value>node.maximum){
        const range=node.minimum+'–'+node.maximum;
        fail('Enter an integer in '+range,'请输入范围内的整数 '+range);
      }
    } else if(node.enum){
      if(!node.enum.includes(value))fail('Choose a listed option','请选择列表中的选项');
    } else if(typeof value!=='string'||value.length>128||[...value].length>64||
      !value.trim()||/[\u0000-\u001f\u007f]/u.test(value)||!value.isWellFormed()){
      fail('Use a nonblank name of up to 64 characters without control codes','请输入非空名称，最多 64 个字符，不能含控制符');
    }
  }
  function check(input){
    validate(inputSchema,input,'$');
    const names=new Set();
    input.models.forEach(({name},i)=>{
      if(names.has(name))throw new InputError('$.models['+i+'].name','Choose a unique name','名称不能重复');
      names.add(name);
    });
  }

  function simulate(models,p){
    let elapsedMs=0, waitMs=0;
    const timeline=[];
    const finish=(status,model,extra={})=>({
      status,model,elapsedMs,waitMs,attempts:timeline.length,timeline,...extra
    });
    for(const [index,{name,events}] of models.entries()){
      for(let i=0;i<=p.retries;i++){
        const e=events[i], attempt=i+1;
        if(!e)return finish('incomplete',name,{missingAttempt:attempt});
        const startMs=elapsedMs;
        const response=Math.min(e.ms,p.timeoutMs);
        const durationMs=Math.min(response,p.budgetMs-startMs);
        elapsedMs+=durationMs;
        const outcome=durationMs<response?'cutoff':e.ms>p.timeoutMs?'timeout':e.outcome;
        let action,plannedWaitMs=0;
        if(outcome==='ok')action='success';
        else if(elapsedMs===p.budgetMs)action='budget';
        else if(p.rules[outcome]==='stop')action='stopped';
        else if(p.rules[outcome]==='retry'&&i<p.retries){
          action='retry';
          plannedWaitMs=p.backoffMs*(p.mode==='fixed'?1:2**i);
          if(outcome==='rate_limit')plannedWaitMs=Math.max(plannedWaitMs,p.rateLimitMs,e.retryAfterMs??0);
        }else action=index+1<models.length?'switch':'exhausted';
        const wait=Math.min(plannedWaitMs,p.budgetMs-elapsedMs);
        elapsedMs+=wait;
        waitMs+=wait;
        if(wait>0&&elapsedMs===p.budgetMs)action='budget';
        timeline.push({model:name,attempt,startMs,source:e.outcome,sourceMs:e.ms,outcome,
          durationMs,plannedWaitMs,waitMs:wait,endMs:elapsedMs,action});
        if(action==='switch')break;
        if(action!=='retry')return finish(action,name);
      }
    }
    throw new Error('Missing terminal state');
  }
  function compare(input){
    check(input);
    return {A:simulate(input.models,input.A),B:simulate(input.models,input.B)};
  }
  return {compare,check,inputSchema,outcomes,errors,actions,InputError};
})();
if(typeof module!=='undefined')module.exports=Engine;
