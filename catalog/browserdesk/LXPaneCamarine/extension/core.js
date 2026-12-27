'use strict';
const Pane = (() => {
  function link(value) {
    if (typeof value !== 'string' || value.length > 8192) return null;
    const raw = value.trim();
    if (!/^https?:\/\/[^/?#]/i.test(raw) || /[\\\s\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(raw)
        || raw.split('/')[2].includes('@')) return null;
    try {
      const u = new URL(raw);
      return u.host && !u.username && !u.password ? u : null;
    } catch { return null; }
  }
  function eligible(w, t) {
    return !!(w && t && !w.incognito && !t.incognito && w.type === 'normal'
      && ['normal','maximized'].includes(w.state) && w.id === t.windowId
      && t.active && !t.pendingUrl && link(t.url));
  }
  function bounds({left, top, width, height}) { return {left, top, width, height}; }
  function layout(area, percent) {
    if (!area || !Number.isInteger(percent) || percent < 40 || percent > 60) return null;
    const r = bounds(area);
    if (!Object.values(r).every(Number.isSafeInteger) || r.width < 840 || r.height < 420) return null;
    const split = Math.max(420, Math.min(r.width - 420, Math.round(r.width * percent / 100)));
    return {left:{...r,width:split},right:{...r,left:r.left+split,width:r.width-split}};
  }
  function same(a, b) {
    return !!a && !!b && Object.keys(bounds(a)).every(k => a[k] === b[k]);
  }
  function guard(pair,w,t) {
    if (!w || !t || w.id !== pair.leftId || t.id !== pair.tabId || t.windowId !== w.id
      || w.incognito || t.incognito || w.type !== 'normal') return 'gone';
    return w.state === 'normal' && same(pair.expected,w) ? 'ready' : 'changed';
  }
  function progress(offset,total,visible) {
    return total <= visible ? 0 : Math.max(0, Math.min(1, offset / (total-visible)));
  }
  const language = value => value === 'zh-CN' ? value : 'en';
  return {link, eligible, bounds, layout, same, guard, progress, language};
})();
if (typeof module !== 'undefined') module.exports = Pane;
