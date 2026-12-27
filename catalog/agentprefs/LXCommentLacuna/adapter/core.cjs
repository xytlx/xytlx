'use strict';
// Shared verbatim by the browser and stdio service. All offsets count UTF-16 units.
const Lacuna = (() => {
  const MAX = 262144;
  const identifier = /^[A-Za-z_$][A-Za-z0-9_$-]*$/;
  const suffix = key => identifier.test(key) ? '.' + key : '[' + JSON.stringify(key) + ']';
  const problem = (code, fields) => Object.assign(new Error(code), {code}, fields);
  const broken = /[\uD800-\uDFFF]/u;

  function parse(text) {
    let pos = 0, count = 0, comments = 0, json = '';
    const leaves = [];
    function fail(code, offset = pos) {
      const lines = text.slice(0,offset).split(/\r\n?|\n/);
      throw problem(code,{offset,line:lines.length,column:lines.at(-1).length+1});
    }
    if (typeof text !== 'string' || text.length > MAX) throw problem('limit',{offset:0,line:1,column:1});
    const bad = text.search(broken);
    if (bad !== -1) fail('unicode',bad);
    if (text[0] === '\uFEFF') pos++;
    const space = /[ \r\n\t]+/y;
    function skip() {
      while (true) {
        space.lastIndex = pos;
        if (space.test(text)) pos = space.lastIndex;
        if (text[pos] !== '/') return;
        const next = text[pos+1];
        if (next === '/') {
          pos += 2;
          while (pos < text.length && text[pos] !== '\r' && text[pos] !== '\n') pos++;
        } else if (next === '*') {
          const end = text.indexOf('*/',pos+2);
          if (end < 0) fail('comment');
          pos = end+2;
        } else fail('comment');
        comments++;
      }
    }
    function quoted() {
      const start = pos++;
      while (pos < text.length) {
        const ch = text[pos++];
        if (ch === '\\') pos++;
        if (ch !== '"') continue;
        let decoded;
        try { decoded = JSON.parse(text.slice(start,pos)); }
        catch { fail('string',start); }
        if (broken.test(decoded)) fail('unicode',start);
        return decoded;
      }
      fail('string',start);
    }
    const atom = /true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    function value(path, depth) {
      if (++count > 10000 || depth > 64 || path.length > 4096) fail('limit');
      const start = pos, out = json.length, first = text[pos];
      const object = first === '{';
      if (!object && first !== '[') {
        if (first === '"') quoted();
        else {
          atom.lastIndex = pos;
          const match = atom.exec(text);
          if (!match) fail('value');
          if (/^[-0-9]/.test(first) && !Number.isFinite(Number(match[0]))) fail('number');
          pos = atom.lastIndex;
        }
        const raw = text.slice(start,pos);
        leaves.push({path,raw,start,end:pos,out});
        json += raw;
        return;
      }
      const close = object ? '}' : ']';
      const seen = new Set();
      json += text[pos++];
      skip();
      let index = 0;
      while (text[pos] !== close) {
        if (index) json += ',';
        json += '\n'+'  '.repeat(depth+1);
        let child;
        if (object) {
          if (text[pos] !== '"') fail('key');
          const at = pos;
          const name = quoted();
          if (seen.has(name)) fail('duplicate',at);
          seen.add(name);
          child = path + suffix(name);
          json += text.slice(at,pos)+': ';
          skip();
          if (text[pos] !== ':') fail('colon');
          pos++;
          skip();
        } else child = path+'['+index+']';
        value(child,depth+1);
        index++;
        skip();
        if (text[pos] === close) break;
        if (text[pos] !== ',') fail('comma');
        pos++;
        skip();
      }
      if (index) json += '\n'+'  '.repeat(depth);
      json += text[pos++];
    }
    skip();
    value('$',0);
    skip();
    if (pos !== text.length) fail('extra');
    return {json,leaves,comments};
  }

  // Normalize a restricted path grammar without evaluating property expressions.
  function normalize(path) {
    if (typeof path !== 'string' || !path || path.length > 4096) throw problem('path');
    if (!path.startsWith('$')) path = path.startsWith('[') ? '$'+path : '$.'+path;
    const part = /\.[A-Za-z_$][A-Za-z0-9_$-]*|\[(?:0|[1-9]\d*)\]|\[("(?:[^"\\]|\\.)*")\]/y;
    let i=1, result='$';
    while (i < path.length) {
      part.lastIndex=i;
      const match=part.exec(path);
      if (!match) throw problem('path');
      try { result += match[1] ? suffix(JSON.parse(match[1])) : match[0]; }
      catch { throw problem('path'); }
      i=part.lastIndex;
    }
    return result;
  }
  function find(doc,path) {
    const key=normalize(path);
    const leaf=doc.leaves.find(item=>item.path===key);
    if (!leaf) throw problem('path');
    return leaf;
  }
  function edit(text,path,replacement) {
    const leaf=find(parse(text),path);
    try {
      const v=parse(replacement);
      if (v.leaves.length !== 1 || v.leaves[0].raw !== replacement) throw problem('scalar');
    } catch { throw problem('scalar'); }
    const {start,end,raw:before}=leaf;
    const jsonc=text.slice(0,start)+replacement+text.slice(end);
    const {json,comments}=parse(jsonc);
    return {jsonc,json,comments,change:{path:leaf.path,start,end,before,after:replacement}};
  }
  return {MAX,parse,find,edit};
})();
if (typeof module !== 'undefined') module.exports = Lacuna;
