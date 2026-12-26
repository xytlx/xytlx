'use strict';
const Finch = (() => {
  function tag(value = '') {
    const token = value.replace(/^\{\.([^}]+)\}$/, '$1');
    return /^[a-zA-Z0-9_+#.-]{1,48}$/.test(token) ? token : '';
  }

  function parse(text, mode = 'auto') {
    if (text.length > 1000000 || text.includes('\0')) throw Error('limit');
    const source = text.replace(/\r\n?/g,'\n');
    const blocks = [];
    let current, found = false;
    function push(raw, language, start) {
      if (raw.trim()) blocks.push({raw,language,start});
      if (blocks.length > 300) throw Error('limit');
    }
    if (mode !== 'literal') {
      const lines = source.split('\n');
      for (let i=0; i<lines.length; i++) {
        const line = lines[i];
        if (!current) {
          const m = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
          if (!m || (m[2][0]==='`' && m[3].includes('`'))) continue;
          found = true;
          current = { fence:m[2], indent:m[1].length, language:tag(m[3].trim().split(/\s/,1)[0]), start:i+2, body:[] };
        } else {
          const {fence,indent,language,start,body} = current;
          const end = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
          if (end && end[1][0]===fence[0] && end[1].length>=fence.length) {
            push(body.join('\n'),language,start);
            current = null;
          } else {
            let offset=0;
            while (offset<indent && line[offset]===' ') offset++;
            body.push(line.slice(offset));
          }
        }
      }
    }
    if (current) push(current.body.join('\n'),current.language,current.start);
    if (!found) push(source,'',1);
    return {blocks,open:!!current};
  }

  function strip(raw) {
    let next, style, count = 0;
    const output = [];
    for (const line of raw.split('\n')) {
      if (!line.trim()) { output.push(line); continue; }
      const m = /^[ \t]*(\d{1,8})([ \t]*[│|:][ \t]?|[ \t])(.*)$/u.exec(line);
      if (!m) return raw;
      const separator = m[2].trim();
      if (count && (+m[1]!==next || separator!==style)) return raw;
      next = +m[1]+1;
      style = separator;
      count++;
      output.push(m[3]);
    }
    return count>=2 ? output.join('\n') : raw;
  }

  function content(block, clean) {
    return clean ? (block.clean ?? strip(block.raw)) : block.raw;
  }

  function format(blocks, selected, type, clean) {
    const output = [];
    blocks.forEach((block,i)=>{
      if (!selected.has(i)) return;
      const raw = content(block,clean);
      if (type === 'txt') { output.push(raw); return; }
      let size=3;
      for (const m of raw.matchAll(/`+/g)) size=Math.max(size,m[0].length+1);
      const fence='`'.repeat(size);
      output.push(fence+tag(block.language)+'\n'+raw+'\n'+fence);
    });
    return output.join('\n\n');
  }
  return {parse,format,tag,strip,content};
})();
if (typeof module !== 'undefined') module.exports=Finch;
