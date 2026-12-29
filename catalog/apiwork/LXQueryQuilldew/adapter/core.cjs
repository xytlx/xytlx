'use strict';
// All external values are JSON. Keep this module independent of I/O and the DOM.
const QueryKit = (() => {
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const own = Object.hasOwn;
  const bytes = x => new TextEncoder().encode(x).length;
  const escapeKey = key => encodeURIComponent(key.replace(/~/g,'~0').replace(/\//g,'~1'));
  const methods = ['get','post','put','patch','delete','head','options','trace'];
  const styles = ['form','deepObject','spaceDelimited','pipeDelimited'];
  class InputError extends Error {}
  function checks(lang) {
    return (ok,en,zh,field='') => {
      if (!ok) throw new InputError((field ? field+' · ' : '')+(lang==='zh-CN'?zh:en));
    };
  }
  function bounded(data,max,check) {
    const stack=[[data,0]];
    let count=0;
    while(stack.length) {
      const [v,d]=stack.pop();
      check(d<=64 && ++count<=100000,'Structure exceeds limits.','数据层级或节点过多。');
      if(v && typeof v==='object') {
        for(const k of Object.keys(v)){
          check(k.isWellFormed(),'Invalid text in key.','键名包含无效字符。');
          stack.push([v[k],d+1]);
        }
      } else if(typeof v==='string') check(v.isWellFormed(),'Invalid Unicode.','字符编码无效。');
      else if(typeof v==='number')check(Number.isFinite(v)&&(!Number.isInteger(v)||Number.isSafeInteger(v)),
        'Number outside safe range.','数字超出安全范围。');
    }
    check(bytes(JSON.stringify(data)??'')<=max,'Input too large.','输入过大。');
  }

  function inspect(spec,lang='en') {
    const check=checks(lang);
    bounded(spec,2000000,check);
    check(object(spec)&&typeof spec.openapi==='string'&&/^3\.[01]\.\d+$/.test(spec.openapi)&&object(spec.paths),
      'Use OpenAPI 3.0 or 3.1 JSON with paths.','请使用含 paths 的 OpenAPI 3.0 或 3.1 JSON。');
    let budget=3000000, hops=0;
    function charge(n){
      budget-=n;
      check(budget>=0,'Expanded data too large. Split the spec.','引用展开后过大，请拆分规范。');
    }
    function resolve(node,at) {
      const seen=new Set();
      while(object(node)&&own(node,'$ref')){
        const ref=node.$ref;
        check(typeof ref==='string'&&ref.startsWith('#/')&&ref.length<=2048,
          'Use a local #/ reference only.','只支持本地 #/ 引用。',at);
        check(!seen.has(ref)&&seen.size<32&&++hops<=12000,'Cyclic or excessive references.','循环引用或引用过多。',at);
        seen.add(ref);
        let decoded;
        try{decoded=decodeURIComponent(ref.slice(2))}
        catch{check(false,'Invalid reference encoding.','引用编码无效。',at)}
        node=spec;
        for(const token of decoded.split('/')){
          const key=token.replace(/~1/g,'/').replace(/~0/g,'~');
          check(!/~(?![01])/.test(token) && node && typeof node==='object' && own(node,key) &&
            (!Array.isArray(node)||/^(0|[1-9]\d*)$/.test(key)),
            'Missing or invalid reference.','引用目标不存在或指针无效。',at);
          node=node[key];
        }
        at=ref;
      }
      check(object(node),'Expected a JSON object.','需要 JSON 对象。',at);
      return [node,at];
    }
    function parameters(list,at) {
      if(list===undefined) return [];
      check(Array.isArray(list)&&list.length<=256,'Use up to 256 parameters per list.','每个参数列表最多 256 项。',at);
      const seen=new Set(), result=[];
      for(const [i,item] of list.entries()){
        const [p,ptr]=resolve(item,at+'/parameters/'+i);
        if(p.in!=='query') continue;
        const name=p.name;
        check(typeof name==='string'&&name.length>0&&name.length<=256&&!seen.has(name),
          'Invalid or duplicate query name.','查询参数名无效或重复。',ptr);
        seen.add(name);
        const [s,sp]=resolve(own(p,'schema')?p.schema:{},ptr+'/schema');
        const style=own(p,'style')?p.style:'form', explode=own(p,'explode')?p.explode:style==='form';
        check(typeof style==='string'&&style.length<=64&&typeof explode==='boolean'&&
          (!own(p,'required')||typeof p.required==='boolean'),'Invalid parameter flags.','参数标志无效。',name);
        const choices=[];
        function add(source,value,pointer) {
          check(choices.length<80&&source.length<=512,'Too many or very long choices.','选项过多或名称过长。',name);
          const size=JSON.stringify(value).length;
          check(size<=16384,'Example exceeds 16,384 characters.','示例超过 16,384 个字符。',name);
          charge(size+source.length+pointer.length);
          choices.push({source,value,pointer});
        }
        if(own(p,'examples')){
          check(object(p.examples),'Use a named examples object.','请使用命名示例对象。',name);
          for(const [key,item] of Object.entries(p.examples)){
            const [e,ep]=resolve(item,ptr+'/examples/'+escapeKey(key));
            check(own(e,'value')&&!own(e,'externalValue'),'Inline the example value.','请提供内联的示例值。',name);
            add('named:'+key,e.value,ep+'/value');
          }
        }
        if(own(p,'example')) add('example',p.example,ptr+'/example');
        if(Array.isArray(s.examples))s.examples.forEach((v,i)=>add('schema:'+i,v,sp+'/examples/'+i));
        if(own(s,'example'))add('schema',s.example,sp+'/example');
        if(own(s,'default'))add('default',s.default,sp+'/default');
        const hint=choices[0]?.value;
        const inferred=Array.isArray(hint)?'array':object(hint)?'object':hint==null?'string':typeof hint;
        const type=own(s,'type')?s.type:inferred;
        const supported=['array','object','integer','number','string','boolean'].includes(type)&&
          !p.content&&!p.allowReserved&&styles.includes(style)&&
          (style==='form'||(style==='deepObject'?type==='object'&&explode:type==='array'&&!explode));
        const row={name,required:p.required===true,type:typeof type==='string'?type:'?',style,explode,supported,
          pointer:ptr,choices,description:typeof p.description==='string'?p.description.slice(0,500):''};
        charge(JSON.stringify(row).length);
        result.push([name,row]);
      }
      return result;
    }
    const operations=[];
    for(const [path,raw] of Object.entries(spec.paths)){
      if(path.startsWith('x-'))continue;
      check(/^\/(?!\/)[^?#\s\\]*$/.test(path)&&path.length<=2048,'Check the path format.','请检查接口路径格式。');
      const [item,ptr]=resolve(raw,'#/paths/'+escapeKey(path));
      const common=parameters(item.parameters,ptr);
      for(const m of methods){
        if(!own(item,m))continue;
        const op=item[m];
        check(object(op)&&operations.length<1000,'Invalid operation or more than 1,000 operations.','操作无效或超过 1,000 项。');
        const merged=new Map([...common,...parameters(op.parameters,ptr+'/'+m)]);
        check(merged.size<=256,'Too many query parameters.','查询参数过多。',path);
        const operation={path,method:m.toUpperCase(),summary:typeof op.summary==='string'?op.summary.slice(0,240):'',
          parameters:[...merged.values()]};
        charge(JSON.stringify(operation).length);
        operations.push(operation);
      }
    }
    return {version:spec.openapi, title:typeof spec.info?.title==='string'?spec.info.title.slice(0,250):'',operations};
  }

  function encode(x) {
    return encodeURIComponent(String(x)).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
  }
  function wire(p,value,check) {
    const {name,style,explode,type}=p;
    const scalar=x=>['string','number','boolean'].includes(typeof x);
    const valid=type==='array'?Array.isArray(value):type==='object'?object(value):
      type==='integer'?Number.isSafeInteger(value):typeof value===type;
    check(valid,'Expected '+type+'.','需要 '+type+' 类型的值。',name);
    const key=encode(name);
    check(!p.required||value!=='','Required. Enter a non-empty value.','必填，请输入非空值。',name);
    if(scalar(value))return [[key,encode(value)]];
    const keys=Object.keys(value);
    check(keys.length>0&&keys.length<=256&&Object.values(value).every(scalar),
      'Use a flat collection of 1–256 scalar values.','请使用含 1 至 256 个简单值的扁平数组或对象。',name);
    if(type==='array'){
      if(explode)return value.map(x=>[key,encode(x)]);
      const sep=style==='form'?',':style==='spaceDelimited'?' ':'|';
      check(sep===','||!value.some(x=>String(x).includes(sep)),
        'Value contains the separator.','值中含分隔符。',name);
      return [[key,value.map(encode).join(sep===','?',':encode(sep))]];
    }
    check(keys.every(k=>k.length>0),'Empty property name.','属性名不能为空。',name);
    check(style!=='deepObject'||keys.every(k=>!/[\[\]]/.test(k)),
      'Avoid brackets in deepObject keys.','deepObject 属性名不能包含方括号。',name);
    if(!explode)return [[key,keys.flatMap(k=>[encode(k),encode(value[k])]).join(',')]];
    return keys.map(k=>[style==='deepObject'?key+'%5B'+encode(k)+'%5D':encode(k),encode(value[k])]);
  }

  function serialize(operation,selections,lang='en') {
    const check=checks(lang);
    check(operation&&Array.isArray(selections)&&selections.length<=256,'Check the operation and selections.','请检查接口与已选值。');
    bounded(selections,500000,check);
    const picks=new Map();
    for(const s of selections){
      check(object(s)&&typeof s.name==='string'&&typeof s.source==='string'&&!picks.has(s.name)&&
        Object.keys(s).every(k=>['name','source','value'].includes(k))&&operation.parameters.some(p=>p.name===s.name),
        'Unknown or duplicate selection.','参数不存在或重复。');
      picks.set(s.name,s);
    }
    const sources=[], parts=[], owners=new Map();
    let length=0;
    for(const p of operation.parameters){
      const {name}=p,s=picks.get(name);
      check(s||!p.required,'Required. Choose a value.','必填，请选择或输入值。',name);
      if(!s)continue;
      check(p.supported,'Unsupported style, type or encoding.','不支持此样式、类型或编码。',name);
      const c=p.choices.find(x=>x.source===s.source);
      check(c||(s.source==='custom'&&own(s,'value')),'Choose a known source.','请选择已有来源。',name);
      check(!c||!own(s,'value')||JSON.stringify(c.value)===JSON.stringify(s.value),
        'Source changed. Choose again.','来源值已更改，请重新选择。',name);
      const value=c?c.value:s.value;
      check(JSON.stringify(value).length<=16384,'Value too long.','值过长。',name);
      const pairs=wire(p,value,check);
      for(const [key,v] of pairs){
        check(!owners.has(key)||owners.get(key)===name,'Query key collision.','生成的查询键发生冲突。',name);
        owners.set(key,name);
        length+=key.length+v.length+2;
        check(length<=131072,'Query exceeds 128 KiB.','查询串超过 128 KiB。',name);
        parts.push(key+'='+v);
      }
      sources.push({name,source:s.source,value,pointer:c?c.pointer:null,parameter:p.pointer,style:p.style,
        explode:p.explode,encoded:pairs.map(a=>a.join('=')).join('&')});
    }
    const query=parts.length?'?'+parts.join('&'):'';
    const sample={path:operation.path,method:operation.method,selections:sources.map(({name,source,value})=>({name,source,value}))};
    bounded(sample,500000,check);
    return {query,url:operation.path+query,sample,sources};
  }
  function build(spec,sample,lang='en'){
    const op=inspect(spec,lang).operations.find(x=>x.path===sample?.path&&x.method===sample?.method);
    return serialize(op,sample?.selections,lang);
  }
  return { inspect,serialize,build,bytes,object,InputError };
})();
if(typeof module!=='undefined')module.exports=QueryKit;
