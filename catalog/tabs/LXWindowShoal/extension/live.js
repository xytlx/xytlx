'use strict';
const Source = {
  practice:false,
  async load() {
    const win = await chrome.windows.getCurrent();
    if (win.incognito || win.type !== 'normal') return {items:[],warning:'restricted'};
    const items = Shoal.snapshot(await chrome.tabs.query({
      windowType:'normal', url:['http://*/*','https://*/*']
    }),win.id);
    return {items,warning:items.some(x=>x.current) ? '' : 'restricted'};
  },
  async jump(item) {
    let active;
    try {
      const t = await chrome.tabs.get(item.id);
      if (!Shoal.verify(item,t)) return 'stale';
      const win = await chrome.windows.get(item.win);
      if (win.incognito || win.type !== 'normal') return 'stale';
      active = await chrome.tabs.update(item.id,{active:true});
      if (active.windowId !== item.win || !active.active) return 'partial';
      await chrome.windows.update(item.win,{focused:true});
    } catch { return active ? 'partial' : 'stale'; }
    window.close();
    return '';
  },
  cancel() { window.close(); }
};
