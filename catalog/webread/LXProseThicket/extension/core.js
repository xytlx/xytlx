'use strict';
globalThis.LXScan = (() => {
  const normalize = s => s.trim().replace(/\s+/gu,' ').toLowerCase();
  const functionWords=new Set('the a an to of at from in on with for by and or but as into'.split(' '));
  const links = new Set([
    'however','nevertheless','therefore','moreover','furthermore','consequently','meanwhile',
    'in contrast','by contrast','in fact','even so','that said','in addition','after all',
    'in other words','as a result','for example','for instance','in conclusion','in short',
    'at the same time','on the other hand','on the one hand','in particular','in summary',
    '然而','但是','因此','不过','同时','此外','于是','总之','反之','尽管如此','话虽如此',
    '换句话说','换言之','与此同时','另一方面','一方面','更重要的是','值得注意的是','事实上',
    '比如','例如','也就是说','总而言之','由此可见','相比之下','综上所述','不仅如此'
  ]);
  function tokenize(line) {
    const tokens=[];
    let end=0, start=true, last;
    for (const m of line.matchAll(/\p{Script=Han}|[\p{Script=Latin}][\p{Script=Latin}\p{M}]*(?:['’\-][\p{Script=Latin}\p{M}]+)*/gu)) {
      const han=/\p{Script=Han}/u.test(m[0]);
      const gap=line.slice(end,m.index);
      start=start || /[.!?。！？]/u.test(gap);
      end=m.index+m[0].length;
      if(m[0].length>80) {last=null;start=false;continue;}
      tokens.push({a:m.index,b:end,word:m[0].toLowerCase(),han,start,
        separate:last!==han || (han ? gap!=='' : !/^\s+$/u.test(gap))});
      last=han;start=false;
    }
    return tokens;
  }

  function scan(lines,min=2,ignored=[]) {
    if (!Number.isInteger(min)||min<2||min>99||lines.reduce((n,s)=>n+s.length,0)>30000)
      throw new RangeError('bounds');
    const blocked=new Set(ignored.map(normalize));
    const buckets=new Map();
    const counts=lines.map(line=>new Int32Array(line.length));
    const tokens=lines.map(tokenize);
    tokens.forEach((words,p)=>{
      words.forEach(({a,han,start},i)=>{
        let key='';
        for(let j=i;j<words.length && j<i+(han?9:6);j++) {
          const t=words[j];
          if(j>i && t.separate) break;
          key+=(j>i&&!han?' ':'')+t.word;
          const connector=start && links.has(key);
          if(!connector && j-i<(han?2:1)) continue;
          if (!buckets.has(key)) buckets.set(key,{key,len:j-i+1,hits:[],connector});
          const group=buckets.get(key);
          const prev=group.hits.at(-1);
          if(!prev || prev.p!==p || prev.b<=a)
            group.hits.push({p,a,b:t.b,start,last:j});
        }
      });
    });
    // Mark covered starts by their furthest end, keeping independent shorter evidence.
    const candidates=[...buckets.values()].filter(g=>g.hits.length>=min)
      .sort((a,b)=>b.len-a.len || b.hits.length-a.hits.length);
    const result=[];
    for(const {hits,key,connector,len} of candidates) {
      if(hits.every(h=>counts[h.p][h.a]>=h.b)) continue;
      const shorter=key.replace(/^(a|an|the) /,'');

      // Grow a full window only while every copy shares the next token.
      if(len===(tokens[hits[0].p][hits[0].last].han?9:6)){
        while(true){
          const next=tokens[hits[0].p][hits[0].last+1];
          if(!next||next.separate||!hits.every((h,i)=>{
            const word=tokens[h.p][h.last+1],after=hits[i+1];
            return word&&!word.separate&&word.word===next.word&&
              (!after||after.p!==h.p||word.b<=after.a);
          }))break;
          for(const h of hits)h.b=tokens[h.p][++h.last].b;
        }
      }
      for (const {p,a,b} of hits) {
        for(let x=a;x<b;x++) counts[p][x]=Math.max(counts[p][x],b);
      }
      if(shorter!==key && buckets.get(shorter)?.hits.length>hits.length)continue;
      const first=hits[0];
      if(blocked.has(normalize(lines[first.p].slice(first.a,first.b))))continue;
      const type=hits.every(h=>h.start)?(connector?'transition':'opening'):'phrase';
      if(type==='phrase' && len===2 && key.split(' ').every(w=>functionWords.has(w)))continue;
      result.push({text:lines[first.p].slice(first.a,first.b),type,hits});
    }
    return result.sort((a,b)=>b.hits.length-a.hits.length ||
      a.hits[0].p-b.hits[0].p || a.hits[0].a-b.hits[0].a);
  }

  function report(groups,min,lang) {
    const zh=lang==='zh-CN';
    const names=zh?{phrase:'词组',opening:'句首',transition:'转折与衔接'}:
      {phrase:'Phrase',opening:'Opening',transition:'Transition'};
    const rows=groups.map(({type,text,hits})=>{
      const locations=hits.map(h=>zh?'第 '+(h.p+1)+' 段·'+(h.a+1):'P'+(h.p+1)+'·'+(h.a+1));
      return names[type]+'   '+text+'   × '+hits.length+'   '+locations.join(', ');
    });
    return ['LXProseThicket  /  '+(zh?'校对报告':'Proofreading report'),
      (zh?'最低频次 ':'Minimum occurrences ')+min+'   ·   '+groups.length+(zh?' 组':' groups'),
      zh?'位置按段落和段内起始位置（UTF-16，从 1 算起）列出。':'Locations use paragraph and UTF-16 offset, both starting at 1.',
      '',...rows,''].join('\n');
  }
  return {scan,report};
})();
if (typeof module !== 'undefined') module.exports=globalThis.LXScan;
