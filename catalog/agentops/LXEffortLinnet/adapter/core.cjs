'use strict';
const Router = (() => {
  const levels = ['low','medium','high','xhigh'];
  const defaults = {priority:'cost', floors:['low','low','medium','high','xhigh'], maxCost:9, reserve:0};
  const integer = (minimum=0, maximum=1000000000) => ({type:'integer',minimum,maximum});
  const text = {type:'string',minLength:1,maxLength:80,pattern:'^(?!\\s)(?!.*\\s$)[^\\u0000-\\u001f\\u007f]+$'};
  const label = {...text,maxLength:32,pattern:text.pattern.replace('^','^(?!.*,)')};
  const choice = values => ({type:'string',enum:values});
  const list = (items,minItems,maxItems,uniqueItems=true) => ({type:'array',items,minItems,maxItems,uniqueItems});
  const object = (properties,required=Object.keys(properties)) => ({type:'object',properties,required,additionalProperties:false});
  const effort = choice(levels), labels = list(label,0,16);
  const rules = object({priority:choice(['cost','quota','fit']),floors:list(effort,5,5,false),maxCost:integer(1,9),reserve:integer()},[]);
  const model = object({name:text,available:{type:'boolean'},cost:integer(1,9),context:integer(1),quota:integer(),
    efforts:list(effort,1,4),tags:labels,features:labels},['name','available','cost','context','quota','efforts']);
  const task = object({name:text,complexity:integer(1,5),tokens:integer(),units:integer(1),tags:labels,features:labels,
    pin:object({model:text,effort},['model'])},['name','complexity','tokens']);
  const schema = object({models:list(model,1,24),tasks:list(task,1,100),rules,previousRules:rules},['models','tasks']);
  const lang = (l,a,b) => l==='zh-CN'?b:a;
  function validate(value,def=schema,l='en',path='$') {
    const check = (ok,en,zh) => {
      if(!ok) throw new Error(lang(l,'Invalid input at ','输入无效，位置 ')+path+' — '+lang(l,en,zh));
    };
    if(def.type==='object'){
      check(value!==null && typeof value==='object' && !Array.isArray(value),'Expected an object','应为对象');
      check(Object.keys(value).every(k=>Object.hasOwn(def.properties,k)),'Remove unknown fields','请删除未知字段');
      for(const k of def.required) check(Object.hasOwn(value,k),'Missing '+k,'缺少 '+k);
      for(const k of Object.keys(value)) validate(value[k],def.properties[k],l,path+'.'+k);
    }else if(def.type==='array'){
      const span=def.minItems+'–'+def.maxItems;
      check(Array.isArray(value)&&value.length>=def.minItems&&value.length<=def.maxItems,'Expected list of '+span+' items','数组项数应为 '+span);
      value.forEach((v,i)=>validate(v,def.items,l,path+'['+i+']'));
      if(def.uniqueItems) check(new Set(value.map(v=>typeof v==='object'?v.name:v)).size===value.length,'Use distinct names or values','名称或取值不可重复');
    }else if(def.type==='integer'){
      const span=def.minimum+'–'+def.maximum;
      check(Number.isInteger(value)&&value>=def.minimum&&value<=def.maximum,'Use an integer in '+span,'请填整数 '+span);
    }else{
      check(typeof value===def.type,'Expected '+def.type,def.type==='boolean'?'应为布尔值':'应为文本');
      if(def.enum) check(def.enum.includes(value),'Select '+def.enum.join(' / '),'请选择 '+def.enum.join(' / '));
      if(def.pattern) check([...value].length<=def.maxLength&&new RegExp(def.pattern,'u').test(value),
        'Use 1–'+def.maxLength+' characters without surrounding spaces, controls or label commas',
        '请输入 1–'+def.maxLength+' 个字符，去掉首尾空白、控制符和标签内逗号');
    }
    return value;
  }
  const tier=(v,l)=>lang(l,v,['低','中','高','极高'][levels.indexOf(v)]);
  function decide(models,t,policy,l){
    const tr=(a,b)=>lang(l,a,b);
    const rule={...defaults,...policy};
    const floor=rule.floors[t.complexity-1], min=levels.indexOf(floor);
    const needed=(t.units??1)+rule.reserve;
    const candidates=models.map(m=>{
      const codes=[],reasons=[];
      function reject(code,en,zh){ codes.push(code); reasons.push(tr(en,zh)); }
      if(!m.available) reject('offline','Unavailable','不可用');
      if(m.context<t.tokens) reject('context','Context limit '+m.context+' < '+t.tokens,'上下文上限 '+m.context+' < '+t.tokens);
      if(m.quota<needed) reject('quota','Requests left '+m.quota+' < '+needed,'剩余额度 '+m.quota+' < '+needed);
      if(m.cost>rule.maxCost) reject('cost','Cost '+m.cost+' > '+rule.maxCost,'成本 '+m.cost+' > '+rule.maxCost);
      for(const key of ['tags','features']){
        const missing=(t[key]??[]).filter(v=>!m[key]?.includes(v));
        if(missing.length) reject(key,'Missing '+key+' · '+missing.join(', '),(key==='tags'?'缺少标签':'缺少功能')+' · '+missing.join('、'));
      }
      const allowed=levels.slice(min).filter(e=>m.efforts.includes(e));
      if(!allowed.length) reject('effort','Requires '+floor+' or higher','强度至少为'+tier(floor,l));
      const effort=allowed[0]??null;
      return {model:m.name,cost:m.cost,quota:m.quota,context:m.context,effort,allowed,codes,reasons,eligible:!codes.length};
    });
    // Use the same ordered criteria for ranking and the human explanation.
    const order={cost:['cost','fit','quota'],quota:['quota','cost','fit'],fit:['fit','cost','quota']}[rule.priority];
    const score={cost:c=>c.cost,fit:c=>levels.indexOf(c.effort),quota:c=>-c.quota};
    const difference=(a,b)=>order.find(key=>score[key](a)!==score[key](b));
    const ranked=candidates.filter(c=>c.eligible).sort((a,b)=>{
      const key=difference(a,b);
      return key?score[key](a)-score[key](b):0;
    });
    ranked.forEach((c,i)=>{c.rank=i+1;});
    const pick=t.pin?ranked.find(c=>c.model===t.pin.model&&(!t.pin.effort||c.allowed.includes(t.pin.effort))):ranked[0];
    const effort=pick?(t.pin?.effort??pick.effort):null;
    const other=ranked.find(c=>c!==pick);
    const decisive=!pick?'stopped':t.pin?'manual':!other?'only':difference(pick,other)??'order';
    const priority={
      cost:tr('Lower cost','成本更低'),quota:tr('More requests left','剩余额度更多'),fit:tr('Closer effort match','强度更接近要求'),
      order:tr('Tie resolved by table order','条件相同，按表格顺序选择'),only:tr('Only eligible model','唯一符合条件的模型'),manual:tr('Manual choice','手动指定')
    }[decisive];
    let reason;
    if(!pick) reason=t.pin?tr('Stopped. The pinned model or effort is not eligible. Change or clear the pin.','已停止。指定的模型或强度不符合条件，请更改或取消指定。'):
      tr('Stopped. No model meets all requirements.','已停止。没有模型满足全部条件。');
    else reason=priority+tr(' · cost ',' · 成本 ')+pick.cost+
      tr(' · '+pick.quota+' requests left',' · 剩余 '+pick.quota+' 次')+
      tr(' · minimum '+floor,' · 最低强度为'+tier(floor,l));
    return {task:t.name,status:pick?(t.pin?'manual':'routed'):'stopped',model:pick?.model??null,effort,floor,needed,reason,decisive,
      fallback:pick&&other?{model:other.model,effort:other.effort}:null,candidates};
  }
  function route(input,l='en'){
    validate(input,schema,l);
    const routes=input.tasks.map(t=>decide(input.models,t,input.rules,l));
    const result={routes};
    if(input.previousRules){
      const summary=({model,effort,status})=>({model,effort,status});
      result.comparison=routes.map((r,i)=>{
        const before=summary(decide(input.models,input.tasks[i],input.previousRules,l)),after=summary(r);
        return {task:r.task,before,after,changed:before.model!==after.model||before.effort!==after.effort||before.status!==after.status};
      });
    }
    return result;
  }
  return {route,validate,schema,levels,defaults,tier};
})();
if(typeof module!=='undefined') module.exports=Router;
