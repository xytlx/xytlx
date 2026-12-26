'use strict';
// This module is inlined unchanged in the desktop file. It never opens files.
const FlagWicker = (() => {
  const errors = {
    empty:['Add a fragment first.','请先添加片段。'],
    large:['Use up to 64 fragments, 512 KiB and 12,000 lines in total.','最多 64 个片段，合计不超过 512 KiB、12,000 行。'],
    encoding:['Use UTF-8 text with LF or CRLF and no control characters.','请使用 UTF-8 文本和 LF 或 CRLF 换行，移除控制字符。'],
    header:['Use a complete [pattern] header, up to 1,024 characters.','请使用完整的 [匹配模式] 节头，最多 1,024 个字符。'],
    pattern:['Check brackets, escapes and ascending ranges in this pattern.','请检查模式的括号、转义和递增数字范围。'],
    limit:['Pattern too complex. Simplify wildcards or split the input.','模式过于复杂，请简化通配符或拆分输入。'],
    pair:['Expected key = value. Only full-line comments are supported.','请使用 键 = 值，仅支持整行注释。'],
    preamble:['Place this property under a section such as [*].','请把该字段移入 [*] 等节内。'],
    root:['Put root = true, false or unset before the first section.','请在首个节前设置 root，值为 true、false 或 unset。'],
    value:['Unsupported value. Check the spelling and move comments to separate lines.','不支持此值。请核对拼写，将注释放在单独一行。'],
    imports:['Includes and extensions are unsupported. Add the local fragments explicitly.','不支持引用或继承指令，请直接添加本地片段。'],
    path:['Enter a relative file path using / without empty, . or .. segments (max 1,024 characters).','请输入使用 / 的相对文件路径，不含空段、. 或 .. 段，最长 1,024 个字符。']
  };
  function fail(code,loc={}) { throw Object.assign(new Error(errors[code][0]),loc,{code}); }
  const message=(e,lang)=>errors[e.code]?.[lang==='zh-CN'?1:0] ?? e.message;
  const checks = new Map(Object.entries({
    indent_style:/^(tab|space)$/,indent_size:/^(tab|[1-9]\d*)$/,tab_width:/^[1-9]\d*$/,
    end_of_line:/^(lf|crlf|cr)$/,charset:/^(latin1|utf-8(?:-bom)?|utf-16[lb]e)$/,
    trim_trailing_whitespace:/^(true|false)$/,insert_final_newline:/^(true|false)$/,
    spelling_language:/^[a-z]{2}(-[a-z]{2})?$/
  }));
  // Tokenize classes and escapes before considering commas, braces or slashes.
  function compile(glob,loc,budget) {
    const bad=()=>fail('pattern',loc), limit=()=>fail('limit',loc);
    if(!glob || glob.length>1024) fail('header',loc);
    const chars=Array.from(glob), items=[];
    for(let i=0;i<chars.length;i++) {
      const c=chars[i];
      if(c==='\\') {
        if(++i>=chars.length || chars[i]==='/') bad();
        items.push({literal:chars[i]});
      } else if(c==='[') {
        const neg=chars[i+1]==='!';
        if(neg)i++;
        const set=new Set();
        while(++i<chars.length && chars[i]!==']'){
          if(chars[i]==='\\' && ++i>=chars.length)bad();
          set.add(chars[i]);
        }
        if(!set.size || i===chars.length)bad();
        items.push({set,neg});
      } else if(c===']')bad();
      else items.push(c);
    }
    const anchored=items.includes('/');
    let pos=0,work=0;
    function product(a,b) {
      if(a.length*b.length>256)limit();
      const result=[];
      for(const x of a)for(const y of b) {
        work+=x.length+y.length;
        if(work>2000000)limit();
        result.push(x.concat(y));
      }
      return result;
    }
    function sequence(depth){
      if(depth>12)limit();
      let out=[[]];
      while(pos<items.length) {
        let ch=items[pos];
        if(depth&&(ch==='}'||ch===',')) break;
        pos++;
        if(ch==='}')bad();
        if(ch!=='{'){
          for(const row of out)row.push(ch);
          continue;
        }
        const start=pos;
        let parts=sequence(depth+1), multi=false;
        while(items[pos]===',') {
          multi=true;pos++;
          parts.push(...sequence(depth+1));
          if(parts.length>256)limit();
        }
        if(items[pos++]!=='}')bad();
        if(!multi){
          const body=items.slice(start,pos-1).join('');
          const range=/^(-?\d+)\.\.(-?\d+)$/.exec(body);
          if(range){
            const lo=Number(range[1]),hi=Number(range[2]);
            if(!Number.isSafeInteger(lo)||!Number.isSafeInteger(hi)||hi<=lo)bad();
            if(hi-lo>=256)limit();
            parts=Array.from({length:hi-lo+1},(_,i)=>Array.from(String(lo+i)));
          }else{
            if(body.includes('..'))bad();
            parts=parts.map(row=>['{',...row,'}']);
          }
        }
        out=product(out,parts);
      }
      return out;
    }
    const choices=sequence(0).map(row=>{
      if(row[0]==='/') row.shift();
      const tokens=[];
      for(let i=0;i<row.length;i++){
        const t=row[i];
        if(t==='*'&&row[i+1]==='*'){
          if((i===0||row[i-1]==='/')&&row[i+2]==='/'){tokens.push('**/');i+=2;}
          else {tokens.push('**');i++;}
        } else tokens.push(t);
      }
      budget.tokens+=tokens.length+1;
      if(budget.tokens>100000)limit();
      return tokens;
    });
    return {anchored,choices};
  }
  // Each state is a reachable input offset. No user pattern becomes a RegExp.
  function match(tokens,path,budget,loc) {
    const n=path.length;
    if((budget.steps+=(tokens.length+1)*(n+1))>12000000)fail('limit',loc);
    let states=new Set([0]);
    for(const t of tokens) {
      const next=new Set();
      if(t==='*'||t==='**'||t==='**/'){
        let active=false;
        for(let i=0;i<=n;i++){
          if(states.has(i)){active=true;next.add(i);}
          if(!active||i===n)continue;
          if(t==='*'&&path[i]==='/')active=false;
          else if(t!=='**/'||path[i]==='/')next.add(i+1);
        }
      }else for(const i of states){
        if(i===n)continue;
        const c=path[i];
        if(t==='?' ? c!=='/' : t.set ? c!=='/' && t.set.has(c)!==t.neg : (t.literal??t)===c)
          next.add(i+1);
      }
      if(next.size===0)return false;
      states=next;
    }
    return states.has(n);
  }
  function compose(sources) {
    if(!sources.length)fail('empty');
    if(sources.length>64)fail('large');
    const roots=[],sections=[],bodies=[],notes=[],budget={tokens:0};
    let bytes=0,count=0;
    for(const [i,{name,text}] of sources.entries()){
      const origin={layer:i+1,source:name};
      if((bytes+=new TextEncoder().encode(text).length)>524288)fail('large',origin);
      const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
      if((count+=lines.length)>12000)fail('large',origin);
      let current=null;
      const body=[];
      for(const [idx,raw] of lines.entries()){
        const loc={...origin,line:idx+1},s=raw.trim();
        if(/[\0-\x08\x0b-\x1f\x7f\uFEFF]/.test(raw))fail('encoding',loc);
        if(!s||/^[;#]/.test(s)){body.push(raw);continue;}
        if(s.startsWith('[')){
          if(!s.endsWith(']'))fail('header',loc);
          const pattern=s.slice(1,-1);
          current={...loc,pattern,glob:compile(pattern,loc,budget),pairs:[]};
          sections.push(current);body.push(raw);continue;
        }
        const eq=s.indexOf('=');
        if(eq<1)fail('pair',loc);
        const key=s.slice(0,eq).trim().toLowerCase(), original=s.slice(eq+1).trim();
        if(!key||key.length>1024||original.length>4096)fail('pair',loc);
        const lower=original.toLowerCase(),unset=lower==='unset';
        if(/^(include|extends?|import)$/.test(key))fail('imports',loc);
        if(key==='root'){
          if(current||!['true','false','unset'].includes(lower))fail('root',loc);
          roots.push({...loc,key,value:lower,pattern:null});continue;
        }
        if(!current)fail('preamble',loc);
        const check=checks.get(key);
        if(!unset && check && (!check.test(lower) || (/^\d+$/.test(lower)&&!Number.isSafeInteger(+lower))))fail('value',loc);
        if(!check)notes.push({...loc,key});
        const value=unset||check&&key!=='spelling_language'?lower:original;
        current.pairs.push({...loc,key,value,pattern:current.pattern});
        body.push(raw);
      }
      let first=0, end=body.length;
      while(first<end&&!body[first].trim())first++;
      while(end>first&&!body[end-1].trim())end--;
      if(first<end)bodies.push(body.slice(first,end).join('\n'));
    }
    const root=roots.at(-1)?.value==='true';
    if(roots.length)bodies.unshift('root = '+root);
    const text=bodies.join('\n\n')+'\n';
    if(new TextEncoder().encode(text).length>524288||text.split('\n').length>12000)fail('large');
    return {text,root,roots,sections,notes};
  }
  function query(doc,path){
    if(typeof path!=='string'||path.length>1024||/^[a-z]:/i.test(path)||/[\\\0-\x1f]/.test(path)||
      path.split('/').some(p=>!p||p==='.'||p==='..'))fail('path');
    const full=Array.from(path),file=Array.from(path.split('/').at(-1));
    const history=doc.roots.slice(), matches=[],budget={steps:0};
    for(const s of doc.sections){
      if(s.glob.choices.some(row=>match(row,s.glob.anchored?full:file,budget,s))){
        matches.push({source:s.source,layer:s.layer,line:s.line,pattern:s.pattern});
        history.push(...s.pairs);
      }
    }
    const values=Object.create(null),previous=new Map(),conflicts=new Set();
    for(const h of history) {
      if(previous.has(h.key)&&previous.get(h.key)!==h.value)conflicts.add(h.key);
      previous.set(h.key,h.value);
      if(h.key==='root')continue;
      if(h.value==='unset')delete values[h.key];
      else values[h.key]=h.value;
    }
    const size=values.indent_size,tab=Number(values.tab_width)||(size!=='tab'&&Number(size))||null;
    const indent=size==='tab'||(!size&&values.indent_style==='tab')?tab:Number(size)||null;
    return {path,root:doc.root,values,format:{style:values.indent_style??null,indent,tab,eol:values.end_of_line??null},
      conflicts:[...conflicts],history,matches};
  }
  function compare(doc,leftPath,rightPath) {
    const left=query(doc,leftPath).values,right=query(doc,rightPath).values;
    return [...new Set([...Object.keys(left),...Object.keys(right)])].sort()
      .filter(k=>left[k]!==right[k]).map(key=>({key,left:left[key]??null,right:right[key]??null}));
  }
  return {compose,query,compare,message};
})();
if(typeof module==='object')module.exports=FlagWicker;
