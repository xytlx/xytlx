(() => {
  'use strict';
  const language = value => value === 'zh-CN' ? value : 'en';
  const key = name => 'LXMaskPlover.1.' + name;
  function read(name) {
    try { return localStorage.getItem(key(name)); } catch { return null; }
  }
  function write(name, value) {
    try {
      if (value === null) localStorage.removeItem(key(name));
      else localStorage.setItem(key(name), value);
      return true;
    } catch { return false; }
  }
  function rule(input) {
    const invalid = () => { throw Error('rules'); };
    if (!input || Object.keys(input).sort().join('|') !== 'keywords|markers|scope|v' ||
        input.v !== 1 || typeof input.markers !== 'boolean' ||
        !['match','paragraph'].includes(input.scope) || !Array.isArray(input.keywords) ||
        input.keywords.length > 80) invalid();
    const words = input.keywords.map(word => {
      if (typeof word !== 'string' || /[\r\n\0]/.test(word) || word.length > 120) invalid();
      return word.trim();
    });
    const keywords = [...new Set(words.filter(Boolean))];
    if (keywords.join('\n').length > 4096 || (!input.markers && !keywords.length)) invalid();
    return {v:1, markers:input.markers, scope:input.scope, keywords};
  }
  function paragraphs(value) {
    return value.replace(/\r\n?/g,'\n').split(/\n(?:[ \t]*\n)+/);
  }
  // Literal Unicode-aware lookahead preserves offsets and finds overlapping phrases.
  function matcher(input) {
    const rules = rule(input);
    const patterns = rules.keywords.map(s =>
      new RegExp('(?=(' + s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&') + '))','giu'));
    return text => {
      const found = [];
      function add(start, end) {
        if (found.length >= 20000) throw Error('limit');
        found.push([start,end]);
      }
      function pairs(left, right) {
        let from = 0;
        while (from < text.length) {
          const start = text.indexOf(left, from);
          if (start < 0) return;
          const end = text.indexOf(right, start + 2);
          if (end < 0) return;
          if (text.slice(start + 2, end).trim()) add(start,end+2);
          from = end + 2;
        }
      }
      if (rules.markers) {
        pairs('>!', '!<');
        pairs('||', '||');
      }
      const flat = text.replace(/[\n\r\t]/g,' ');
      for (const pattern of patterns) {
        for (const hit of flat.matchAll(pattern)) add(hit.index,hit.index + hit[1].length);
      }
      if (found.length && rules.scope === 'paragraph') return [[0,text.length]];
      const result = [];
      for (const [a,b] of found.sort((x,y)=>x[0]-y[0])) {
        const last = result.at(-1);
        if (last && a < last[1]) last[1] = Math.max(b,last[1]);
        else result.push([a,b]);
        if (result.length > 400) throw Error('limit');
      }
      return result;
    };
  }
  const api = {language,read,write,rule,paragraphs,matcher,ranges:(text,r) => matcher(r)(text)};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.Plover = api;
})();
