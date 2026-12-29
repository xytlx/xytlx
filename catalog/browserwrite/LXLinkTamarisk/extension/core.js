'use strict';
const Directory = (() => {
  function safe(value, base) {
    if (typeof value !== 'string' || !value.trim() || value.length > 8192 ||
        /[\u0000-\u001f\u007f]/.test(value)) return '';
    try {
      const u = new URL(value, base || undefined);
      return /^https?:$/.test(u.protocol) && !u.username && !u.password && u.href.length <= 8192 ? u.href : '';
    } catch { return ''; }
  }

  function catalog(snapshot) {
    const rows = [], headings = [], stack = [];
    let no = 0, size = 0;
    const base = safe(snapshot.base);
    for (const ev of snapshot.events) {
      if (ev.level) {
        while (stack.length && stack.at(-1).level >= ev.level) stack.pop();
        const h = {id:headings.length+1, depth:stack.length, level:ev.level, text:ev.text, count:0};
        headings.push(h);
        stack.push(h);
        continue;
      }
      if (++no > 5000) throw Error('limit');
      const url = safe(ev.href, base);
      if (!url) continue;
      size += url.length + (ev.text || '').length + stack.reduce((n,h)=>n+h.text.length,0);
      if (size > 4000000) throw Error('limit');
      for (const h of stack) h.count++;
      rows.push({no, path:stack.slice(), text:ev.text || '', url, host:new URL(url).host,
        regions:ev.regions || [], selected:!!ev.selected});
    }
    return {rows, headings:headings.filter(h=>h.count), skipped:no-rows.length};
  }

  function pick(rows, {section, region, host, query, merge}) {
    const needle = (query || '').trim().toLowerCase();
    const groups = new Map();
    for (const item of rows) {
      if (section && !item.path.some(h=>h.id===section)) continue;
      if (region === -1 ? !item.selected : region && !item.regions.includes(region)) continue;
      if (host && host !== item.host) continue;
      if (needle && ![item.text,item.url,...item.path.map(h=>h.text)].join('\n').toLowerCase().includes(needle)) continue;
      const key = merge ? item.url : item.no;
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(item);
    }
    return Array.from(groups.values());
  }
  return {safe,catalog,pick};
})();
if (typeof module !== 'undefined') module.exports = Directory;
