'use strict';
const Meadow = (() => {
  const clean = x => typeof x === 'string' ? x : '';
  const fold = s => s.toLowerCase();
  const handle = s => fold(s.trim().replace(/^@/,''));
  function date(value) {
    if (!/^(?!0000)\d{4}-\d\d-\d\d$/.test(value)) return '';
    const day = new Date(value+'T00:00:00Z');
    return Number.isFinite(+day) && day.toISOString().startsWith(value) ? value : '';
  }
  function query(data={}) {
    const q = {};
    for (const k of ['words','author','from','to','phrase','exclude'])
      q[k]=clean(data?.[k]).slice(0,240);
    q.images = data?.images===true;
    return q;
  }
  function parse(input) {
    if (input.length>1000000) throw Error('limit');
    if (!input.trim()) throw Error('empty');
    const lines=input.replace(/\r\n?/g,'\n').split('\n');
    const batches=[];
    let batch=[];
    function flush(){
      if(batch.length) batches.push(batch.join('\n'));
      if(batches.length>1000) throw Error('limit');
      batch=[];
    }
    for(const line of lines){
      if(!line.trim()){flush();continue}
      if(/^[^|]*\|[^|]*\|/.test(line)) flush();
      batch.push(line);
    }
    flush();
    return batches.map((raw,index)=>{
      let author='',day='',text=raw;
      const parts=raw.match(/^([^|\n]*)\|([^|\n]*)\|([\s\S]*)$/);
      if(parts){
        author=parts[1].trim();
        day=parts[2].trim();
        text=parts[3].trim();
        if(day && !date(day)) throw Error('date');
        if(!text) throw Error('empty');
      }
      return {index,author,date:day,text,raw,image:/\[(?:image|图片)\]/i.test(text)};
    });
  }
  function terms(data) {
    const q=query(data), yes=[], no=[];
    const tokens=/-?"[^"]+"|[^\s,，]+/gu;
    for(const term of q.words.match(tokens)||[]){
      const minus=term.startsWith('-') && term.length>1;
      const value=(minus ? term.slice(1):term).replace(/^"(.+)"$/u,'$1');
      (minus?no:yes).push(value);
    }
    if(q.phrase.trim()) yes.push(q.phrase.trim());
    for(const term of q.exclude.match(tokens)||[]) no.push(term.replace(/^"(.+)"$/u,'$1'));
    return {yes,no};
  }
  function search(posts,data) {
    const q=query(data);
    if((q.from&&!date(q.from))||(q.to&&!date(q.to))) throw Error('date');
    if(q.from&&q.to&&q.from>q.to) throw Error('range');
    const {yes,no}=terms(q), include=yes.map(fold), exclude=no.map(fold);
    const by=handle(q.author);
    return posts.filter(p=>{
      if(q.images&&!p.image) return false;
      if(by && by!==handle(p.author)) return false;
      if((q.from||q.to) && (!date(p.date)||p.date<q.from||(q.to&&p.date>q.to))) return false;
      const body=fold(p.text);
      return include.every(s=>body.includes(s))&&!exclude.some(s=>body.includes(s));
    });
  }
  return {parse,query,date,search,terms};
})();
if(typeof module!=='undefined') module.exports=Meadow;
