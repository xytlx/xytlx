'use strict';
const Ripple=(()=>{
  const limit=2*1024*1024;
  const enc=new TextEncoder();
  const fields=['system','tools','messages'];
  const fail=(code='syntax',line=0)=>{throw Object.assign(new Error(code),{code,line})};
  const child=(o,k)=>o?.pairs?.find(p=>p.key===k)?.node;
  const keys=o=>o?.pairs?.map(p=>p.key)||[];
  const pathKey=k=>k.replaceAll('~','~0').replaceAll('/','~1');
  const object=pairs=>({type:'object',pairs,raw:'{'+pairs.map(p=>p.spelling+':'+p.node.raw).join(',')+'}'});

  // Keep the spelling of numbers, escapes and keys. Object enumeration would sort integer keys.
  function tree(text){
    const token=/[ \n\r\t]*("(?:[^"\\\x00-\x1f]|\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}[\],:])/y;
    let at=0, count=0;
    function next(){
      token.lastIndex=at;
      const found=token.exec(text);
      if(!found) fail();
      at=token.lastIndex;
      return found[1];
    }
    function visit(t,depth){
      if(depth>64 || ++count>100000) fail('large');
      if(t==='{'){
        const pairs=[],seen=new Set();
        let key=next();
        if(key==='}')return object([]);
        while(true){
          if(key[0]!=='"'||next()!==':') fail();
          const k=JSON.parse(key);
          if(seen.has(k))fail('duplicate');
          seen.add(k);
          pairs.push({key:k,spelling:key,node:visit(next(),depth+1)});
          const end=next();
          if(end==='}')return object(pairs);
          if(end!==',')fail();
          key=next();
        }
      }
      if(t==='['){
        const items=[];
        let v=next();
        if(v!==']')while(true){
          items.push(visit(v,depth+1));
          const end=next();
          if(end===']')break;
          if(end!==',')fail();
          v=next();
        }
        return {type:'array',items,raw:'['+items.map(n=>n.raw).join(',')+']'};
      }
      if(/^[\]},:]$/.test(t)) fail();
      const value=JSON.parse(t);
      return {type:value===null?'null':typeof value,value,raw:t};
    }
    const root=visit(next(),0);
    if(/[^ \t\r\n]/.test(text.slice(at)))fail();
    return root;
  }
  function format(o,level=0){
    if(!o.pairs&&!o.items)return o.raw;
    const indent='  '.repeat(level);
    const inner=o.pairs?o.pairs.map(p=>p.spelling+': '+format(p.node,level+1)):o.items.map(v=>format(v,level+1));
    return inner.length?o.raw[0]+'\n'+indent+'  '+inner.join(',\n'+indent+'  ')+'\n'+indent+o.raw.at(-1):o.raw;
  }
  function instant(t){
    if(typeof t==='number' && Number.isSafeInteger(t) && t>=0 && t<=8640000000000000) return t<1e11?t*1000:t;
    const m=typeof t==='string'&&/^(\d{4})-(\d\d)-(\d\d)T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/.exec(t);
    if(!m || Number(m[2])<1||Number(m[2])>12||Number(m[3])<1||Number(m[3])>new Date(Date.UTC(+m[1],+m[2],0)).getUTCDate())return null;
    const n=Date.parse(t);
    return Number.isFinite(n)?n:null;
  }
  function record(root,isTrial=false){
    const request=child(root,'request')??root;
    const body=child(request,'body')??request;
    if(!body.pairs)fail('shape');
    const prompt=object(body.pairs.filter(p=>fields.includes(p.key)));
    const blocks=[];
    function add(path,node,role=''){
      blocks.push({path,node,role,field:path.split('/')[1]});
    }
    for(const {key,node} of prompt.pairs){
      if(key==='system'&&node.type==='string'){add('/system',node);continue}
      if(!node.items)fail('shape');
      if(!node.items.length && key==='messages')fail('shape');
      if(!node.items.length)add('/'+key,node);
      node.items.forEach((v,i)=>{
        const path='/'+key+'/'+i;
        if(key==='tools'){
          if(!v.pairs?.length)fail('shape');
          add(path,v);return;
        }
        if(key==='system'){
          if(!v.pairs?.length&&v.type!=='string')fail('shape');
          add(path,v);return;
        }
        const role=child(v,'role')?.value,c=child(v,'content');
        const calls=child(v,'tool_calls')?.items;
        if(typeof role!=='string'||!role.trim()||
          !(c?.type==='string'||c?.items?.length||((!c||c.type==='null')&&calls?.length)))fail('shape');
        if(!c?.items){add(path,v,role);return}
        // Header retains the position of the array without repeating its contents.
        add(path,object(v.pairs.map(p=>p.key==='content'?{...p,node:{raw:'[]'}}:p)),role);
        c.items.forEach((item,j)=>{
          if(item.type!=='string'&&!item.pairs?.length)fail('shape');
          add(path+'/content/'+j,item,role);
        });
      });
    }
    if(!blocks.length||!prompt.pairs.some(p=>p.node.type==='string'||p.node.items?.length))fail('shape');
    if(blocks.length>3000)fail('large');
    const res=child(root,'response');
    const sources=[child(root,'usage'),child(res,'usage'),child(child(res,'body'),'usage'),child(child(root,'message'),'usage'),root,child(request,'usage'),child(body,'usage'),body];
    function count(key){
      if(isTrial)return null;
      for(const obj of sources){
        const n=child(obj,key);
        if(n)return n.type==='number'&&Number.isSafeInteger(n.value)&&n.value>=0?n.value:null;
      }
      return null;
    }
    const ts=child(root,'timestamp')??child(root,'time')??child(root,'created_at')??child(request,'timestamp')??child(body,'timestamp');
    return {source:root.raw,prompt,body,blocks,bytes:enc.encode(prompt.raw),model:child(body,'model')?.raw,
      stamp:isTrial?null:instant(ts?.value),read:count('cache_read_input_tokens'),write:count('cache_creation_input_tokens')};
  }
  function parse(input){
    if(input.length>limit||enc.encode(input).length>limit)fail('large');
    const text=input.replace(/^\ufeff/,'');
    if(!text.trim())fail('empty');
    const result=[];
    function accept(root,index){
      if(result.length>=500)fail('large');
      try{result.push(record(root))}catch(e){e.line=index;throw e}
    }
    let root;
    try{root=tree(text)}catch(e){
      if(e.code!=='syntax'||!text.includes('\n')||text.trimStart()[0]==='[')throw e;
      const lines=text.split('\n');
      for(let i=0;i<lines.length;i++)if(lines[i].trim()){
        try{accept(tree(lines[i]),i+1)}catch(err){err.line=i+1;throw err}
      }
      return result;
    }
    if(root.items){
      if(!root.items.length)fail('empty');
      root.items.forEach((item,i)=>accept(item,i+1));
    }else accept(root,1);
    return result;
  }
  function combine(files){
    if(files.length>500)fail('large');
    const lines=[];
    for(const [i,data] of files.entries()){
      try{
        for(const r of parse(data)){
          lines.push(r.source);
          if(lines.length>500)fail('large');
        }
      }catch(error){error.file=i+1;throw error}
    }
    return lines.join('\n');
  }
  function trial(input){
    if(enc.encode(input).length>limit)fail('large');
    return record(tree(input),true);
  }
  function time(x,y,ttl){
    if(x.stamp===null||y.stamp===null)return {gap:null,state:'unknown'};
    const gap=(y.stamp-x.stamp)/1000;
    return {gap,state:gap<0?'reversed':gap<ttl?'inside':'outside'};
  }
  function locate(x,y,path='',orders=[[],[]]){
    if(x?.raw===y?.raw)return {path:'',kind:'equal',orders};
    if(x?.pairs&&y?.pairs){
      orders=[keys(x),keys(y)];
      for(let i=0;i<Math.max(x.pairs.length,y.pairs.length);i++){
        const a=x.pairs[i],b=y.pairs[i];
        if(!a||!b||a.spelling!==b.spelling){
          const set=new Set(orders[0]);
          const reordered=a?.key!==b?.key&&orders[1].length===set.size&&orders[1].every(key=>set.has(key));
          return {path:path||'/',kind:reordered?'order':'field',orders};
        }
        if(a.node.raw!==b.node.raw)return locate(a.node,b.node,path+'/'+pathKey(a.key),orders);
      }
    }
    if(x?.items&&y?.items){
      for(let i=0;i<Math.max(x.items.length,y.items.length);i++){
        const a=x.items[i],b=y.items[i],p=path+'/'+i;
        if(!a||!b)return {path:p,kind:a?'remove':'append',orders};
        if(a.raw!==b.raw)return locate(a,b,p,orders);
      }
    }
    return {path,kind:'value',orders,values:[x.raw,y.raw]};
  }
  function compare(x,y){
    let prefix=0;
    while(prefix<Math.min(x.bytes.length,y.bytes.length)&&x.bytes[prefix]===y.bytes[prefix])prefix++;
    const detail=locate(x.prompt,y.prompt);
    const names=z=>new Map(z.prompt.pairs.map(p=>[p.key,p.spelling]));
    const left=names(x),right=names(y);
    const rows=Array.from({length:Math.max(x.blocks.length,y.blocks.length)},(_,i)=>{
      const a=x.blocks[i],b=y.blocks[i];
      const spellingChanged=a&&b&&a.field===b.field&&x.blocks[i-1]?.field!==a.field&&left.get(a.field)!==right.get(b.field);
      return {a,b,path:(a??b).path,same:!spellingChanged&&a?.path===b?.path&&a?.node.raw===b?.node.raw};
    });
    const first=rows.findIndex(r=>!r.same);
    return {...detail,prefix,first,rows};
  }
  function report(diff,a,b){
    return {requests:[a,b],firstByte:diff.kind==='equal'?null:diff.prefix,
      blocks:diff.rows.flatMap((row,i)=>row.same?[]:[i+1])};
  }
  return {parse,compare,time,trial,report,format,limit,combine};
})();
if(typeof module!=='undefined')module.exports=Ripple;
