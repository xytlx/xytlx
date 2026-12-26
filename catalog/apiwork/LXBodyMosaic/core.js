'use strict';
// Shared by the offline page and the Node tests. Numbers never enter a binary float.
const Mosaic=(()=>{
  function fail(code,detail=''){
    const e=new Error(code+' '+detail);
    throw Object.assign(e,{code,detail:String(detail)});
  }
  class Decimal {
    constructor(raw){
      if(raw.length>256) fail('limit');
      this.raw=raw;
      const [part,power='0']=raw.toLowerCase().split('e');
      const [whole,fraction='']=part.replace('-','').split('.');
      const digits=(whole+fraction).replace(/^0+/,'');
      const significant=digits.replace(/0+$/,'');
      const exponent=BigInt(power)+BigInt(digits.length-significant.length-fraction.length);
      this.value=digits?(part.startsWith('-')?'-':'')+significant+'e'+exponent:'0';
    }
  }
  const blocked=new Set(['__proto__','prototype','constructor']);
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const kind=v=>v===null?'null':v instanceof Decimal?'number':Array.isArray(v)?'array':typeof v;
  const container=v=>['object','array'].includes(kind(v));
  const quote=JSON.stringify;
  function parse(text){
    if(typeof text!=='string'||text.length>4194304) fail('limit');
    let i=0,nodes=0;
    function error(){fail('syntax',i+1)}
    function ws(){while(/[ \r\n\t]/.test(text[i]||'')) i++}
    function string(){
      const start=i;
      if(text[i++]!=='"') error();
      while(i<text.length){
        const c=text[i++];
        if(c==='\\') i++;
        if(c==='"'){
          try{return JSON.parse(text.slice(start,i))}catch{error()}
        }
      }
      error();
    }
    const number=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[Ee][+-]?\d+)?/y;
    function value(depth){
      if(++nodes>30000||depth>44) fail('limit');
      ws();
      const c=text[i];
      if(c==='"') return string();
      if(c==='{'||c==='['){
        const obj=c==='{',end=obj?'}':']',out=obj?Object.create(null):[];
        i++; ws();
        if(text[i]!==end) for(;;){
          if(obj){
            ws();
            const key=string();
            if(blocked.has(key)) fail('unsafe',key);
            if(own(out,key)) fail('repeatKey',key.slice(0,60));
            ws();
            if(text[i++]!==':') error();
            out[key]=value(depth+1);
          }else out.push(value(depth+1));
          ws();
          if(text[i]!==',') break;
          i++;
        }
        if(text[i++]!==end) error();
        return out;
      }
      for(const [word,v] of [['true',true],['false',false],['null',null]]){
        if(text.startsWith(word,i)){i+=word.length;return v}
      }
      number.lastIndex=i;
      const token=number.exec(text);
      if(!token) error();
      i=number.lastIndex;
      return new Decimal(token[0]);
    }
    const result=value(0);
    ws();
    if(i!==text.length) error();
    return result;
  }
  function print(v,pretty=false,d=0){
    if(v instanceof Decimal) return v.raw;
    if(!container(v)) return quote(v);
    const array=Array.isArray(v),keys=Object.keys(v);
    const gap=pretty?'\n'+'  '.repeat(d):'',before=pretty?gap+'  ':'';
    const entries=keys.map(k=>(array?'':quote(k)+(pretty?': ':':'))+print(v[k],pretty,d+1));
    return (array?'[':'{')+(keys.length?before+entries.join(','+before)+gap:'')+(array?']':'}');
  }
  function equal(a,b){
    if(a===b) return true;
    if(kind(a)!==kind(b)) return false;
    if(a instanceof Decimal) return a.value===b.value;
    if(!container(a)) return false;
    const keys=Object.keys(a);
    return keys.length===Object.keys(b).length&&keys.every(k=>own(b,k)&&equal(a[k],b[k]));
  }
  function pointer(path){
    if(typeof path!=='string'||path.length>512||(path!==''&&!path.startsWith('/'))||/~(?![01])/.test(path)||/[\u0000-\u001f]/.test(path)) fail('pointer');
    return path.split('/').slice(1).map(k=>{
      k=k.replace(/~1/g,'/').replace(/~0/g,'~');
      if(blocked.has(k)) fail('unsafe',k);
      return k;
    });
  }
  const child=(path,k)=>path+'/'+k.replace(/~/g,'~0').replace(/\//g,'~1');
  const types=['any','string','number','boolean','null','object','array'];
  function check(body,rules){
    const issues=[];
    for(const rule of rules){
      const {path,type,required}=rule;
      let current=body;
      for(const key of pointer(path)){
        if(!container(current)||!own(current,key)||(Array.isArray(current)&&key==='length')){
          current=undefined;break;
        }
        current=current[key];
      }
      const reason=current===undefined?(required?'missing':''):type!=='any'&&kind(current)!==type?'type':
        rule.enum&&!rule.enum.some(x=>equal(x,current))?'enum':'';
      if(reason) issues.push({path,reason,actual:current,type});
    }
    return issues;
  }
  const id=s=>s.trim().normalize('NFKC').toLowerCase();
  function validName(s){
    if(typeof s!=='string'||!s.trim()||s.length>80||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\uD800-\uDFFF]/u.test(s)) fail('nameError');
    if(blocked.has(id(s))) fail('unsafe',s);
  }
  function unique(names,raw){
    validName(raw);
    if(names.has(id(raw))) fail('duplicate',raw);
    names.add(id(raw));
    if(raw!==raw.trim()) fail('nameError');
  }
  function shape(o,fields){
    if(kind(o)!=='object'||Object.keys(o).some(k=>!fields.includes(k))) fail('formatError');
  }
  function verify(set){
    validName(set.name);
    if(set.name!==set.name.trim()) fail('nameError');
    if(!Array.isArray(set.items)||!Array.isArray(set.rules)) fail('formatError');
    if(set.items.length>100||set.rules.length>40) fail('limit');
    const names=new Set(),paths=new Set();
    let count=0;
    function visit(x,level=0){
      if(level>36||++count>20000) fail('limit');
      if(container(x)) Object.values(x).forEach(v=>visit(v,level+1));
    }
    for(const item of set.items){
      shape(item,['name','body']);
      unique(names,item.name);
      if(!own(item,'body')) fail('formatError');
      const start=count;
      visit(item.body);
      if(count-start>2500) fail('limit');
    }
    for(const r of set.rules){
      shape(r,['path','type','required','enum']);
      pointer(r.path);
      if(paths.has(r.path)) fail('duplicate',r.path||'/');
      paths.add(r.path);
      if(!types.includes(r.type)||typeof r.required!=='boolean') fail('ruleError');
      if(own(r,'enum')){
        if(!Array.isArray(r.enum)||!r.enum.length||r.enum.length>100) fail('ruleError');
        if(r.enum.some(x=>r.type!=='any'&&kind(x)!==r.type)) fail('ruleError');
        visit(r.enum);
      }
    }
    if(new TextEncoder().encode(print(set)).length>262144) fail('limit');
    return set;
  }
  function merge(set,batch,index=-1){
    const items=set.items.slice();
    if(index<0) items.push(...batch);
    else items.splice(index,1,...batch);
    return verify({...set,items});
  }
  function remove(set,index){
    const items=set.items.slice();
    const [item]=items.splice(index,1);
    if(!item) fail('empty');
    return {next:{...set,items},undo:{index,item}};
  }
  function restore(set,{index,item}){
    const items=set.items.slice();
    items.splice(index,0,item);
    return verify({...set,items});
  }
  const format='LXBodyMosaic/1';
  function read(text,mode,name='Imported'){
    if(text.length>4194304) fail('limit');
    text=text.replace(/^\uFEFF/,'');
    const set={name,items:[],rules:[]};
    if(mode==='jsonl'){
      for(const [index,line] of text.split(/\r\n?|\n/).entries()){
        if(!line.trim()) continue;
        if(set.items.length===100) fail('limit');
        try{set.items.push({name:name+' '+(set.items.length+1),body:parse(line)})}
        catch(e){fail('line',index+1)}
      }
    }else{
      const o=parse(text);
      if(mode==='json') set.items.push({name,body:o});
      else if(mode==='fixture'){
        shape(o,['format','name','items','rules']);
        if(o.format!==format) fail('formatError');
        Object.assign(set,{name:o.name,items:o.items,rules:o.rules});
      }else if(mode==='openapi'){
        if(kind(o)!=='object'||own(o,'openapi')||own(o,'$ref')||own(o,'examples')===own(o,'content')) fail('examplesError');
        const map=own(o,'content')?o.content?.['application/json']?.examples:o.examples;
        if(kind(map)!=='object') fail('examplesError');
        for(const [key,v] of Object.entries(map)){
          if(kind(v)!=='object'||!own(v,'value')||own(v,'$ref')||own(v,'externalValue')) fail('examplesError');
          set.items.push({name:key,body:v.value});
        }
      }else fail('formatError');
    }
    verify(set);
    if(!set.items.length) fail('empty');
    return {...set,items:set.items.map(x=>({...x})),rules:set.rules.map(r=>({...r}))};
  }
  function encode(set,mode,mask=[]){
    verify(set);
    if(!set.items.length) fail('empty');
    const keys=new Set(mask.map(id));
    const matched=new Set();
    function redact(v){
      if(Array.isArray(v)) return v.map(redact);
      if(kind(v)!=='object') return v;
      const out=Object.create(null);
      for(const [k,x] of Object.entries(v)){
        const value=redact(x);
        if(keys.has(id(k))){out[k]='***';matched.add(id(k))}
        else out[k]=value;
      }
      return out;
    }
    const items=keys.size?set.items.map(x=>({...x,body:redact(x.body)})):set.items;
    if(keys.size!==matched.size) fail('noMatch',[...keys].filter(key=>!matched.has(key)).join(', ').slice(0,90));
    const result=verify({...set,items,rules:keys.size?[]:set.rules});
    const data=mode==='openapi'?{examples:Object.fromEntries(items.map(x=>[x.name,{value:x.body}]))}:{format,...result};
    const text=print(data,true);
    return new TextEncoder().encode(text).length<=4194304?text:print(data);
  }
  // Both code panes use the same traversal. Absent branches occupy a single aligned row.
  function align(a,b){
    const rows=[];
    function pair(a,b,path,depth,key,ca,cb){
      const base={path,depth,key,ca,cb,a,b};
      if(container(a)&&kind(a)===kind(b)&&(Object.keys(a).length||Object.keys(b).length)){
        const array=Array.isArray(a);
        rows.push({...base,mark:array?'[':'{',ca:false,cb:false});
        const keys=[...new Set([...Object.keys(a),...Object.keys(b)])];
        let na=Object.keys(a).length,nb=Object.keys(b).length;
        for(const k of keys){
          const left=own(a,k),right=own(b,k);
          pair(left?a[k]:undefined,right?b[k]:undefined,child(path,k),depth+1,array?undefined:k,left&&--na>0,right&&--nb>0);
        }
        rows.push({...base,mark:array?']':'}',key:undefined});
      }else{
        const status=equal(a,b)?'':a===undefined?'added':b===undefined?'removed':'changed';
        rows.push({...base,status});
      }
    }
    pair(a,b,'',0,undefined,false,false);
    return rows;
  }
  const diff=(a,b)=>align(a,b).filter(x=>x.status);
  return {parse,print,kind,align,diff,merge,remove,restore,verify,read,encode,check,id,fail,types,validName};
})();
if(typeof module!=='undefined') module.exports=Mosaic;
