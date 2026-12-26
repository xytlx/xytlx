'use strict';
const Bower=(()=>{
  let serial=0;
  const limit=2000, maxBytes=4*1024*1024;
  function check(condition,code='format'){if(!condition) throw Error(code)}
  const object=x=>x!==null && typeof x==='object' && !Array.isArray(x) && !JSON.isRawJSON?.(x);
  // Tokenize JSON first so duplicate decoded keys and deep inputs never reach
  // native parsing. Only JSON.parse interprets string escapes and values.
  function parse(text){
    text=text.replace(/^\uFEFF/,'');
    const token=/\s*("(?:[^"\\]|\\.)*"|true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}[\],:])/y;
    const stack=[],colon=/\s*:/y;
    let m,pos=0;
    while((m=token.exec(text))){
      pos=token.lastIndex;
      const v=m[1];
      if(v==='{'||v==='['){
        check(stack.length<96,'depth');
        stack.push(v==='{'?new Set():null);
      }else if(v==='}'||v===']')stack.pop();
      else if(v[0]==='"' && stack.at(-1)){
        colon.lastIndex=pos;
        if(!colon.test(text))continue;
        let key;
        try{key=JSON.parse(v)}catch{throw Error('json')}
        check(!stack.at(-1).has(key),'json');stack.at(-1).add(key);
      }
    }
    check(!text.slice(pos).trim(),'json');
    try{
      return JSON.parse(text,(_key,value,context)=>{
        if(typeof value!=='number') return value;
        if(!context?.source) throw Error('precision');
        if(String(value)===context.source)return value;
        return JSON.rawJSON(context.source);
      });
    }catch{throw Error('json')}
  }
  function wrap(raw,parent,privateData,budget){
    check(object(raw));
    check(--budget.left>=0,'size');
    if(parent)check(typeof raw.name==='string' && raw.name.trim().length>0);
    const n={id:++serial,raw,parent,privateData,locked:false,alias:''};
    if(Object.hasOwn(raw,'item')){
      check(Array.isArray(raw.item) && !Object.hasOwn(raw,'request'));
      n.kids=raw.item.map(x=>wrap(x,n,privateData,budget));
    }else{
      const req=raw.request;
      check(parent && (typeof req==='string'||(object(req) &&
        (req.method===undefined||typeof req.method==='string') &&
        (req.url===undefined||typeof req.url==='string'||object(req.url)))));
    }
    return n;
  }
  function read(text,privateData=true){
    check(typeof text==='string');
    check(new TextEncoder().encode(text).length<=maxBytes,'size');
    const obj=parse(text);
    check(object(obj)&&object(obj.info)&&typeof obj.info.name==='string'&&obj.info.name.trim()&&Array.isArray(obj.item));
    check(typeof obj.info.schema==='string' && /^https?:\/\/schema\.(?:getpostman|postman)\.com\/(?:json\/)?collection\/v2\.1\.0\/collection\.json$/.test(obj.info.schema),'version');
    return wrap(obj,null,privateData,{left:limit+1});
  }
  function material(n){
    return n.kids ? {...n.raw,item:n.kids.map(material)} : n.raw;
  }
  function write(n){return JSON.stringify(material(n))}
  const root=n=>n.parent?root(n.parent):n;
  const frozen=n=>!!(n && (n.locked||frozen(n.parent)));
  const label=n=>n.parent?n.raw.name:n.raw.info.name;
  const method=n=>typeof n.raw.request==='string'?'GET':(n.raw.request?.method||'GET').toUpperCase();
  function path(n){
    const req=n.raw.request,u=typeof req==='string'?req:req?.url;
    let s=Array.isArray(u?.path) ? '/'+u.path.map(x=>typeof x==='string'?x:typeof x?.value==='string'?x.value:'').join('/') :
      typeof u?.path==='string'?'/'+u.path.replace(/^\/+/,''): typeof u==='string'?u:u?.raw;
    if(typeof s!=='string')return '/';
    s=s.split(/[?#]/,1)[0].replace(/^(?:[a-z][\w+.-]*:)?\/\/[^/]*/i,'').replace(/^\{\{[^{}]+\}\}(?=\/|$)/,'');
    return '/'+s.replace(/^\/+/,'');
  }
  // Event arrays are immutable within a loaded document. Scan shared
  // ancestors once, even for a collection with thousands of children.
  const flowSignals=new WeakMap();
  function risk(n){
    let scripts=false,sequence=false;
    for(let x=n;x;x=x.parent){
      const events=x.raw.event;
      if(Array.isArray(events)&&events.length){
        scripts=true;
        if(!flowSignals.has(events)){
          flowSignals.set(events,events.some(e=>/setNextRequest|runRequest|skipRequest/i.test(JSON.stringify(e?.script?.exec||''))));
        }
        sequence ||= flowSignals.get(events);
      }
    }
    return {scripts,sequence};
  }
  function plan(folder,after){
    check(folder.kids && !frozen(folder),'locked');
    return {folder,before:folder.kids,after};
  }
  const free=n=>!n.kids&&!n.locked;
  const fill=(folder,order)=>{
    let i=0;
    return plan(folder,folder.kids.map(n=>free(n)?order[i++]:n));
  };
  const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  function sort(folder,by,dir){
    const key=({name:label,method,path,alias:n=>n.alias||label(n)})[by];
    check(typeof key==='function' && (dir===1||dir===-1));
    const entries=folder.kids.filter(free).map(n=>({n,key:key(n)}));
    entries.sort((a,b)=>dir*collator.compare(a.key,b.key));
    return fill(folder,entries.map(e=>e.n));
  }
  function move(folder,from,to){
    const slots=folder.kids.filter(free),i=slots.indexOf(from),j=slots.indexOf(to);
    check(i>=0&&j>=0,'locked');
    slots.splice(i,1); slots.splice(j,0,from);
    return fill(folder,slots);
  }
  function* walk(n){
    yield n;
    if(n.kids)for(const child of n.kids)yield*walk(child);
  }
  function copy(refs,folder){
    const dest=root(folder);
    check(refs.length && folder.kids && refs.every(n=>!n.kids&&root(n)!==dest),'target');
    check(!frozen(folder),'locked');
    const existing=[...walk(dest)],ids=new Set(existing.map(n=>n.raw.id).filter(Boolean));
    const budget={left:limit+1-existing.length};
    let duplicate=false;
    const added=refs.map(n=>{
      if(n.raw.id){duplicate ||= ids.has(n.raw.id);ids.add(n.raw.id)}
      return wrap(parse(write(n)),folder,n.privateData,budget);
    });
    const p=plan(folder,folder.kids.concat(added));
    // Recheck size and nesting in the destination before committing anything.
    function prospective(n){
      if(!n.kids)return n.raw;
      return {...n.raw,item:(n===folder?p.after:n.kids).map(prospective)};
    }
    const text=JSON.stringify(prospective(dest));
    check(new TextEncoder().encode(text).length<=maxBytes,'size');parse(text);
    return {...p,duplicate,added};
  }
  function apply(p){
    check(p.folder.kids===p.before,'stale');
    check(!frozen(p.folder)&&p.before.every((n,i)=>free(n)||p.after[i]===n),'locked');
    p.folder.kids=p.after;
  }
  function undo(p){
    check(p.folder.kids===p.after,'stale');
    check(!frozen(p.folder)&&p.after.every((n,i)=>free(n)||p.before[i]===n),'locked');
    p.folder.kids=p.before;
  }
  return {read,write,root,walk,method,path,sort,move,copy,apply,undo,risk,frozen,label,limit,maxBytes};
})();
if(typeof module!=='undefined')module.exports=Bower;
