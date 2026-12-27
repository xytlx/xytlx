'use strict';
// The browser and stdio adapter run the same bounded, data-only parser.
const Glint = (() => {
  const MAX = 65536;
  const messages = {
    syntax: ['Check punctuation, quoting and the value here.', '请检查这里的标点、引号和取值。'],
    empty: ['Enter one document to convert.', '请输入一份文档。'],
    indent: ['Align sibling entries with spaces. Give each key a value.', '用空格对齐同级条目，每个键都需要值。'],
    duplicate: ['Duplicate key. Rename or remove this entry.', '键名重复。请重命名或移除这一项。'],
    key: ['Reserved key. Choose a different name.', '此键名受限。请改用其他名称。'],
    keyType: ['Use a string key. Quote names that look like values.', '键必须是字符串。看似数值或关键字的名称请加引号。'],
    unsupported: ['Use one document without tags, anchors, aliases or directives.', '只支持单文档，请移除标签、锚点、别名和指令。'],
    ambiguous: ['Ambiguous value. Quote text or use a JSON literal.', '取值有歧义。文本请加引号，其他值请用 JSON 字面量。'],
    precision: ['Number could change. Quote it to keep the exact digits as text.', '数字可能变值。若要逐位保留，请加引号作为文本。'],
    unicode: ['Use valid Unicode. Escape control characters in double quotes.', '请使用有效的 Unicode，在双引号内转义控制字符。'],
    depth: ['Nesting exceeds 32 levels. Split the document.', '嵌套超过 32 层，请拆分文档。'],
    limit: ['Document, output or path limit reached. Split the data.', '文档、输出或路径超限，请拆分数据。'],
    mismatch: ['The read-back check failed. No output was released.', '回读结构不一致，已阻止输出。'],
    input: ['Choose yaml or json and supply text.', '请选择 yaml 或 json，并传入文本。'],
    comment: ['JSON drops this comment. Keep the original.', 'JSON 会丢失这条注释，请保留原文。'],
    quoted: ['Quotes keep this value as text.', '引号让这个值保持为字符串。'],
    block: ['Block style is lost. The decoded text is preserved.', '块样式会丢失，解析后的文本保留。'],
    number: ['Number spelling changes. The decimal value is preserved.', '数字写法会改变，十进制数值保持不变。']
  };
  const describe = (code, lang) => (messages[code] || messages.syntax)[lang === 'zh-CN' ? 1 : 0];
  const num = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
  const reserved = /^(?:y|n|yes|no|on|off|true|false|null|~|[-+]?\.(?:inf|nan)|[-+]?(?:infinity|nan))$/i;
  const looksTyped = s => reserved.test(s) || /^[-+]?(?:\d|\.\d)/.test(s);
  const typeOf = x => x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x;
  const child = (path,key) => path + (/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(key) ? '.'+key : '['+JSON.stringify(key)+']');
  const illegal = /[\uD800-\uDFFF]/u;
  const fail = (code, line=1, column=1) => {
    throw Object.assign(new Error(describe(code)), {code,line,column});
  };
  // Compare base-ten significant digits and exponent, not already-rounded floats.
  function decimal(s) {
    const [m, pow='0'] = s.replace(/^-/,'').toLowerCase().split('e');
    const digits = m.replace('.','').replace(/^0+/,'');
    if (!digits) return '0';
    let end=digits.length;
    while(end && digits[end-1]==='0') end--;
    const sig=digits.slice(0,end);
    return sig+'e'+(Number(pow) - (m.split('.')[1] || '').length + digits.length - sig.length);
  }
  const yamlNumber=v=>String(v).replace(/^(-?\d+)e/,(_,mantissa)=>mantissa+'.0e');
  function parse(from, raw) {
    if (!['json','yaml'].includes(from) || typeof raw !== 'string') fail('input');
    if (raw.length > MAX) fail('limit');
    const text = raw.replace(/\r\n?/g,'\n');
    const types=[], warnings=[];
    let pathSize=0;
    function track(type,path,line,column,depth) {
      if (depth>32) fail('depth',line,column);
      pathSize+=path.length;
      if (types.length>=2000 || path.length>1024 || pathSize>131072) fail('limit',line,column);
      types.push({path,type,line,column});
    }
    function warn(code,path,line,column) {
      if (warnings.length>=2000) fail('limit',line,column);
      warnings.push({code,path,line,column});
    }
    function keyCheck(obj,key,l,c){
      if (illegal.test(key)) fail('unicode',l,c);
      if (['__proto__','constructor','prototype','<<'].includes(key)) fail('key',l,c);
      if (Object.hasOwn(obj,key)) fail('duplicate',l,c);
    }
    function scalar(s,path,l,c,depth,yaml=false) {
      let v;
      if (s[0]==='"') {
        try { v=JSON.parse(s); } catch { fail('syntax',l,c); }
      } else if (yaml && s[0]==="'") {
        if (!/^'(?:[^']|'')*'$/.test(s)) fail('syntax',l,c);
        v=s.slice(1,-1).replace(/''/g,"'");
      } else if (s==='true'||s==='false'||s==='null') v=JSON.parse(s);
      else if (num.test(s)) {
        v=Number(s);
        if (!Number.isFinite(v) || Object.is(v,-0) || Math.abs(v)>Number.MAX_SAFE_INTEGER ||
            decimal(s)!==decimal(String(v))) fail('precision',l,c);
        if ((from==='json'?yamlNumber(v):String(v))!==s) warn('number',path,l,c);
      } else if (!yaml) fail('syntax',l,c);
      else {
        if (/^[!&*%]|^(?:---|\.\.\.)(?: |$)/.test(s)) fail('unsupported',l,c);
        if (s==='=' || looksTyped(s)) fail('ambiguous',l,c);
        if (!s || /^[?@`|>{}\[\],#]|^[-:](?: |$)|:(?: |$)|\t/.test(s)) fail('syntax',l,c);
        v=s;
      }
      if (typeof v==='string') {
        if (illegal.test(v)) fail('unicode',l,c);
        if (looksTyped(v)) warn('quoted',path,l,c);
      }
      track(typeOf(v),path,l,c,depth);
      return v;
    }
    // Strict JSON lexer. Object keys are checked before insertion.
    function json(src,path,depth,line,col) {
      let at=0;
      const error=()=>fail('syntax',line,col);
      function take(){
        const ch=src[at++];
        if(ch==='\n'){line++;col=1;} else col++;
        return ch;
      }
      function space(){ while (at<src.length && /[ \n\t]/.test(src[at])) take(); }
      function string(){
        const start=at;
        if(take()!=='"') error();
        while(at<src.length) {
          const ch=take();
          if(ch==='"')return src.slice(start,at);
          if(ch==='\\') take();
          else if(ch<' ')error();
        }
        error();
      }
      function value(p,d) {
        space();
        const l=line,c=col,ch=src[at];
        if(ch!=='{' && ch!=='[') {
          const start=at;
          if(ch==='"') string();
          else while(at<src.length && !/[ \n\t,\]}]/.test(src[at])) take();
          return scalar(src.slice(start,at),p,l,c,d);
        }
        const dict=take()==='{', result=dict ? Object.create(null) : [], close=dict?'}':']';
        track(typeOf(result),p,l,c,d);
        space();
        if(src[at]!==close) while(true) {
          if(dict){
            const kl=line,kc=col;
            if(src[at]!=='"') error();
            const token=string();
            let key;
            try { key=JSON.parse(token); } catch { fail('syntax',kl,kc); }
            keyCheck(result,key,kl,kc);
            space();
            if(src[at]!==':') error();
            take();
            result[key]=value(child(p,key),d+1);
          } else result.push(value(p+'['+result.length+']',d+1));
          space();
          if(src[at]===close) break;
          if(src[at]!==',') error();
          take();space();
        }
        take();
        return result;
      }
      const out=value(path,depth);
      space();
      if(at!==src.length)error();
      return out;
    }
    if (!text.trim()) fail('empty');
    if (from==='json') return {value:json(text,'$',0,1,1),types,warnings};
    const lines=text.split('\n');
    if (text.endsWith('\n')) lines.pop();
    let row=0;
    function strip(s,ch=' '){
      let end=s.length;
      while(end && s[end-1]===ch) end--;
      return s.slice(0,end);
    }
    const indent=s=>s.match(/^ */)[0].length;
    // Locate a delimiter outside quoted tokens. Apostrophes in plain words are data.
    function delimiter(s,comment) {
      let q='', start=true, flow=false;
      for(let i=0;i<s.length;i++) {
        const ch=s[i];
        if(q) {
          if(q==='"' && ch==='\\')i++;
          else if(ch===q){
            if(q==="'" && s[i+1]==="'")i++;
            else q='';
          }
         } else if((ch==='"'||ch==="'") && (start||flow)){ q=ch; start=false; }
        else if(comment && ch==='#' && (i===0 || s[i-1]===' ')) return i;
        else if(!comment && ch===':' && (i+1===s.length||s[i+1]===' '))return i;
        else if(start && (ch==='['||ch==='{')){flow=true;start=false;}
        else if((ch===':'|| (start && ch==='-')) && s[i+1]===' ') start=true;
        else if(ch!==' ')start=false;
      }
      return -1;
    }
    let cached;
    const comments=new Map();
    function peek() {
      if(cached && cached.i===row) return cached;
      while(row<lines.length) {
        const rawLine=lines[row], ind=indent(rawLine), l=row+1;
        const bad=rawLine.search(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\ufeff]/);
        if(bad>=0) fail(rawLine[bad]==='\t'?'indent':'unicode',l,bad+1);
        let s=rawLine.slice(ind);
        const cut=delimiter(s,true);
        if(cut>=0) {
          warn('comment','$',l,ind+cut+1);
          if(cut>0)comments.set(l,warnings.at(-1));
          s=s.slice(0,cut);
        }
        s=strip(s);
        if(s) {
          if(/^(?:---|\.\.\.)(?: |$)|^%/.test(s))fail('unsupported',l,ind+1);
          return cached={i:row,s,ind,l};
        }
        row++;
      }
      return null;
    }
    function block(sign,base,path,l,c,d) {
      if(!/^[|>][+-]?$/.test(sign)) fail('syntax',l,c);
      const rows=[];
      let margin,lead=0;
      for(;row<lines.length;row++) {
        const full=lines[row], spaces=indent(full);
        if(spaces<full.length) {
          if(spaces<=base)break;
          if(margin===undefined){
            margin=spaces;
            if(lead>margin)fail('indent',row+1,1);
          }
          if(spaces<margin)fail('indent',row+1,spaces+1);
        } else if(margin===undefined) lead=Math.max(lead,spaces);
        const part=margin===undefined?'':full.slice(margin);
        if(/[\x00-\x1f\x7f-\x9f\u2028\u2029\ufeff]/.test(part)||illegal.test(part))fail('unicode',row+1,spaces+1);
        rows.push(part);
      }
      const hasBreak=row<lines.length||text.endsWith('\n');
      let body='',blank=0,prev;
      for(const part of rows) {
        if(!part){blank++;continue;}
        if(prev===undefined) body+='\n'.repeat(blank);
        else if(sign[0]==='>' && !prev.startsWith(' ') && !part.startsWith(' ')) body+=blank?'\n'.repeat(blank):' ';
        else body+='\n'.repeat(blank+1);
        body+=part;
        prev=part;blank=0;
      }
      if(sign[1]==='+') body+='\n'.repeat(Math.max(0,blank+Number(prev!==undefined)-Number(!hasBreak)));
      else if(sign[1]!=='-' && body && (hasBreak||blank)) body+='\n';
      warn('block',path,l,c);
      track('string',path,l,c,d);
      return body;
    }
    const isSeq=s=>/^-(?: |$)/.test(s);
    const isMap=s=>!isSeq(s) && !/^[{[]/.test(s) && delimiter(s,false)>=0;
    function entry(s,base,path,l,c,d,compact=false) {
      if(d>32)fail('depth',l,c);
      if(comments.has(l))comments.get(l).path=path;
      if(!s) {
        const next=peek();
        if(!next||next.ind<=base)fail('indent',l,c);
        return node(next,path,d);
      }
      if(s[0]==='|'||s[0]==='>')return block(s,base,path,l,c,d);
      if(s[0]==='{'||s[0]==='[')return json(s,path,d,l,c);
      if(compact && isMap(s))return collection({s,ind:c-1,l},path,d,true);
      return scalar(s,path,l,c,d,true);
    }
    function collection(first,path,d,consumed=false) {
      const base=first.ind, seq=isSeq(first.s);
      const obj=seq?[]:Object.create(null);
      track(typeOf(obj),path,first.l,base+1,d);
      let current=first;
      while(current && current.ind===base) {
        const {s,l}=current;
        if(!consumed)row++;
        consumed=false;
        if(seq!==isSeq(s))fail('indent',l,base+1);
        const split=seq?0:delimiter(s,false);
        if(split<0)fail('syntax',l,base+1);
        const tail=s.slice(split+1).replace(/^ +/,'');
        const col=base+s.length-tail.length+1;
        if(seq) obj.push(entry(tail,base,path+'['+obj.length+']',l,col,d+1,true));
        else {
          const k=strip(s.slice(0,split));
          let key=k;
          if(k[0]==='"'){
            try {key=JSON.parse(k);} catch {fail('syntax',l,base+1);}
          } else if(k[0]==="'"){
            if(!/^'(?:[^']|'')*'$/.test(k))fail('syntax',l,base+1);
            key=k.slice(1,-1).replace(/''/g,"'");
          } else if(!/^[\p{L}_][\p{L}\p{M}\p{N}_.-]*$/u.test(k) || looksTyped(k)) {
            fail(k==='<<'?'key':'keyType',l,base+1);
          }
          keyCheck(obj,key,l,base+1);
          obj[key]=entry(tail,base,child(path,key),l,col,d+1);
        }
        current=peek();
        if(current && current.ind>base)fail('indent',current.l,current.ind+1);
      }
      return obj;
    }
    function node(t,path,d) {
      if(isSeq(t.s)||isMap(t.s))return collection(t,path,d);
      row++;
      return entry(t.s,t.ind,path,t.l,t.ind+1,d);
    }
    const first=peek();
    if(!first)fail('empty');
    if(first.ind)fail('indent',first.l,first.ind+1);
    const value=node(first,'$',0);
    const extra=peek();
    if(extra)fail('indent',extra.l,extra.ind+1);
    return {value,types,warnings};
  }
  const quote = v => typeof v==='number'?yamlNumber(v):JSON.stringify(v).replace(/[\u007f-\u009f\u2028\u2029\ufeff]/g,
    ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0'));
  const keyName=k=>/^[a-zA-Z_][a-zA-Z_0-9.-]*$/.test(k)&&!looksTyped(k)?k:quote(k);
  function yaml(v,indent='') {
    if(v===null||typeof v!=='object'||!Object.keys(v).length)return indent+quote(v);
    return Object.entries(v).map(([k,item])=>{
      const head=indent+(Array.isArray(v)?'-':keyName(k)+':');
      return item && typeof item==='object' && Object.keys(item).length
        ? head+'\n'+yaml(item,indent+'  ') : head+' '+quote(item);
    }).join('\n');
  }
  function convert(from,text) {
    const {value,types,warnings}=parse(from,text);
    const target=from==='json'?'yaml':'json';
    const output=target==='json'?JSON.stringify(value,null,2):yaml(value);
    if(output.length>MAX)fail('limit');
    const checked=parse(target,output);
    if(JSON.stringify(value)!==JSON.stringify(checked.value))fail('mismatch');
    return {warnings,output,types,verified:true};
  }
  return {convert,describe,MAX};
})();
if(typeof module==='object' && module.exports) module.exports=Glint;
