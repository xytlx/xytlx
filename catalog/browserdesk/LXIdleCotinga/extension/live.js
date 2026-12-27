'use strict';
const Live = (() => {
  const launch = /^#(\d+)\/(\d+)$/.exec(location.hash);
  const context = launch ? {windowId:Number(launch[1]), origin:Number(launch[2])} : history.state;
  if (launch) history.replaceState(context, '', location.pathname);
  async function verifyWindow() {
    const self = await chrome.tabs.getCurrent();
    if (!context || !Number.isSafeInteger(context.origin) || !self ||
        self.windowId !== context.windowId || self.incognito) throw Error('window');
    const win = await chrome.windows.get(context.windowId);
    if (win.type !== 'normal' || win.incognito) throw Error('window');
    return self;
  }
  async function scan() {
    const self = await verifyWindow();
    const tabs = await chrome.tabs.query({windowId:context.windowId,windowType:'normal'});
    return tabs.filter(t=>!t.incognito && t.id !== self.id);
  }
  async function read(id) {
    const self = await verifyWindow();
    if (!self.active) throw Error('inactive');
    return chrome.tabs.get(id);
  }
  return {context,scan,read,discard:id=>chrome.tabs.discard(id),initial:!!launch};
})();
