'use strict';
// Shared verbatim by the standalone page and stdio process.
const Tiller = (() => {
  const format = 'LXPromptTiller/1';
  const maxBytes = 1048576;
  const text = s => typeof s === 'string';
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const shape = (x, keys) => object(x) && Object.keys(x).length === keys.length &&
    keys.every(k => Object.hasOwn(x,k));
  const validName = s => text(s) && /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(s);
  const size = s => new TextEncoder().encode(s).length;
  function fail(code, key = '') {
    throw Object.assign(new Error(code), {code,key});
  }

  // JSON.parse verifies grammar, but forgets repeated keys. Revisit only
  // container boundaries and quoted members, decoding escaped keys as JSON.
  function json(source) {
    if (!text(source) || size(source)>maxBytes) fail('limit');
    let value;
    try { value = JSON.parse(source); } catch { fail('json'); }
    const stack=[];
    for(const token of source.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}[\]]/g)){
      const s=token[0];
      if(s==='{' || s==='[') {
        if(stack.length>=32) fail('limit');
        stack.push(new Set());
      } else if(s==='}' || s===']') stack.pop();
      else if(s.endsWith(':')) {
        const name=JSON.parse(s.slice(0,-1));
        const scope=stack.at(-1);
        if(scope.has(name)) fail('duplicate',name.slice(0,64));
        scope.add(name);
      }
    }
    return value;
  }

  // Read tokens from source only. Replacement text is never scanned again.
  function* parts(source) {
    const tokens=/\{\{[ \t]*([A-Za-z_][A-Za-z0-9_-]{0,63})[ \t]*\}\}|\{\{|\}\}/g;
    let start=0;
    for(const match of source.matchAll(tokens)) {
      if(match.index>start) yield {raw:source.slice(start,match.index)};
      yield {raw:match[0], key:match[1], invalid:!match[1]};
      start=match.index+match[0].length;
    }
    if(start<source.length) yield {raw:source.slice(start)};
  }

  // Without a values object this checks a reusable template, not an instance.
  function check(p, values) {
    const errors=[], messages=[], declared=new Set(), used=new Set(), seen=new Set();
    function report(code,key='',at=''){
      const id=JSON.stringify([code,key,at]);
      if(!seen.has(id) && errors.length<32) {
        errors.push({code,key,at});
        seen.add(id);
      }
    }
    const invalid = code => ({errors:[{code}],messages:[],unused:[]});
    if(!shape(p,['name','title','description','arguments','messages']) ||
      !text(p.name) || !text(p.title) || !text(p.description) ||
      !Array.isArray(p.arguments) || !Array.isArray(p.messages)) return invalid('schema');
    if(p.arguments.length>64 || p.messages.length>64 || p.title.length>100 ||
       p.description.length>512) return invalid('limit');
    if(!validName(p.name)) report('name',p.name.slice(0,64));
    if(!p.title.trim()) report('title');
    if(!p.messages.length) report('empty');
    if(values!==undefined && !object(values)) return invalid('type');

    for(const [i,a] of p.arguments.entries()) {
      if(!shape(a,['name','description','required']) || !text(a.name) ||
         !text(a.description) || typeof a.required!=='boolean') return invalid('schema');
      if(a.description.length>256) return invalid('limit');
      if(!validName(a.name)) report('name',a.name.slice(0,64),i+1);
      if(declared.has(a.name)) report('duplicate',a.name,i+1);
      declared.add(a.name);
      if(values!==undefined) {
        const present=Object.hasOwn(values,a.name);
        if(present && !text(values[a.name])) report('type',a.name);
        else if(a.required && (!present || !values[a.name].trim())) report('missing',a.name);
      }
    }
    for(const key of Object.keys(values||{})) {
      if(!declared.has(key)) report('unknown',key.slice(0,64));
    }
    let length=0;
    for(const [i,m] of p.messages.entries()) {
      if(!shape(m,['role','text']) || !['user','assistant'].includes(m.role) ||
        !text(m.text)) return invalid('schema');
      if(m.text.length>32768) return invalid('limit');
      if(!m.text.trim()) report('blank','',i+1);
      let result='';
      for(const {key,raw,invalid:broken} of parts(m.text)) {
        if(broken) report('syntax','',i+1);
        if(key) {
          used.add(key);
          if(!declared.has(key)) report('unknown',key,i+1);
        }
        if(values && !errors.length) {
          const piece=key ? (Object.hasOwn(values,key) ? values[key] : '') : raw;
          length+=piece.length;
          if(length>262144) return invalid('limit');
          result+=piece;
        }
      }
      if(values) messages.push({role:m.role,content:{type:'text',text:result}});
    }
    return {errors,messages:errors.length?[]:messages,unused:[...declared].filter(k=>!used.has(k))};
  }

  function validate(pack){
    if(!shape(pack,['format','prompts']) || pack.format!==format ||
       !Array.isArray(pack.prompts) || !pack.prompts.length) fail('schema');
    if(pack.prompts.length>32) fail('limit');
    const names=new Set();
    for(const p of pack.prompts) {
      const issue=check(p).errors[0];
      if(issue) throw Object.assign(new Error(issue.code),issue,{prompt:text(p?.name)?p.name.slice(0,64):''});
      if(names.has(p.name)) fail('duplicate',p.name);
      names.add(p.name);
    }
    return pack;
  }
  function parse(s){ return validate(json(s.replace(/^\uFEFF/,''))); }
  function encode(pack){
    const s=JSON.stringify(validate(pack),null,2)+'\n';
    if(size(s)>maxBytes) fail('limit');
    return s;
  }
  return {format,maxBytes,object,validName,json,parts,check,parse,encode};
})();
if(typeof module!=='undefined') module.exports=Tiller;
