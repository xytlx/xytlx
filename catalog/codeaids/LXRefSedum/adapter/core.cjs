'use strict';

// The two entry points use this same bounded, single-document reader.
const RefSedum = (() => {
  const MAX = 65536;
  const enc = new TextEncoder();
  const bytes = s => enc.encode(s).length;
  const messages = {
    empty:['Paste a block mapping or list to begin.','请先粘贴块式映射或列表。'],
    type:['Provide YAML as text.','请提供 YAML 文本。'],
    size:['Use a UTF-8 document up to 64 KiB.','请使用不超过 64 KiB 的 UTF-8 文档。'],
    indent:['Check the block alignment. Indent with spaces.','请用空格缩进并检查块对齐。'],
    quote:['Check quotes and escapes. Use JSON escapes in double quotes.','请检查引号，双引号内使用 JSON 转义。'],
    unsupported:['Unsupported syntax. Use one block document and single-line values without tags.','语法超出范围。请使用单个块式文档和无标签的单行值。'],
    key:['Use a string key followed by a colon and a space. Quote numeric keys.','键需为字符串，冒号后留空格。数字键请加引号。'],
    duplicateAnchor:['This anchor name is already defined. Rename one definition.','锚点重名，请修改其中一个名称。'],
    duplicateKey:['Repeated key in this mapping. Keep one entry per key.','同一映射中键重复，请每个键只保留一项。'],
    alias:['Use a single alias or a valid anchor name.','请使用单独的别名或有效的锚点名称。'],
    unknown:['Unknown alias. Define its anchor above this line.','找不到别名对应的锚点，请先在上方定义。'],
    cycle:['Recursive reference. Remove the link back to its own anchor.','引用形成循环，请移除指回自身的别名。'],
    merge:['Merge a mapping alias or a list of mapping aliases.','请用映射别名或映射别名列表进行合并。'],
    depth:['Reduce nesting to 32 levels.','请将嵌套深度减少到 32 层以内。'],
    limit:['Expansion or trace limit reached. Split the input or reduce reuse.','展开或追踪超限，请拆分文档或减少重复引用。']
  };
  function fail(code,line) {
    throw Object.assign(new Error(messages[code][0]),{code,line});
  }
  function diagnostic(e,lang) {
    const code = Object.hasOwn(messages,e.code) ? e.code : 'unsupported';
    return {code,line:e.line || 1,message:messages[code][lang==='zh-CN'?1:0]};
  }
  const sequence = s => /^-(?: |$)/.test(s);
  const pointer = (parent,k) => parent+'/'+String(k).replace(/~/g,'~0').replace(/\//g,'~1');
  const quoted = s => s.startsWith('"') || s.startsWith("'");
  const stringToken = s => JSON.stringify(s).replace(/[\u0085\u2028\u2029\u007f-\u009f\ufeff]/g,
    c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  function unquote(s,line) {
    if (/^'(?:[^']|'')*'$/.test(s)) return s.slice(1,-1).replace(/''/g,"'");
    if (s[0]==='"') {
      try {
        const v=JSON.parse(s);
        if (typeof v==='string' && !/[\ud800-\udfff]/u.test(v)) return v;
      } catch {}
    }
    fail('quote',line);
  }
  // Detect a key separator only outside a quoted token. A # in a URL is data.
  function scan(s,line) {
    let q='', split=-1, start=true;
    for(let i=0;i<s.length;i++){
      const c=s[i];
      if(q){
        if(q==='"' && c==='\\') i++;
        else if(c===q){
          if(q==="'" && s[i+1]==="'") i++;
          else q='';
        }
      } else if(c==='#' && (i===0 || s[i-1]===' ')){
        s=s.slice(0,i); break;
      } else if(c===':' && (!s[i+1] || s[i+1]===' ')){
        if(split>=0) fail('unsupported',line);
        split=i; start=true;
      } else if(start && c!==' '){
        if(c==='"'||c==="'") q=c;
        if(c==='&') {while(i+1<s.length && s[i+1]!==' ') i++;}
        else if(c!=='-'||s[i+1]!==' ') start=false;
      }
    }
    if(q) fail('quote',line);
    return {s:s.replace(/ +$/,''), split};
  }
  function lex(input) {
    if(typeof input!=='string') fail('type',1);
    if(input.length>MAX || bytes(input)>MAX) fail('size',1);
    const lines=input.replace(/^\ufeff/,'').split(/\r\n?|\n/);
    const tokens=[];
    let opened=false,ended=false;
    for(let i=0;i<lines.length;i++){
      const raw=lines[i], line=i+1;
      if(raw.includes('\t')) fail('indent',line);
      if(/[\x00-\x1f\x7f-\x9f\u2028\u2029\ufeff\ud800-\udfff]/u.test(raw)) fail('unsupported',line);
      const indent=raw.match(/^ */)[0].length;
      const {s,split}=scan(raw.slice(indent),line);
      if(!s) continue;
      if(ended) fail('unsupported',line);
      if(!indent && s==='---' && !tokens.length && !opened){opened=true;continue;}
      if(!indent && s==='...' && tokens.length){ended=true;continue;}
      if(/^(?:%|---(?: |$)|\.\.\.(?: |$))/.test(s)) fail('unsupported',line);
      if(tokens.length>=2048) fail('limit',line);
      if(sequence(s) && split>=0){
        const offset=s.match(/^- +/)[0].length;
        tokens.push({indent,s:'-',line,split:-1});
        tokens.push({indent:indent+offset,s:s.slice(offset),line,split:split-offset});
      } else tokens.push({indent,s,split,line});
    }
    if(!tokens.length) fail('empty',1);
    return tokens;
  }
  function scalar(s,line) {
    if(quoted(s)) return stringToken(unquote(s,line));
    if(!s || /^(?:~|null|Null|NULL)$/.test(s)) return 'null';
    if(/^(?:true|True|TRUE|false|False|FALSE)$/.test(s)) return s.toLowerCase();
    if(/^[+-]?(?:(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?)$/.test(s) ||
      /^0(?:o[0-7]+|x[0-9a-fA-F]+)$/.test(s)) return s;
    if(s==='{}'||s==='[]') return s;
    if(/^(?:[!%|>{}\[\],@&*#\x60]|[-?:](?: |$)|[+-]?\.(?:inf|nan)$)/i.test(s) ||
       /:(?: |$)/.test(s) || s.trim()!==s) fail('unsupported',line);
    return stringToken(s);
  }
  function keyToken(k) {
    return /^[\p{L}_][\p{L}0-9_.-]*$/u.test(k) &&
      !/^(?:y|n|on|off|yes|no|true|false|null)$/i.test(k) ? k : stringToken(k);
  }
  const link=(to,hop)=>({to,hop,line:hop.line});
  function expand(input) {
    const tokens=lex(input), anchors=new Map();
    let index=0, work=0, aliases=0, merges=0;
    function charge(line,n=1) {
      work+=n;
      if(work>16000) fail('limit',line);
    }
    function alias(s,line) {
      if(!/^\*[a-zA-Z0-9_.-]{1,80}$/.test(s)) fail('alias',line);
      const name=s.slice(1);
      if(!anchors.has(name)) fail('unknown',line);
      if(!anchors.get(name)) fail('cycle',line);
      aliases++;
      return link(anchors.get(name),{kind:'alias',line,anchor:name,anchorLine:anchors.get(name).line});
    }
    function value(s,t,level,merge=false){
      const {line,indent}=t;
      let name;
      if(s.startsWith('&')){
        const match=/^&([a-zA-Z0-9_.-]{1,80})(?: +|$)/.exec(s);
        if(!match || merge) fail('alias',line);
        name=match[1];
        if(anchors.has(name)) fail('duplicateAnchor',line);
        anchors.set(name,null);
        s=s.slice(match[0].length);
        if(/^[&*]/.test(s)) fail('alias',line);
      }
      let item;
      const flatList=!sequence(t.s) && tokens[index]?.indent===indent && sequence(tokens[index].s);
      if(!s && flatList) item=block(indent,level+1,line,true);
      else if(!s && tokens[index]?.indent>indent) item=block(tokens[index].indent,level+1,line);
      else if(s.startsWith('*')) item=alias(s,line);
      else if(merge && s.startsWith('[') && s.endsWith(']')){
        const list=s.slice(1,-1).split(',').map(x=>alias(x.trim(),line));
        item={list,line};
      } else item={val:scalar(s,line),line};
      if(name) anchors.set(name,item);
      return item;
    }
    function block(indent,level,line,flatList=false){
      const first=tokens[index], isList=sequence(first.s);
      if(level>32) fail('depth',first.line);
      const list=[], explicit=new Map(), sources=[], order=new Set(), used=new Set();
      while(index<tokens.length && tokens[index].indent>=indent){
        if(flatList && tokens[index].indent===indent && !sequence(tokens[index].s)) break;
        const t=tokens[index++];
        if(t.indent!==indent || sequence(t.s)!==isList) fail('indent',t.line);
        if(isList){
          list.push(value(t.s.slice(1).trimStart(),t,level));
          continue;
        }
        if(t.split<=0) fail('key',t.line);
        const raw=t.s.slice(0,t.split).trimEnd(), merge=raw==='<<';
        const k=quoted(raw)?unquote(raw,t.line):raw;
        if(!k || k.length>256 || (!quoted(raw) && scalar(raw,t.line)[0]!=='"')) fail('key',t.line);
        if(used.has(k)) fail('duplicateKey',t.line);
        used.add(k);
        const item=value(t.s.slice(t.split+1).trimStart(),t,level,merge);
        if(!merge) { explicit.set(k,item);order.add(k);continue; }
        merges++;
        for(const ref of item.list || [item]){
          if(ref.to?.val==='{}') continue;
          if(!ref.to?.map) fail('merge',ref.line);
          const hop={...ref.hop,kind:'merge'};
          sources.push({map:ref.to.map,hop});
          charge(ref.line,ref.to.map.size);
          for(const key of ref.to.map.keys()) order.add(key);
        }
      }
      if(isList) return {line,list};
      const choices=new Map([...order].map(k=>[k,explicit.has(k)?[explicit.get(k)]:[]]));
      for(const src of sources){
        for(const [k,v] of src.map) choices.get(k).push(link(v,src.hop));
      }
      const map=new Map();
      for(const [k,[winner,...others]] of choices){
        map.set(k,others.length?{to:winner,others,line:winner.line}:winner);
      }
      return map.size?{line,map}:{line,val:'{}'};
    }
    if(tokens[0].indent!==0) fail('indent',tokens[0].line);
    const root=block(0,0,1);
    if(index!==tokens.length) fail('indent',tokens[index].line);
    // Charge masked branches too. Prefix paths and links belong to the use site,
    // while the definition line is retained by the target node.
    const rows=[],out=[];
    let rendered=0,report=0;
    function visit(node,path,prefix,depth,via,hidden=null){
      if(depth>32) fail('depth',node.line);
      const alternatives=[];
      while(node.to){
        charge(node.line);
        if(node.others) alternatives.push({others:node.others,via});
        if(node.hop) via=via.concat(node.hop);
        if(via.length>32) fail('depth',node.line);
        node=node.to;
      }
      charge(node.line);
      const entry={path,sourceLine:node.line,value:node.val??null,via};
      report+=JSON.stringify(entry).length+60;
      if(report>1000000) fail('limit',node.line);
      if(hidden) hidden.push(entry);
      else {
        const text='  '.repeat(depth-1)+prefix+(node.val===undefined?'':' '+node.val);
        rendered+=bytes(text)+1;
        if(rendered>MAX || rows.length>=2048) fail('limit',node.line);
        out.push(text);
        rows.push(entry);
        entry.outputLine=rows.length;
        entry.shadowed=[];
      }
      for(let i=alternatives.length-1;i>=0;i--){
        const alt=alternatives[i];
        for(const other of alt.others) visit(other,path,prefix,depth,alt.via,hidden||entry.shadowed);
      }
      children(node,path,depth,via,hidden);
    }
    function children(n,path,depth,via,hidden){
      if(n.map) for(const [k,v] of n.map) visit(v,pointer(path,k),keyToken(k)+':',depth+1,via,hidden);
      if(n.list) n.list.forEach((v,i)=>visit(v,pointer(path,i),'-',depth+1,via,hidden));
    }
    children(root,'',0,[],null);
    return {yaml:out.join('\n')+'\n',rows,stats:{anchors:anchors.size,aliases,merges,
      inherited:rows.filter(r=>r.via.length).length,overrides:rows.filter(r=>r.shadowed.length).length}};
  }
  return {expand,diagnostic,MAX};
})();
if(typeof module!=='undefined') module.exports=RefSedum;
