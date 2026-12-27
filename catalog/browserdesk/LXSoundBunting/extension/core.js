'use strict';
const Sound = (() => {
  function language(value) {
    return value === 'zh-CN' ? value : 'en';
  }
  function ours(tab, id) {
    const m = tab?.mutedInfo;
    return !!id && m?.muted === true && m.reason === 'extension' && m.extensionId === id;
  }
  function visible(tab, id) {
    return Number.isInteger(tab.id) && tab.id >= 0 && !tab.incognito &&
      (tab.audible === true || ours(tab, id));
  }
  function live(tab) {
    return tab?.audible === true && tab.mutedInfo?.muted === false && !tab.discarded;
  }
  // The snapshot limits the scope. Re-read every tab immediately before its write.
  async function change(port, owner, rows, mode, selected = []) {
    const result = {changed:0, skipped:0};
    const solo = mode === 'solo';
    const restore = mode === 'restore' || mode === 'release';
    const anchor = rows.find(t => t.id === selected[0]);
    async function check(t, isRestore) {
      const fresh = await port.get(t.id);
      if (fresh.id !== t.id || fresh.windowId !== t.windowId || fresh.incognito ||
          !(isRestore ? ours(fresh, owner) : live(fresh))) throw Error('stale');
    }
    if (solo) {
      try {
        if (!live(anchor)) throw Error('inactive');
        await check(anchor, false);
      } catch { return {changed:0, skipped:1}; }
    }
    for (const tab of rows) {
      if (!visible(tab,owner)) continue;
      const target = restore ? ours(tab,owner) && (mode === 'restore' || selected.includes(tab.id))
        : live(tab) && (solo ? tab.id !== anchor.id : mode === 'mute' && selected.includes(tab.id));
      if (!target) continue;
      try {
        if (solo) await check(anchor,false);
        await check(tab,restore);
        const after = await port.update(tab.id,{muted:!restore});
        if (restore ? after?.mutedInfo?.muted === false : ours(after,owner)) result.changed++;
        else result.skipped++;
      } catch { result.skipped++; }
    }
    return result;
  }
  function mix(rows, mode, selected = []) {
    if (mode === 'solo' && !rows.some(t => t.id === selected[0])) return;
    for (const t of rows) {
      if (mode === 'solo') t.muted = t.id !== selected[0];
      else if (mode === 'restore') t.muted = false;
      else if (selected.includes(t.id)) t.muted = mode === 'mute';
    }
  }
  return {language,ours,visible,live,change,mix};
})();
if (typeof module !== 'undefined') module.exports = Sound;
