'use strict';

// The browser build embeds this exact module. All slicing is on the original string.
const Arbor = (() => {
  const messages = {
    shape: ['Provide only Markdown or a sections array, plus optional settings.', '请仅提供 Markdown 或章节数组和可选切分参数。'],
    input: ['Enter nonblank text without NULs or broken Unicode.', '请提供非空白文本，去除空字符或损坏的 Unicode。'],
    section: ['Each section needs level (1–6), title and nonempty text only.', '每节只能包含 level（1–6）、title 和非空 text。'],
    heading: ['Shorten each heading to 256 characters or fewer.', '请将每个标题缩短至 256 个字符以内。'],
    size: ['Use at most 1 MiB of UTF-8 text and 100,000 lines.', '请将 UTF-8 正文控制在 1 MiB 和 100,000 行以内。'],
    count: ['Use at most 1,024 sections. Try a smaller document.', '最多支持 1,024 节，请分批处理。'],
    many: ['More than 4,096 passages. Increase the limit or reduce overlap.', '超过 4,096 片，请提高上限或减少重叠。'],
    settings: ['Choose chars or bytes, a limit of 4–65,536 and overlap from 0 to limit minus one. Use integers.', '请选择字符或字节。上限为 4–65,536，重叠从 0 到上限减一，两者均须为整数。'],
    verify: ['Source check failed. Check the passage order and ranges.', '原文校验失败，请检查片段顺序和范围。']
  };
  function fail(code) { throw Object.assign(new Error(messages[code][0]),{code}); }
  const valid = s => typeof s==='string' && !/[\0\uD800-\uDFFF]/u.test(s);
  const ownKeys = (o,keys) => o && typeof o==='object' && !Array.isArray(o)
    && Object.keys(o).every(k=>keys.includes(k));
  const indent = /^(?: {4}| {0,3}\t)/;
  const bullet = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)/;
  const fence = /^ {0,3}(\x60{3,}|~{3,})(.*)$/;
  const heading = /^ {0,3}(#{1,6})(?:[ \t]|$)/;
  function tableHead(a,b) {
    if (!a.includes('|') || !b?.includes('|')) return false;
    const cells = s => s.trim().replace(/^\||\|$/g,'').split('|');
    const bars=cells(b);
    return bars.length===cells(a).length && bars.every(s=>/^:?-+:?$/.test(s.trim()));
  }

  function parse(text, records, starts) {
    const sections=[], stack=[];
    function startSection(at,level,title,record=null) {
      if (sections.length>=1024) fail('count');
      if (Array.from(title).length>256) fail('heading');
      while(stack.length && stack.at(-1).level>=level) stack.pop();
      const id='s'+(sections.length+1);
      const s={at,level,title,record,id,blocks:[],parent:stack.at(-1)?.id??null,
        path:level?[...stack.map(x=>x.title),title]:[]};
      if (level) stack.push(s);
      sections.push(s);
    }
    if (records) {
      let at=0;
      records.forEach(({level,title,text},record)=>{
        startSection(at,level,title,record);
        sections.at(-1).blocks.push({kind:'text',a:at,b:at+=text.length});
      });
      return sections;
    }
    const lines=starts.map((a,i)=>text.slice(a,starts[i+1]).replace(/[\r\n]+$/,''));
    lines[0]=lines[0].replace(/^\uFEFF/,'');
    for(let i=0;i<lines.length;) {
      const row=lines[i], a=starts[i], f=fence.exec(row), h=heading.exec(row);
      let kind='text', j=i+1;
      if(f && !(f[1][0]==='\x60' && f[2].includes('\x60'))){
        kind='code';
        while(j<lines.length){
          const end=fence.exec(lines[j++]);
          if(end && end[1][0]===f[1][0] && end[1].length>=f[1].length && !end[2].trim()) break;
        }
      } else if(!row.trim()) {
        kind='space';
        while(j<lines.length && !lines[j].trim()) j++;
      } else if(indent.test(row)){
        kind='code';
        while(indent.test(lines[j])) j++;
      } else if(h){
        kind='heading';
        const label=row.slice(row.indexOf('#')+h[1].length).trimEnd();
        let cut=label.length;
        while(cut && label[cut-1]==='#') cut--;
        const title=cut && /[ \t]/.test(label[cut-1]) ? label.slice(0,cut) : label;
        startSection(a,h[1].length,title.trim());
      } else if(bullet.test(row)){
        kind='list';
        while(j<lines.length && (bullet.test(lines[j]) || (/^\s/.test(lines[j]) && lines[j].trim()))) j++;
      } else if(tableHead(row,lines[j])){
        kind='table';
        for(j++;j<lines.length && lines[j].includes('|') && !heading.test(lines[j]) && !fence.test(lines[j]);j++) {}
      } else if(!/^ {0,3}>/.test(row) && /^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[j])){
        kind='heading';
        startSection(a,lines[j++].trim()[0]==='='?1:2,row.trim());
      }
      if(!sections.length) startSection(0,0,'');
      const blocks=sections.at(-1).blocks, b=starts[j]??text.length;
      if(kind==='text' && blocks.at(-1)?.kind===kind) blocks.at(-1).b=b;
      else blocks.push({a,b,kind});
      i=j;
    }
    return sections;
  }

  function reconstruct(passages) {
    let end=0;
    return passages.map((p,i)=>{
      const [a,b]=p.range.utf16;
      if(p.index!==i || a+p.overlap.utf16!==end || b-a!==p.text.length || b<=end) fail('verify');
      end=b;
      return p.text.slice(p.overlap.utf16);
    }).join('');
  }
  function split(args) {
    if(!ownKeys(args,['markdown','sections','limit','unit','overlap']) ||
        ('markdown' in args)===('sections' in args)) fail('shape');
    const {limit=320,unit='chars',overlap=0,sections:records}=args;
    if(!['chars','bytes'].includes(unit) || !Number.isInteger(limit) || limit<4 || limit>65536 ||
        !Number.isInteger(overlap) || overlap<0 || overlap>=limit) fail('settings');
    let text=args.markdown;
    if('sections' in args) {
      if(!Array.isArray(records)|| !records.length) fail('section');
      if(records.length>1024) fail('count');
      let total=0;
      for(const r of records){
        if(!ownKeys(r,['level','title','text']) || !Number.isInteger(r.level) || r.level<1 || r.level>6 ||
           !valid(r.title) || !r.title.trim() || /[\r\n]/.test(r.title) || !valid(r.text) || !r.text.length) fail('section');
        if((total+=r.text.length)>1048576) fail('size');
      }
      text=records.map(r=>r.text).join('');
    }
    if(!valid(text)||!text.trim()) fail('input');
    if(text.length>1048576) fail('size');

    // Prefix counts at scalar boundaries. Surrogate interiors are never selected.
    const bytes=new Uint32Array(text.length+1), chars=new Uint32Array(text.length+1);
    const starts=[0];
    for(let i=0;i<text.length;){
      const cp=text.codePointAt(i), end=i+(cp>65535?2:1);
      bytes[end]=bytes[i]+(cp<128?1:cp<2048?2:cp<65536?3:4);
      chars[end]=chars[i]+1;
      if(end<text.length && (cp===10 || (cp===13 && text[end]!=='\n'))) starts.push(end);
      i=end;
    }
    if(bytes.at(-1)>1048576 || starts.length>100000) fail('size');
    const measure=unit==='chars'?chars:bytes;
    const size=(a,b)=>measure[b]-measure[a];
    const next=i=>i+(text.codePointAt(i)>65535?2:1);
    const prev=i=>i-(/[\uDC00-\uDFFF]/.test(text[i-1])?2:1);
    function line(at) {
      let lo=0,hi=starts.length;
      while(lo<hi){
        const mid=(lo+hi)>>>1;
        if(starts[mid]<=at) lo=mid+1; else hi=mid;
      }
      return lo;
    }
    // Honour a hard bound even for a single oversized row. Prefer its last full
    // line, then a nearby word break, before falling back to a scalar boundary.
    function cut(a,pos,end){
      let i=pos, row=0, word=0;
      while(i<end && size(a,next(i))<=limit){
        i=next(i);
        if(text[i-1]==='\n'||(text[i-1]==='\r' && text[i]!=='\n')) row=i;
        if(/\s/.test(text[i-1])) word=i;
      }
      if(i===end) return i;
      return row || (word>pos && size(pos,word)>=size(pos,i)*0.65 ? word : i);
    }
    const passages=[], sections=parse(text,records,starts);
    for(const {at,level,id,parent,path,blocks,record} of sections){
      let pos=at, prior=at, k=0;
      while(k<blocks.length){
        if(passages.length>=4096) fail('many');
        const first=blocks[k], left=size(pos,first.b);
        const required=pos===first.a && left<=limit ? left : size(pos,next(pos));
        const allowance=Math.min(overlap,limit-required);
        let a=pos;
        while(a>prior && size(prev(a),pos)<=allowance) a=prev(a);
        let b=pos;
        const kinds=new Set(), broken=new Set();
        while(k<blocks.length){
          const block=blocks[k];
          const fits=size(a,block.b)<=limit;
          // A separator must not become its own passage just because the
          // paragraph after it already exceeds a full passage.
          const useTail=block.kind==='text' && size(block.a,block.b)>limit &&
            size(a,next(b))<=limit && (first.kind==='space' || size(a,b)<limit/2);
          if(!fits && b!==pos && !useTail) break;
          kinds.add(block.kind);
          if(size(block.a,block.b)>limit) broken.add(block.kind);
          b=fits?block.b:cut(a,b,block.b);
          if(b<block.b) break;
          k++;
        }
        const range={utf16:[a,b],chars:[chars[a],chars[b]],bytes:[bytes[a],bytes[b]],lines:[line(a),line(b-1)]};
        const prefix={utf16:pos-a,chars:chars[pos]-chars[a],bytes:bytes[pos]-bytes[a]};
        passages.push({index:passages.length,section:id,parent,level,path,record,range,overlap:prefix,
          blocks:[...kinds],splitBlocks:[...broken],text:text.slice(a,b)});
        prior=pos;
        pos=b;
      }
    }
    if(reconstruct(passages)!==text) fail('verify');
    return {unit,limit,overlap,chars:chars.at(-1),bytes:bytes.at(-1),sections:sections.length,
      count:passages.length,verified:true,passages};
  }
  return {split,reconstruct,messages};
})();
if(typeof module!=='undefined') module.exports=Arbor;
