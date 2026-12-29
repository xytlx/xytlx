(() => {
  'use strict';
  const rules=typeof module==='object' ? require('../extension/rules.js') : globalThis.LXQuietRules;
  const allowed=new Set(['likes','reactions','upvotes','hearts','favorites','点赞','赞','喜欢','反应','赞同','爱心']);
  function invalid(code='invalid') { throw new Error(code); }
  function structured(raw){
    let data;
    try { data=JSON.parse(raw); } catch { invalid('syntax'); }
    const items=Array.isArray(data)?data:[data];
    if(!items.length) invalid();
    if(items.length>300) invalid('large');
    return items.map(item=>{
      if(!item || typeof item.text!=='string'||!item.text.trim()) invalid();
      const metrics=[];
      for(const [label,value] of Object.entries(item)){
        if(label==='text') continue;
        if(!allowed.has(label)) invalid('field');
        if(typeof value!=='string' && !(Number.isSafeInteger(value)&&value>=0)) invalid();
        const m=rules.match(String(value),true);
        if(!m || m.label || m.value!==String(value).trim()) invalid();
        metrics.push({label,value:m.value});
      }
      return {title:'',text:item.text,metrics};
    });
  }

  function plain(block) {
    const metrics=[],body=[];
    let title='';
    for(const [idx,line] of block.split('\n').entries()){
      if(idx===0 && /^#\s+\S/.test(line)){ title=line.replace(/^#\s+/,''); continue; }
      // Preserve prose and its separators. Never parse text a second time after
      // an inline tag has been removed from the same field.
      const before=metrics.length;
      const parts=line.split(/([|·])/);
      const kept=[];
      for(let i=0;i<parts.length;i+=2) {
        const part=parts[i],single=rules.match(part);
        if(single){metrics.push(single);continue;}
        const cleaned=part.replace(/\[([^\[\]\n]{1,95})\]/g,(original,field)=>{
          const m=rules.match(field);
          if(!m) return original;
          metrics.push(m);
          return '';
        });
        if(cleaned.trim()){
          if(kept.length)kept.push(parts[i-1]);
          kept.push(cleaned);
        }
      }
      if(before===metrics.length)body.push(line);
      else if(kept.length)body.push(kept.join('').trim());
    }
    return {title,text:body.join('\n'),metrics};
  }
  function parse(raw){
    if(typeof raw!=='string'||raw.length>100000) invalid('large');
    const s=raw.trim();
    if(!s) return {posts:[],total:0};
    const json=/^\{|^\[\s*(?:\{|\])/.test(s);
    const chunks=json?null:s.replace(/\r\n?/g,'\n').split(/\n[ \t]*\n+/);
    if(chunks && chunks.length>300) invalid('large');
    const posts=json?structured(s):chunks.map(plain);
    const total=posts.reduce((sum,p)=>sum+p.metrics.length,0);
    if(total>1000) invalid('large');
    return {posts,total};
  }
  function excerpt({posts}){
    return posts.map(p=>[p.title,p.text].filter(Boolean).join('\n')).filter(Boolean).join('\n\n');
  }
  if(typeof module==='object') module.exports={parse,excerpt};
  else globalThis.QuietInput={parse,excerpt};
})();
