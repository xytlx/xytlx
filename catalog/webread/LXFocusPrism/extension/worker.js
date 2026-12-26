'use strict';
// The action and the reserved MV3 command share this user-gesture path.
chrome.action.onClicked.addListener(async tab => {
  const base = chrome.runtime.getURL('reader.html');
  try {
    const pages = await chrome.runtime.getContexts({contextTypes:['TAB'],tabIds:[tab.id]});
    if (pages.some(p => p.documentUrl?.startsWith(base))) {
      await chrome.runtime.sendMessage({closeReader:tab.id});
      return;
    }
    let packet;
    try {
      const [injection] = await chrome.scripting.executeScript({
        target:{tabId:tab.id},files:['extract.js']
      });
      packet = injection.result;
    } catch { /* Browser-owned pages and sites without a grant are unavailable. */ }
    // Single-use rendezvous. Only an opaque nonce enters the reader URL.
    const nonce = crypto.randomUUID();
    const url = base+'#'+nonce;
    function answer(msg,sender,respond) {
      if (msg?.reader !== nonce || sender.url !== url || sender.id !== chrome.runtime.id) return;
      release();
      respond({source:tab.id, document:packet || {error:'restricted'}});
    }
    function release() {
      clearTimeout(timer);
      chrome.runtime.onMessage.removeListener(answer);
    }
    const timer = setTimeout(release,20000);
    chrome.runtime.onMessage.addListener(answer);
    try {
      await chrome.tabs.create({url,windowId:tab.windowId,index:tab.index+1,active:true});
    } catch { release(); }
  } catch { /* A closed source window requires no further work. */ }
});
