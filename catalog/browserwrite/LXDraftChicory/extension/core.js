'use strict';
const PostStudio = (() => {
  const segmenter = new Intl.Segmenter('en', {granularity:'grapheme'});
  function count(s) {
    let n = 0;
    for (const _ of segmenter.segment(s)) n++;
    return n;
  }
  const part = (text, style='text') => ({text, style});
  const block = (type, spans) => ({type, spans});
  const textOf = b => b.spans.map(t=>t.text).join('');
  const inline = /(?<![!\\])\[([^\[\]\n]+)\]\((https?:\/\/[^()\s<>]+)\)|(?<![\\*`])\*\*([^*\n]+)\*\*(?!\*)|(?<![\\`])`([^`\n]+)`(?!`)|https?:\/\/[^\s<>]+/gi;
  function parse(input, mode) {
    const links = new Map(), blocks = [];
    function tokenize(line) {
      const spans = [];
      let start = 0;
      for (const m of line.matchAll(inline)) {
        if (m.index > start) spans.push(part(line.slice(start,m.index)));
        const [raw,label,href,strong,code] = m;
        if (href) {
          if (mode === 'end') {
            if (!links.has(href)) links.set(href, links.size+1);
            spans.push(part(label,'label'),part(' ['+links.get(href)+']','ref'));
          } else spans.push(part(label,'label'),part(' ('+href+')','url'));
        } else if (strong) spans.push(part(strong,'strong'));
        else if (code) spans.push(part(code,'code'));
        else spans.push(part(raw,'url'));
        start = m.index+raw.length;
      }
      if (start < line.length) spans.push(part(line.slice(start)));
      return spans;
    }
    const lines = input.replace(/\r\n?/g,'\n').split('\n');
    for (let i=0; i<lines.length; i++) {
      const s = lines[i];
      const fence = /^(`{3}|~{3})[\w.+-]*\s*$/.exec(s);
      if (fence) {
        let j=i+1;
        while(j<lines.length && lines[j].trimEnd()!==fence[1]) j++;
        if (j===lines.length) {
          blocks.push(block('literal',[part(lines.slice(i).join('\n'))]));
          break;
        }
        blocks.push(block('pre',[part(lines.slice(i+1,j).join('\n'),'code')]));
        i=j;
        continue;
      }
      const match = /^(#{1,6}|[-+*]|>|\d{1,8}\.)[ \t]+(.+)$/.exec(s);
      if (!match) blocks.push(block('p',tokenize(s)));
      else {
        const [,mark,body]=match;
        if (mark.startsWith('#')) blocks.push(block('h'+mark.length,tokenize(body)));
        else {
          const quote = mark==='>';
          const prefix = quote ? '› ' : mark.endsWith('.') ? mark+' ' : '• ';
          blocks.push(block(quote?'quote':'item',[part(prefix,'mark'),...tokenize(body)]));
        }
      }
    }
    if (links.size) {
      blocks.push(block('p',[]));
      for (const [href,n] of links) blocks.push(block('p',[part('['+n+'] '+href,'url')]));
    }
    return blocks;
  }
  // A line moves as a unit when possible. Only overlong lines need finer splitting.
  function splitLine(b, budget) {
    const result=[];
    let spans=[], used=0, gap='';
    function flush() {
      if (spans.length) result.push(block(b.type,spans));
      spans=[]; used=0; gap='';
    }
    for(const span of b.spans) {
      const atomic=['url','code','ref'].includes(span.style);
      const pieces=atomic ? [span.text] : span.text.match(/\s+|\S+/gu) || [];
      for (let word of pieces) {
        if (!atomic && !word.trim()) { gap+=word; continue; }
        if (atomic && word.startsWith(' ')) {gap+=' '; word=word.slice(1);}
        const size=count(word);
        if (used && used+count(gap)+size>budget) flush();
        if (gap && used) { spans.push(part(gap)); used+=count(gap); }
        gap='';
        if (atomic || size<=budget) {
          spans.push(part(word,span.style)); used+=size;
        } else {
          let piece='';
          for(const {segment} of segmenter.segment(word)) {
            if (used===budget) {
              spans.push(part(piece,span.style)); flush(); piece='';
            }
            piece+=segment; used++;
          }
          if (piece) spans.push(part(piece,span.style));
        }
      }
    }
    flush();
    return result;
  }
  function compose(input, budget, mode='inline') {
    if (typeof input!=='string' || input.length>30000 || !Number.isInteger(budget) || budget<1 || budget>10000)
      throw new RangeError('limits');
    const pages=[];
    let current=[], used=0, blanks=0;
    function finish() {
      if (current.length) {
        const text=current.map(textOf).join('\n'), size=count(text);
        pages.push({blocks:current,text,size,over:size>budget});
      }
      current=[]; used=0; blanks=0;
    }
    const blocks=parse(input,mode);
    for(const [at,b] of blocks.entries()) {
      const text=textOf(b);
      if (!text.trim()) { if (current.length) blanks++; continue; }
      const size=count(text);
      let together=size;
      if(b.type.startsWith('h')) {
        let next=at+1;
        while(next<blocks.length&&!textOf(blocks[next]).trim()) next++;
        if(next<blocks.length){
          const pair=size+next-at+count(textOf(blocks[next]));
          if(pair<=budget) together=pair;
        }
      }
      if (current.length && used+1+blanks+together>budget) finish();
      if (size>budget && b.type!=='pre') {
        const rows=splitLine(b,budget);
        for(const row of rows) {
          if (current.length) finish();
          current.push(row); used=count(textOf(row));
        }
      } else {
        if (current.length) {
          used+=1+blanks;
          for(let i=0;i<blanks;i++) current.push(block('p',[]));
        }
        blanks=0; current.push(b); used+=size;
      }
    }
    finish();
    return pages;
  }
  return {count, compose, exportText:pages=>pages.map(p=>p.text).join('\n\n---\n\n')};
})();
if (typeof module!=='undefined') module.exports=PostStudio;
