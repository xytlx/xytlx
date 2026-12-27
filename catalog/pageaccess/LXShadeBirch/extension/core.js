(() => {
  'use strict';
  function ref(raw, name) {
    if (typeof raw !== 'string' || raw.length > 4096 || !/^https?:\/\/[^/]/i.test(raw) ||
        /[\s\\\u0000-\u001f<>"]/.test(raw) || typeof name !== 'string') return null;
    let url;
    try { url = new URL(raw); } catch { return null; }
    if (url.username || url.password) return null;
    url.search = '';
    url.hash = '';
    const title = name.split(/[?#]/)[0].replace(/[\u202a-\u202e\u2066-\u2069]/g,'')
      .replace(/\s+/g,' ').trim();
    if (!title || title.length > 280) return null;
    return {title, host:url.hostname, url:url.href};
  }

  function parse(source) {
    if (typeof source !== 'string' || source.length > 200000) throw new RangeError();
    const items = [];
    let skipped = 0;
    for (const raw of source.split(/\r\n?|\n/)) {
      const line = raw.trim();
      if (!line) continue;
      let item;
      if (line.length <= 4500 && (line.match(/https?:\/\//ig) || []).length === 1) {
        const md = line.match(/^\[([^\]]+)\]\((https?:\/\/\S+)\)$/i);
        if (md) item = ref(md[2],md[1]);
        else {
          const m = /\bhttps?:\/\/[^\s|]+/i.exec(line);
          if (m) {
            const left = line.slice(0,m.index).replace(/[\s|]+$/g,'');
            const right = line.slice(m.index+m[0].length).replace(/^[\s|]+/,'');
            if (!(left && right)) {
              item = ref(m[0], left || right || 'link');
              if (item && !left && !right) item.title = item.host;
            }
          }
        }
      }
      if (item) items.push(item);
      else skipped++;
      if (items.length > 500) throw new RangeError();
    }
    return {items, skipped};
  }

  const api = {
    ref, parse,
    draft:items => items.map(i => i.title + '\t' + i.url + '\n').join(''),
    language:value => value === 'zh-CN' ? value : 'en'
  };
  if (typeof module !== 'undefined') module.exports = api;
  else globalThis.LXBirch = api;
})();
