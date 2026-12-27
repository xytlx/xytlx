(() => {
  'use strict';
  function parse(text) {
    if (text.length > 1048576 || new TextEncoder().encode(text).length > 1048576 ||
        text.includes('\0')) throw Error('limit');
    const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
    if (lines.length > 20000) throw Error('limit');
    const blocks = [];
    let fence = '', count = 0;
    function add(kind, value) {
      const last = blocks.at(-1);
      if (last?.kind === kind) last.parts.push(value);
      else blocks.push({kind, parts:[value]});
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const edge = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (fence) {
        if (edge && edge[1].startsWith(fence) && !edge[2].trim()) fence = '';
        else add('code', line);
        continue;
      }
      if (edge) { fence = edge[1]; continue; }
      if (/^( {4}|\t)/.test(line)) { add('code', line); continue; }
      if (!line.trim()) { add('gap', ''); continue; }
      const mark = /^ {0,3}(#{1,6})[ \t]+(.+)/.exec(line);
      const label = /^ {0,3}h([1-6])(?:\s*[:：]|\s+)(.+)/i.exec(line);
      const underline = /^ {0,3}(=+|-+)[ \t]*$/.exec(lines[i+1] || '');
      let level, title;
      if (mark) {
        level = mark[1].length;
        title = mark[2].trim().replace(/(?:^|[ \t])#+$/, '').trim();
      } else if (label) {
        level = Number(label[1]); title = label[2].trim();
      } else if (underline) {
        level = underline[1][0] === '=' ? 1 : 2; title = line.trim(); i++;
      }
      if (title) {
        if (++count > 500 || title.length > 2000) throw Error('limit');
        blocks.push({level,title});
      } else add('text', line);
    }
    return blocks.filter(b=>b.kind!=='gap').map(b=>b.parts ?
      {kind:b.kind, text:b.parts.join('\n')} : b);
  }

  function tree(items) {
    const stack = [], rows = [];
    for (const item of items) {
      while (stack.length && rows[stack.at(-1)].level >= item.level) stack.pop();
      const parent = stack.at(-1) ?? -1;
      if (parent !== -1) rows[parent].branch = true;
      stack.push(rows.length);
      rows.push({...item, parent, depth:stack.length-1, branch:false});
    }
    return rows;
  }
  function view(rows, folded, query) {
    const q = query.trim().toLowerCase();
    const visible = new Set();
    rows.forEach(({title,parent},i) => {
      if (q) {
        if (title.toLowerCase().includes(q))
          for (let j=i; j>=0; j=rows[j].parent) visible.add(j);
      } else if (parent<0 || (visible.has(parent) && !folded.has(parent))) visible.add(i);
    });
    return rows.map((_,i)=>i).filter(i=>visible.has(i));
  }

  // Only a conventional fragment on a simple address. Preserve path bytes.
  function link(address, id, multiplicity) {
    if (multiplicity!==1 || !id || id.length>512 || /[\s\u0000-\u001f#]|:~:|^[!/]/u.test(id)) return '';
    try {
      const u = new URL(address);
      if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.search ||
          /^#[!/]/.test(u.hash) || u.hash.includes(':~:')) return '';
      u.hash = encodeURIComponent(id);
      return u.href.replace(/[()]/g,c=>c==='('?'%28':'%29');
    } catch { return ''; }
  }
  function output(rows, format, getLink = ()=>'') {
    return rows.map(({title,depth},i) => {
      const indent = '  '.repeat(depth), url = getLink(i);
      if (format==='txt') return indent + title + (url ? '  '+url : '');
      const safe = title.replace(/[\\`*_[\]()<>#|~!&]/g,'\\$&');
      return indent + '- ' + (url ? '['+safe+']('+url+')' : safe);
    }).join('\n');
  }
  const api = {parse,tree,view,link,output};
  if (typeof module!=='undefined') module.exports=api;
  else globalThis.DunlinCore=api;
})();
