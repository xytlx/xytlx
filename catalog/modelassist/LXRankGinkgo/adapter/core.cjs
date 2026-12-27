'use strict';
// Shared verbatim by the standalone page and the stdio process.
const Ginkgo = (() => {
  const limits = {sources:24, hits:500, name:80, id:160, text:12000, total:500000, query:256, k:100};
  const messages = {
    request:['Use an object with query, sources and optional topK and textWeight only.','请使用对象，仅填写 query、sources 和可选的 topK、textWeight。'],
    query:['Enter a single line of up to 256 characters.','请输入不超过 256 个字符的单行检索词。'],
    options:['Use an integer topK from 1 to 100 and a textWeight from 0 to 1.','topK 须为 1 至 100 的整数，textWeight 须在 0 至 1 之间。'],
    sources:['Provide an array of up to 24 sources.','请提供最多 24 个来源的数组。'],
    source:['Give each source a unique name (1–80 characters) and a results array.','每组需有唯一的来源名（1 至 80 个字符）和 results 数组。'],
    hit:['Each hit needs only id (a string of 1–160 characters or a safe integer) and nonblank text (up to 12,000 characters).','每条仅填写 id（1 至 160 个字符或安全整数）与非空 text（最多 12000 个字符）。'],
    size:['Limit the input to 500 hits and 500,000 text characters in total.','请将输入限制为 500 条，正文合计不超过 50 万字符。']
  };
  const record = (x,fields) => x !== null && typeof x === 'object' && !Array.isArray(x)
    && Object.keys(x).every(k => fields.includes(k));
  const label = (s,n) => typeof s === 'string' && s.length<=n && s.trim() && !/[\u0000-\u001f\u007f]/u.test(s);
  function validate(input, lang='en') {
    function fail(code,field='') {
      throw new RangeError((field ? field+' · ' : '') + messages[code][Number(lang==='zh-CN')]);
    }
    if(!record(input,['query','sources','topK','textWeight'])) fail('request');
    const {query,sources,topK=8,textWeight=0.6} = input;
    if(typeof query!=='string' || query.length>limits.query || /[\r\n]/u.test(query)) fail('query','query');
    if(!Number.isInteger(topK) || topK<1 || topK>limits.k || !Number.isFinite(textWeight) ||
        textWeight<0 || textWeight>1) fail('options');
    if(!Array.isArray(sources) || sources.length>limits.sources) fail('sources');
    const names=new Set();
    let total=0, count=0;
    sources.forEach((s,i)=>{
      const path='sources['+i+']';
      if(!record(s,['name','results']) || !label(s.name,limits.name) || names.has(s.name) ||
          !Array.isArray(s.results)) fail('source',path);
      names.add(s.name);
      count+=s.results.length;
      if(count>limits.hits) fail('size');
      s.results.forEach((hit,j)=>{
        if(!record(hit,['id','text']) || !(Number.isSafeInteger(hit.id) || label(hit.id,limits.id)) ||
            typeof hit.text!=='string' || hit.text.length>limits.text || !hit.text.trim())
          fail('hit',path+'.results['+j+']');
        total+=hit.text.length;
        if(total>limits.total) fail('size');
      });
    });
    return {query,sources,topK,textWeight};
  }
  // Split the Han runs first. A contiguous Latin/number run is one token.
  function tokenize(s) {
    return s.normalize('NFKC').toLowerCase().match(/\p{Script=Han}|(?:(?!\p{Script=Han})[\p{L}\p{N}\p{M}])+/gu) || [];
  }
  function rank(input, lang='en') {
    const {query,sources,topK,textWeight:requestedWeight}=validate(input,lang);
    const terms=[...new Set(tokenize(query))];
    const textWeight=terms.length ? requestedWeight : 0;
    const docs=[], variants=new Map();
    let duplicates=0, conflicts=0;
    for(const {name,results} of sources) {
      const seen=new Set();
      results.forEach(({id,text},index)=>{
        if(!variants.has(id)) variants.set(id,new Map());
        const group=variants.get(id);
        if(!group.has(text)) {
          if(group.size===1) conflicts++;
          const doc={id,text,initial:docs.length+1,positions:[],matches:[],rrf:0,bm25:0};
          group.set(text,doc);
          docs.push(doc);
        }
        const doc=group.get(text), counted=!seen.has(doc), rank=index+1;
        const contribution=counted ? 1/(60+rank) : 0;
        if(!counted) duplicates++;
        doc.positions.push({source:name,rank,counted,contribution});
        doc.rrf+=contribution;
        seen.add(doc);
      });
    }
    let totalLength=0;
    const df=new Map(terms.map(t=>[t,0]));
    for(const d of docs) {
      d.conflict=variants.get(d.id).size>1;
      const tokens=tokenize(d.text), frequencies=new Map();
      d.length=tokens.length;
      totalLength+=d.length;
      for(const t of tokens) if(df.has(t)) frequencies.set(t,(frequencies.get(t)||0)+1);
      for(const term of terms) if(frequencies.has(term)) {
        df.set(term,df.get(term)+1);
        d.matches.push({term,tf:frequencies.get(term)});
      }
    }
    const count=docs.length, averageLength=count ? totalLength/count : 0;
    const k1=1.2, b=0.75;
    let maxBM25=0, maxRRF=0;
    for(const d of docs) {
      for(const m of d.matches) {
        m.df=df.get(m.term);
        m.idf=Math.log(1+(count-m.df+0.5)/(m.df+0.5));
        m.contribution=m.idf*m.tf*(k1+1)/(m.tf+k1*(1-b+b*d.length/averageLength));
        d.bm25+=m.contribution;
      }
      maxBM25=Math.max(maxBM25,d.bm25);
      maxRRF=Math.max(maxRRF,d.rrf);
    }
    for(const d of docs) {
      d.textPart=maxBM25 ? textWeight*(d.bm25/maxBM25) : 0;
      d.rankPart=(1-textWeight)*(d.rrf/maxRRF);
      d.score=d.textPart+d.rankPart;
    }
    docs.sort((a,b)=>b.score-a.score || a.initial-b.initial);
    docs.forEach((d,i)=>{ d.rank=i+1; });
    return {query,terms,topK,requestedWeight,textWeight,count,duplicates,conflicts,
      averageLength,k1,b,rrfConstant:60,maxBM25,maxRRF,results:docs.slice(0,topK)};
  }
  return {rank,validate,limits};
})();
if(typeof module !== 'undefined') module.exports = Ginkgo;
