'use strict';
// The same pure model powers the two views. Only the extension connects it to sessions.
const Oriole = (() => {
  const MAX = 2 * 1024 * 1024;
  function check(ok, code = 'invalid') {
    if (!ok) throw new Error(code);
  }
  function site(url) {
    if (typeof url !== 'string' || !/^https?:\/\/[^/\\]/i.test(url) ||
        /[\s\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(url)) return '';
    try {
      const u = new URL(url);
      return u.username || u.password ? '' : u.host;
    } catch { return ''; }
  }
  function normalize(sessions, open, strict) {
    check(Array.isArray(sessions));
    check(sessions.length <= 500, 'large');
    let total = 0;
    return sessions.map((entry, i) => {
      check(entry && typeof entry === 'object' && Boolean(entry.tab) !== Boolean(entry.window));
      const type = entry.tab ? 'tab' : 'window';
      const source = entry[type];
      const items = entry.tab ? [source] : source.tabs;
      check(Array.isArray(items) && items.length > 0 || !strict);
      const time = entry.lastModified ?? 0;
      check(Number.isSafeInteger(time) && time >= 0 && time < 8640000000000);
      const id = typeof source.sessionId === 'string' ? source.sessionId : '';
      const pages = (items || []).map((item, j) => {
        check(++total <= 1000 || !strict, 'large');
        check(item && typeof item === 'object' &&
          (item.title === undefined || typeof item.title === 'string'));
        const host = site(item.url);
        check(!strict || !!host);
        const url = host ? item.url : '';
        return {key: i + '/' + j, host, url, title: host ? item.title || host : '',
          open: !!host && (open.has(url) || (strict && item.open === true))};
      });
      return {type, time, id, pages, available: !!id.trim() && pages.length > 0 && pages.every(p => p.host)};
    });
  }
  function parse(text) {
    check(new TextEncoder().encode(text).length <= MAX, 'large');
    let value;
    try { value = JSON.parse(text); } catch { throw new Error('invalid'); }
    const urls = value?.openUrls ?? [];
    check(Array.isArray(urls) && urls.every(url => site(url)));
    return normalize(Array.isArray(value) ? value : value?.sessions, new Set(urls), true);
  }
  function live(sessions, tabs) {
    return normalize(sessions, new Set(tabs.flatMap(t => [t.url,t.pendingUrl]).filter(Boolean)), false);
  }
  function filter(rows, query = '', type = 'all') {
    const term = query.toLowerCase().trim();
    return rows.filter(row => (type === 'all' || row.type === type) &&
      (!term || row.pages.some(p => (p.title + '\n' + p.url).toLowerCase().includes(term))));
  }
  function picked(rows, keys) {
    return rows.flatMap(row => row.pages).filter(p => p.host && keys.has(p.key));
  }
  function snapshot(rows) {
    const sessions = [];
    for (const {pages,time,type} of rows) {
      if (!pages.length || pages.some(p => !p.host)) continue;
      const tabs = pages.map(({title,url,open}) => ({title,url,open}));
      sessions.push({lastModified:time,...(type === 'tab' ? {tab:tabs[0]} : {window:{tabs}})});
    }
    return {format:'LXReopenOriole/1',sessions};
  }
  // Never fall back to no-argument restore, including after a second click or a race.
  async function recover(target, read, restore, consent = false) {
    if (!target?.available || !target.id.trim()) return 'expired';
    try {
      const matches = (await read()).filter(row => row.id === target.id);
      const row = matches[0];
      if (matches.length !== 1 || !row.available || row.type !== target.type ||
          row.time !== target.time || row.pages.length !== target.pages.length ||
          row.pages.some((p,i) => p.url !== target.pages[i].url)) return 'expired';
      if (!consent && row.pages.some(p => p.open)) return 'duplicate';
      const result = await restore(row.id);
      return result?.[row.type] ? 'restored' : 'failed';
    } catch { return 'failed'; }
  }
  return {MAX,parse,live,filter,picked,snapshot,recover};
})();
if (typeof module !== 'undefined') module.exports = Oriole;
