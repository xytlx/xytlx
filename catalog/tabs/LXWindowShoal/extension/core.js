'use strict';
const Shoal = (() => {
  const valid = value => Number.isInteger(value) && value >= 0;
  const normalize = str => str.normalize('NFKC').toLowerCase();
  const language = value => value === 'zh-CN' ? value : 'en';
  const step = (index, delta, length) => length ? ((index + delta) % length + length) % length : -1;

  // Keep only what is visible or needed for navigation. Never keep a tab object.
  function reduceTab(t, current) {
    if (t.incognito !== false || !valid(t.id) || !valid(t.windowId) || !valid(t.index)) return;
    let url;
    try { url = new URL(t.url); } catch { return; }
    if (!['http:', 'https:'].includes(url.protocol)) return;
    const host = url.hostname;
    const title = (t.title || '').trim();
    return {
      id:t.id, win:t.windowId, index:t.index, host,
      title:!title || title === t.url || title === url.href || /^https?:\/\//i.test(title) ? host : title,
      pinned:!!t.pinned, muted:!!t.mutedInfo?.muted, audible:!!t.audible,
      current:t.windowId === current && !!t.active,
      seen:Number.isFinite(t.lastAccessed) ? t.lastAccessed : 0
    };
  }
  function snapshot(tabs, current) {
    const items = tabs.map(t => reduceTab(t,current)).filter(Boolean);
    const windows = [...new Set(items.map(t=>t.win))].sort((a,b)=>a-b);
    const numbers = new Map(windows.map((win,i)=>[win,i+1]));
    return items.map(t=>({...t, number:numbers.get(t.win)}));
  }
  function find(items, {query='',win=0,filter='any',order='recent'}={}) {
    const words = normalize(query.trim()).split(/\s+/);
    return items.filter(t => {
      if (win && t.win !== win) return false;
      if (filter === 'playing' && (!t.audible || t.muted)) return false;
      if (filter === 'muted' && !t.muted || filter === 'pinned' && !t.pinned) return false;
      const key = normalize(t.title+' '+t.host);
      return words.every(word => key.includes(word));
    }).sort((a,b) => {
      const position = a.number-b.number || a.index-b.index;
      return order === 'window' ? position : a.current-b.current || b.seen-a.seen || position;
    });
  }
  function verify(item, raw) {
    if (!item || !raw || raw.pendingUrl && raw.pendingUrl !== raw.url) return false;
    const fresh = reduceTab(raw,item.win);
    return !!fresh && fresh.id === item.id && fresh.win === item.win &&
      fresh.host === item.host && fresh.title === item.title;
  }
  return { snapshot, find, step, language, verify };
})();
if (typeof module !== 'undefined') module.exports = Shoal;
