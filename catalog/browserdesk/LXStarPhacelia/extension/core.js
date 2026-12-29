'use strict';
const IndexCore = (() => {
  const MAX = 2 * 1024 * 1024;
  const reserved = new Set(('settings topics collections orgs organizations users marketplace apps features about sponsors teams site resources enterprise security contact events login signup pricing search explore notifications pull pulls issues discussions dashboard projects account sessions codespaces new trending stars lists gist copilot watch watching readme education customer-stories solutions actions').split(' '));
  function clean(raw) {
    if (typeof raw !== 'string' || raw.length > 2048) return null;
    const m = /^https:\/\/github\.com\/([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_.-]{1,104})\/?(?:[?#]\S*)?$/i.exec(raw.trim());
    if (!m || reserved.has(m[1].toLowerCase()) || /-$|--/.test(m[1])) return null;
    const repo = m[2].replace(/\.git$/i,'');
    if (!repo || repo.length > 100 || repo === '.' || repo === '..' || /\.git$/i.test(repo)) return null;
    return 'https://github.com/' + m[1] + '/' + repo;
  }
  function checkTags(tags) {
    if (!Array.isArray(tags) || tags.length > 48) throw Error('tagsLimit');
    const set = new Set();
    for (const tag of tags) {
      if (typeof tag !== 'string' || !tag.trim() || tag.length > 80 || [...tag].length > 40 ||
          /[,\u0000-\u001f\u007f，\u202a-\u202e\u2066-\u2069]/u.test(tag)) throw Error('badTag');
      set.add(tag.trim());
    }
    if (set.size > 24) throw Error('tagsLimit');
    return [...set];
  }
  function encode(items) {
    const data = JSON.stringify({version:1,items});
    if (new TextEncoder().encode(data).length > MAX) throw Error('tooLarge');
    return data;
  }
  function merge(base, extra) {
    const entries = new Map();
    for (const item of [...base,...extra]) {
      const url = clean(item?.url);
      if (!url) throw Error('invalid');
      const key = url.toLowerCase(), previous = entries.get(key);
      const tags = checkTags(item.tags);
      entries.set(key,{url:previous?.url || url,tags:previous ? checkTags([...previous.tags,...tags]) : tags});
      if (entries.size > 2000) throw Error('tooLarge');
    }
    const result = [...entries.values()];
    encode(result);
    return result;
  }
  function parse(input) {
    if (typeof input !== 'string') throw Error('invalid');
    if (new TextEncoder().encode(input).length > MAX) throw Error('tooLarge');
    const bad = [];
    let raw = [];
    if (/^\s*[\[{]/.test(input)) {
      let obj;
      try { obj = JSON.parse(input); } catch { throw Error('invalid'); }
      if (obj?.version !== 1 || !Array.isArray(obj.items)) throw Error('invalid');
      raw = obj.items;
      if (raw.length > 10000) throw Error('tooLarge');
    } else {
      const lines = input.split(/\r\n?|\n/);
      if (lines.length > 10001) throw Error('tooLarge');
      lines.forEach((s,i) => {
        if (!s.trim()) return;
        const url = clean(s);
        if (url) raw.push({url,tags:[]}); else bad.push(i+1);
      });
    }
    const items = merge([],raw);
    return {items,bad,duplicates:raw.length-items.length};
  }
  function change(items, targets, operation, tags) {
    if (!['add','remove','delete'].includes(operation)) throw Error('invalid');
    const list = checkTags(tags);
    if (operation !== 'delete' && !list.length) throw Error('badTag');
    return merge([],items.flatMap(row => {
      if (!targets.has(row.url)) return [row];
      if (operation === 'delete') return [];
      return [{url:row.url,tags:operation === 'remove'
        ? row.tags.filter(t => !list.includes(t)) : [...row.tags,...list]}];
    }));
  }
  function filter(items, tags, mode, term, empty=false) {
    const q=term.trim().toLowerCase();
    return items.filter(r => (!empty || !r.tags.length) &&
      (!q || [r.url.slice(19),...r.tags].some(v => v.toLowerCase().includes(q))) &&
      (!tags.length || tags[mode==='any'?'some':'every'](t => r.tags.includes(t))));
  }
  return {MAX,clean,parse,encode,merge,change,filter};
})();
if (typeof module !== 'undefined') module.exports=IndexCore;
