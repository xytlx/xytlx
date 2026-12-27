'use strict';
// The browser and both Node entry points share this exact implementation.
const Kestrel = (() => {
  const limit = 524288;
  const version = 1;
  const styles = ['ours','theirs','ours-first','theirs-first','manual'];
  const messages = {
    text:['Use valid UTF-8 text without NUL characters.','请使用不含空字符的有效 UTF-8 文本。'],
    size:['Input exceeds the size or line limits. Split the file into smaller parts.','输入超出长度或行数限制，请拆分后处理。'],
    empty:['No conflicts found. Include a complete marked block.','未发现冲突，请提供完整的冲突标记块。'],
    marker:['Unexpected or mismatched marker. Check its width and order.','冲突标记异常，请检查宽度与顺序。'],
    nested:['Nested conflict. Resolve the inner block first.','存在嵌套冲突，请先处理内层。'],
    unclosed:['Unclosed conflict. Check the separator and closing marker.','冲突块未闭合，请检查分隔线和结束标记。'],
    stale:['Version or source changed. Inspect the original again.','版本或原文已改变，请重新解析原文。'],
    choice:['Invalid or duplicate choice. Check block IDs and fields.','选择无效或重复，请检查冲突块编号与字段。'],
    residual:['Remove conflict markers from the edited text.','请先移除编辑内容中的冲突标记。'],
    incomplete:['Resolve every block before exporting.','请先解决所有冲突块，再导出。']
  };
  function fail(code,line) {
    throw Object.assign(new Error(code),{code,line});
  }
  function explain(e,zh=false) {
    const label=e.line ? (zh?'第 '+e.line+' 行 · ':'Line '+e.line+' · ') : '';
    return label+(messages[e.code]||messages.text)[+zh];
  }
  const exact=(v,keys)=>v!==null && typeof v==='object' && !Array.isArray(v)
    && Object.keys(v).length===keys.length && keys.every(k=>Object.hasOwn(v,k));
  function checkText(t){
    if(typeof t!=='string'||/[\u0000\uD800-\uDFFF]/u.test(t)) fail('text');
    if(t.length>limit) fail('size');
  }
  const eol=/\r\n|\r|\n/g;
  const split=t=>t.match(/[^\r\n]*(?:\r\n|\r|\n)|[^\r\n]+$/g)||[];
  const strip=t=>t.replace(/(?:\r\n|\r|\n)$/,'');
  const mark=/^(<{3,}|\|{3,}|={3,}|>{3,})(?:[ \t]+(.*))?$/u;
  async function parse(text){
    checkText(text);
    const bom=text[0]==='\uFEFF'?'\uFEFF':'';
    const rows=split(text.slice(bom.length));
    if(rows.length>30000) fail('size');
    const blocks=[], gaps=[];
    let start=0, b=null, side='';
    for(let i=0;i<rows.length;i++){
      const raw=rows[i], s=strip(raw), line=i+1;
      if(s.length>8192) fail('size',line);
      const m=mark.exec(s);
      if(!m) {
        if(/^(<{7}|>{7}|\|{7}|={7})/.test(s)) fail('marker',line);
        if(b) b[side]+=raw;
        continue;
      }
      const symbol=m[1][0], width=m[1].length, label=m[2]||'';
      if(symbol==='<'){
        if(b) fail('nested',line);
        if(blocks.length>=500 || width>128) fail('size',line);
        gaps.push(rows.slice(start,i).join(''));
        b={id:blocks.length+1,line,width,labels:[label,null,''],ours:'',base:null,theirs:'',
          eol:raw.slice(s.length)};
        side='ours';
      } else {
        if(!b || b.width!==width) fail('marker',line);
        if(symbol==='|' && side==='ours'){
          side='base';
          b.base=''; b.labels[1]=label;
        } else if(symbol==='=' && !label && side!=='theirs'){
          side='theirs';
        } else if(symbol==='>' && side==='theirs'){
          b.labels[2]=label;
          b.end=line; b.eof=raw===s;
          if(b.end-b.line>2000) fail('size',line);
          blocks.push(b); b=null; start=i+1;
        } else fail('marker',line);
      }
    }
    if(b) fail('unclosed',b.line);
    if(!blocks.length) fail('empty');
    gaps.push(rows.slice(start).join(''));
    const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    const sourceId=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
    return {version,sourceId,blocks,gaps,bom};
  }
  const plan=(doc,choices)=>({version,sourceId:doc.sourceId,choices});
  function validate(doc,p){
    if(!exact(p,['version','sourceId','choices']) || p.version!==version || p.sourceId!==doc.sourceId) fail('stale');
    if(!Array.isArray(p.choices)||p.choices.length>doc.blocks.length) fail('choice');
    const ids=new Set();
    let edited=0;
    for(const c of p.choices){
      const custom=c?.choice==='manual';
      if(!exact(c,custom?['id','choice','text']:['id','choice']) || !styles.includes(c.choice)
        || !Number.isInteger(c.id)||c.id<1||c.id>doc.blocks.length||ids.has(c.id)) fail('choice');
      if(custom){
        checkText(c.text);
        edited+=c.text.length;
        if(edited>limit) fail('size');
        if(/^(?:<{3,}|>{3,}|\|{3,}|={3,})(?:[ \t]|$)|^(?:<{7}|>{7}|\|{7}|={7})/m.test(c.text.replace(/^\uFEFF/,''))) fail('residual');
      }
      ids.add(c.id);
    }
  }
  function resolve(b,c) {
    if(!c) fail('incomplete');
    let s;
    switch(c.choice){
      case 'ours': s=b.ours; break;
      case 'theirs': s=b.theirs; break;
      case 'ours-first': s=b.ours+b.theirs; break;
      case 'theirs-first': s=b.theirs+b.ours; break;
      case 'manual':
        s=c.text.replace(eol,b.eol);
        if(s&&!s.endsWith(b.eol)) s+=b.eol;
        break;
      default: fail('choice');
    }
    return b.eof ? strip(s) : s;
  }
  function merge(doc,p){
    validate(doc,p);
    if(p.choices.length!==doc.blocks.length) fail('incomplete');
    const map=new Map(p.choices.map(c=>[c.id,c]));
    return doc.bom+doc.blocks.map((b,i)=>doc.gaps[i]+resolve(b,map.get(b.id))).join('')+doc.gaps.at(-1);
  }

  // Match each wing to a common spine, then coalesce insertion slots.
  // Bound the quadratic table. For large blocks fall back to positional rows.
  function pair(spine,wing){
    const n=spine.length, m=wing.length, matches=[];
    if(n*m<=200000){
      // A stable field name is a weaker anchor than an unchanged line.
      const key=v=>v.text.match(/^\s*["']?([\w$.-]+)["']?\s*[:=]/)?.[1];
      const left=spine.map(key),right=wing.map(key);
      const score=(i,j)=>spine[i].text===wing[j].text ? 4 : left[i]&&left[i]===right[j] ? 1 : 0;
      const dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
      for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--){
        dp[i][j]=Math.max(dp[i+1][j+1]+score(i,j),dp[i+1][j],dp[i][j+1]);
      }
      let i=0,j=0;
      while(i<n&&j<m){
        if(score(i,j)&&dp[i][j]===dp[i+1][j+1]+score(i,j)) matches.push([i++,j++]);
        else if(dp[i+1][j]>=dp[i][j+1]) i++;
        else j++;
      }
    }
    const slots=Array.from({length:n+1},()=>({before:[],item:null}));
    let i=0,j=0;
    for(const [u,v] of [...matches,[n,m]]){
      while(i<u&&j<v) slots[i++].item=wing[j++];
      slots[u].before=wing.slice(j,v);
      if(u<n) slots[u].item=wing[v];
      i=u+1; j=v+1;
    }
    return slots;
  }
  function align(b){
    const list=s=>split(s).map((x,i)=>({text:strip(x),i}));
    const l=list(b.ours),r=list(b.theirs), spine=b.base===null?l:list(b.base);
    const a=pair(spine,l),c=pair(spine,r),rows=[];
    for(let i=0;i<=spine.length;i++){
      const x=a[i],y=c[i];
      for(let j=0;j<Math.max(x.before.length,y.before.length);j++)
        rows.push([x.before[j]||null,null,y.before[j]||null]);
      if(i<spine.length) rows.push([x.item,b.base===null?null:spine[i],y.item]);
    }
    return rows;
  }
  return {parse,merge,validate,plan,resolve,align,explain,exact,version,limit,split,strip};
})();
if(typeof module!=='undefined') module.exports=Kestrel;
