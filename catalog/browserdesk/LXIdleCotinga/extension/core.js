'use strict';
const Cotinga = (() => {
  function host(url) {
    try {
      if (typeof url !== 'string' || !/^https?:\/\/[^/]/i.test(url) || /[\s\\]/.test(url)) return '';
      const u = new URL(url);
      if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return '';
      return u.hostname.toLowerCase().replace(/\.$/, '');
    } catch { return ''; }
  }

  function reason(t, policy, now) {
    if (!Number.isSafeInteger(t.id) || t.id < 0 || !Number.isInteger(t.windowId)
        || t.windowId !== policy.windowId || t.incognito !== false) return 'unknown';
    if (t.discarded === true) return 'asleep';
    const site = host(t.url);
    if (!site || ['chromewebstore.google.com','chrome.google.com','microsoftedge.microsoft.com',
      'addons.mozilla.org'].includes(site)) return 'restricted';
    if (t.id === policy.origin) return 'source';
    if ([t.active,t.highlighted,t.pinned,t.audible,t.mutedInfo?.muted,t.discarded,t.autoDiscardable]
        .some(v=>typeof v !== 'boolean') || !Number.isInteger(t.groupId) ||
        typeof t.status !== 'string') return 'unknown';
    if (t.active !== false || t.highlighted !== false) return 'active';
    if (t.pinned !== false) return 'pinned';
    if (t.groupId !== -1 || (t.splitViewId !== undefined && t.splitViewId !== -1)) return 'grouped';
    if (t.audible !== false) return 'audible';
    if (t.mutedInfo?.muted !== false) return 'muted';
    if (t.status !== 'complete' || t.pendingUrl) return 'loading';
    if (t.discarded !== false || t.autoDiscardable !== true || typeof t.title !== 'string'
      || !Number.isFinite(t.lastAccessed) || t.lastAccessed <= 0 || t.lastAccessed > now) return 'unknown';
    if (policy.domains.has(site)) return 'domain';
    if (policy.excluded.has(t.id)) return 'excluded';
    if (now - t.lastAccessed < policy.min * 60000) return 'recent';
    return 'ready';
  }

  function parse(text, now) {
    if (typeof text !== 'string' || text.length > 1000000 || new TextEncoder().encode(text).length > 1000000) throw Error('size');
    const list = JSON.parse(text);
    if (!Array.isArray(list) || list.length > 500) throw Error('size');
    const flags = ['active','pinned','grouped','muted','audible','loading','discarded','incognito'];
    return list.map((t, i) => {
      if (!t || typeof t.title !== 'string' || t.title.length > 500 ||
        typeof t.url !== 'string' || !t.url || t.url.length > 4096 ||
        !Number.isSafeInteger(t.idleMinutes) || t.idleMinutes < 0 || t.idleMinutes > 5256000 ||
        Object.keys(t).some(k => !['title','url','idleMinutes'].includes(k)
          && (!flags.includes(k) || typeof t[k] !== 'boolean'))) throw Error('row');
      return {
        id:i+1, windowId:0, url:t.url, title:t.title, lastAccessed:now-t.idleMinutes*60000,
        active:!!t.active, highlighted:false, groupId:t.grouped ? 1 : -1, pinned:!!t.pinned,
        audible:!!t.audible, mutedInfo:{muted:!!t.muted}, incognito:!!t.incognito,
        discarded:!!t.discarded, autoDiscardable:true, status:t.loading ? 'loading' : 'complete'
      };
    });
  }

  async function run(approved, policy, io, clock = Date.now) {
    const seen = new Set(), results = [];
    for (const original of approved) {
      const id = original.id;
      if (seen.has(id)) continue;
      seen.add(id);
      const row = {id, outcome:'skipped', detail:'changed'};
      results.push(row);
      if (reason(original, policy, clock()) !== 'ready') continue;
      let current;
      try { current = await io.read(id); } catch { continue; }
      if (!current || current.id !== id) continue;
      const check = reason(current, policy, clock());
      if (check === 'asleep') {
        row.outcome = 'asleep';
        row.detail = check;
        continue;
      }
      if (check !== 'ready') { row.detail = check; continue; }
      // Chromium may round the same timestamp differently on separate reads.
      if (original.url !== current.url || original.title !== current.title ||
          Math.abs(original.lastAccessed - current.lastAccessed) > 1) continue;
      row.outcome = 'failed';
      row.detail = 'retry';
      try {
        const after = await io.discard(id);
        // Chromium may replace a tab's numeric ID during discard.
        if (after?.discarded === true && after.windowId === current.windowId &&
            after.url === current.url && Number.isSafeInteger(after.id) && after.id >= 0) {
          row.outcome = 'success';
          row.detail = 'asleep';
        }
      } catch { /* Report a local, translated failure without exposing API data. */ }
    }
    return results;
  }
  return {host, reason, parse, run};
})();
if (typeof module !== 'undefined') module.exports = Cotinga;
