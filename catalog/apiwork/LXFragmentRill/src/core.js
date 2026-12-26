'use strict';
// All offsets address the original UTF-16 string. No token is re-encoded.
const Rill = (() => {
  const newline = /\r\n|[\r\n]/g;
  function problem(code, line) {
    throw Object.assign(new Error(code),{code,line});
  }
  function lex(text) {
    const tokens=[];
    const simple= /#[^\r\n]*|[_A-Za-z][_0-9A-Za-z]*|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|\.\.\.|[!$&():=@[\]{|},]/y;
    let line=1;
    for(let i=0;i<text.length;) {
      const c=text[i];
      if(c==='\r'||c==='\n') {
        if(c==='\r'&&text[i+1]==='\n') i++;
        line++; i++; continue;
      }
      if(' \t\uFEFF'.includes(c)){i++;continue;}
      const start=i, first=line;
      let type;
      if(c==='"'){
        type='string';
        const block=text.startsWith('"""',i);
        const delimiter=block?'"""':'"';
        i+=delimiter.length;
        while(i<text.length&&!text.startsWith(delimiter,i)){
          if(block&&text.startsWith('\\"""',i)){ i+=4; continue; }
          if(!block){
            if(text[i]==='\\') i++;
            if(/[\r\n]/.test(text[i])) problem('string',first);
          }
          i++;
        }
        if(i>=text.length) problem('string',first);
        i+=delimiter.length;
        if(block) line+=(text.slice(start,i).match(newline)||[]).length;
      } else {
        simple.lastIndex=i;
        if(!simple.test(text)) problem('syntax',line);
        i=simple.lastIndex;
        type=c==='#'?'comment':/[_A-Za-z]/.test(c)?'name':/[-0-9]/.test(c)?'number':'punct';
      }
      if(tokens.length>=150000) problem('limit',first);
      tokens.push({type,start,end:i,line:first,value:text.slice(start,i)});
    }
    return tokens;
  }

  function parse(text,file) {
    const parts=lex(text).filter(t=>t.type!=='comment'&&t.value!==',');
    const defs=[];
    let i=0;
    const at=()=>parts[i]?.value;
    const name=()=>parts[i]?.type==='name';
    const fail=()=>problem('syntax',parts[i]?.line||parts[i-1]?.line||1);
    while(i<parts.length) {
      const start=parts[i];
      const short=at()==='{';
      const kind=short?'query':at();
      if(!['fragment','query','mutation','subscription'].includes(kind))fail();
      if(!short)i++;
      const id=name()?parts[i++].value:'';
      if(kind==='fragment'){
        if(!id||id==='on'||at()!=='on')fail();
        i++;
        if(!name())fail();
        i++;
      }
      // Skip balanced argument and variable values before the selection set.
      const stack=[], refs=[];
      let body=false, last;
      while(i<parts.length){
        const token=parts[i++], v=token.value;
        if(!stack.length&&!body){
          if(v==='{') body=true;
          else if(v==='@'&&name()){i++;continue;}
          else if(v!=='(') problem('syntax',token.line);
        }
        if(v==='{'||v==='('||v==='['){
          // Empty input objects inside arguments are valid. Empty selections are not.
          if(v==='{'&&at()==='}'&&!stack.includes(')'))problem('syntax',token.line);
          stack.push(v==='{'?'}':v==='('?')':']');
          if(stack.length>256)problem('limit',token.line);
        } else if(v==='}'||v===')'||v===']'){
          if(stack.pop()!==v)problem('syntax',token.line);
          if(body&&!stack.length){last=token;break;}
        } else if(v==='...'&&body){
          if(name()&&at()!=='on')refs.push({name:at(),file,line:token.line});
          else if(!['on','{','@'].includes(at()))problem('syntax',token.line);
        }
      }
      if(!last)problem('syntax',stack.length?parts[i-1].line:start.line);
      defs.push({file,kind,name:id,refs,line:start.line,raw:text.slice(start.start,last.end)});
    }
    return defs;
  }

  function analyze(files,index=0){
    const ops=[], fragments=[], issues=[], byName=new Map(), byOp=new Map();
    const groups=(map,d)=>{
      if(!map.has(d.name))map.set(d.name,[]);
      map.get(d.name).push(d);
    };
    let broken=false;
    files.forEach(({text},file)=>{
      try{
        const parsed=parse(text,file);
        for(const d of parsed){
          if(d.kind==='fragment'){fragments.push(d);groups(byName,d);}
          else {ops.push(d);if(d.name)groups(byOp,d);}
        }
      }catch(e){
        if(!e.line)throw e;
        issues.push({code:e.code,line:e.line,file,name:''});
        broken=true;
      }
    });
    const selected=ops[index]||ops[0];
    const order=[], parents=new Map(), reached=new Set();
    for(const map of [byName,byOp]){
      for(const bucket of map.values())if(bucket.length>1){
        for(const d of bucket)issues.push({code:'duplicate',file:d.file,line:d.line,name:d.name,owner:d});
      }
    }
    // A stack frame holds the next edge, so even very deep chains are safe.
    const done=new Set(), active=new Map();
    function visit(root,chosen,used){
      if(!root||done.has(root))return;
      const path=[];
      function enter(node,parent){
        if(used)reached.add(node);
        if(chosen){order.push(node);parents.set(node,parent);}
        active.set(node,path.length);
        path.push({node,next:0});
      }
      enter(root,null);
      while(path.length){
        const frame=path.at(-1), d=frame.node, ref=d.refs[frame.next++];
        if(!ref){
          done.add(d);active.delete(d);path.pop();
          continue;
        }
        const matches=byName.get(ref.name);
        if(!matches||matches.length>1){
          issues.push({...ref,code:matches?'ambiguous':'missing',owner:d});
          continue;
        }
        const target=matches[0];
        if(active.has(target)){
          const start=active.get(target);
          const names=path.slice(start,start+8).map(f=>f.node.name);
          if(start+8<path.length)names.push('…');
          issues.push({...ref,code:'cycle',name:names.concat(ref.name).join(' → '),owner:d});
        } else if(!done.has(target))enter(target,d);
      }
    }
    visit(selected,true,true);
    for(const op of ops)visit(op,false,true);
    for(const d of fragments){
      if(!reached.has(d)&&byName.get(d.name).length===1)
        issues.push({file:d.file,line:d.line,name:d.name,code:'unused',owner:d});
      visit(d,false,false);
    }
    const blocked=issues.filter(e=>!e.owner||parents.has(e.owner));
    return {ops,fragments,selected,order,issues,blocked,parents,ok:!!selected&&!broken&&!blocked.length};
  }

  function pretty(text){
    let out='',depth=0,args=0,prev='',lastLine=0,force=false;
    const space=()=>{if(out&&!out.endsWith('\n'))out+=' ';};
    const next=()=>{if(out)out+='\n'+'  '.repeat(depth);};
    for(const t of lex(text)){
      const v=t.value;
      if(t.type==='comment'){
        if(force||t.line>lastLine)next();else space();
        out+=v;force=true;lastLine=t.line;continue;
      }
      const close=v==='}'&&!args;
      if(close)depth--;
      const field=depth&&!args&&(t.type==='name'||v==='...')&&
        !['@',':','$','...','on'].includes(prev);
      if(force||close||field||(!args&&prev==='{')) next();
      else if(prev&&![',',':','!',')',']','('].includes(v)&&
        !['(','[','{','$','@'].includes(prev)&&
        !(v==='}'&&args)&&!(prev==='...'&&v!=='on'&&t.type==='name')) space();
      out+=v;
      if(v==='('||v==='[')args++;
      if(v===')'||v===']')args--;
      if(v==='{'&&!args)depth++;
      force=false;prev=v;lastLine=t.line+(t.value.match(newline)||[]).length;
    }
    return out;
  }
  function output(result,format=false){
    if(!result.ok)throw new Error('blocked');
    return result.order.map(d=>format?pretty(d.raw):d.raw).join('\n\n')+'\n';
  }
  const save=(files,index)=>JSON.stringify({format:'LXFragmentRill/1',files,index});
  function validate(files){
    if(!Array.isArray(files)||files.length>100||files.some(f=>!f||
      typeof f.name!=='string'||!f.name.trim()||f.name.length>255||/[/\\\0-\x1f]/.test(f.name)||
      typeof f.text!=='string'||f.text.includes('\0'))||
      files.reduce((n,f)=>n+f.text.length,0)>500000)throw new Error('invalid');
    return files.map(({name,text})=>({name,text}));
  }
  function open(data){
    const {format,files,index}=JSON.parse(data);
    if(format!=='LXFragmentRill/1'||!Number.isSafeInteger(index)||index<0)throw new Error('invalid');
    return {files:validate(files),index};
  }
  return {lex,analyze,pretty,output,save,open,validate};
})();
if(typeof module!=='undefined')module.exports=Rill;
