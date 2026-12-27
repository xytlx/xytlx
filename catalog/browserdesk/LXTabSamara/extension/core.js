'use strict';
const Queue = (() => {
  const MAX = 500;
  const unsafe = /[\u0000-\u001f\u007f\\\u202a-\u202e\u2066-\u2069]/;
  function safe(value, base) {
    if (typeof value !== 'string' || unsafe.test(value)) return null;
    const raw = value.trim();
    if (!raw || raw.length > 2048 || /^\/{3}/.test(raw)) return null;
    const absolute = /^https?:\/\/[^/\\?#]/i.test(raw);
    if (!absolute && (/^[a-z][a-z\d+.-]*:/i.test(raw) || !base)) return null;
    const authority = raw.match(/^(?:https?:)?\/\/([^/?#]*)/i);
    if (authority && (!authority[1] || authority[1].includes('@'))) return null;
    try {
      const u = absolute ? new URL(raw) : new URL(raw, safe(base));
      if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.href.length > 2048) return null;
      return u.href;
    } catch { return null; }
  }

  function lines(text) {
    if (text.length > 2_000_000) throw Error('limit');
    const input = text.split(/\r\n?|\n/).map(s => s.trim()).filter(Boolean)
      .flatMap(s => s.split(/\s+(?=https?:\/\/)/i));
    if (input.length > 2000) throw Error('limit');
    return input.map(url => ({url}));
  }

  function review(rows, base, existing = []) {
    const seen = new Set(existing.map(i => i.url));
    const result = {items: [], invalid: 0, duplicates: 0};
    for (const row of rows) {
      const url = safe(row.url, base);
      if (!url) { result.invalid++; continue; }
      if (seen.has(url)) { result.duplicates++; continue; }
      seen.add(url);
      if (result.items.length === MAX) throw Error('limit');
      const title = String(row.title || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,160);
      result.items.push({url, title});
    }
    return result;
  }

  function filter(items, domain) {
    return domain ? items.filter(i => new URL(i.url).hostname === domain) : items;
  }

  function advance(state, kind) {
    if (state.pending.length) state.done.push({item: state.pending.shift(), kind});
  }

  function undo(state) {
    if (state.done.length) state.pending.unshift(state.done.pop().item);
  }

  function move({pending}, from, delta) {
    if (pending[from] && pending[from + delta]) {
      pending.splice(from + delta, 0, pending.splice(from, 1)[0]);
    }
  }

  function pack({pending, done}) {
    return JSON.stringify({format:'LXTabSamara/1', pending, done}, null, 2);
  }

  function unpack(text) {
    if (text.length > 4_000_000) throw Error('limit');
    const {format,pending,done} = JSON.parse(text);
    if (format !== 'LXTabSamara/1' || !Array.isArray(pending) || !Array.isArray(done)
        || pending.length + done.length > MAX || !(pending.length + done.length)) throw Error('format');
    const seen = new Set();
    function item({url, title}) {
      if (typeof url !== 'string' || safe(url) !== url || seen.has(url) || typeof title !== 'string'
          || title.length > 160 || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(title)) throw Error('item');
      seen.add(url);
      return {url, title};
    }
    return {pending:pending.map(item), done:done.map(row => {
      if (!['opened','skipped'].includes(row.kind)) throw Error('progress');
      return {item:item(row.item),kind:row.kind};
    })};
  }
  return {MAX, safe, lines, review, filter, advance, move, undo, pack, unpack};
})();
if (typeof module !== 'undefined') module.exports = Queue;
