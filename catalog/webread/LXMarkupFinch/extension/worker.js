'use strict';
importScripts('capture.js');
chrome.action.onClicked.addListener(async tab=>{
  const tabId=tab.id;
  let payload;
  try {
    const [response]=await chrome.scripting.executeScript({target:{tabId},func:captureFinch});
    payload={...response.result,tabId,documentId:response.documentId};
  } catch { payload={error:'restricted'}; }

  // One recipient per click. The random fragment contains no page data or tab ID.
  const nonce=crypto.randomUUID();
  const address=chrome.runtime.getURL('index.html#'+nonce);
  function drop(){
    clearTimeout(timer);
    chrome.runtime.onConnect.removeListener(deliver);
    payload=null;
  }
  function deliver(port){
    if (port.name!==nonce || port.sender.url!==address) return;
    try { port.postMessage(payload); } finally { drop(); }
  }
  const timer=setTimeout(drop,15000);
  chrome.runtime.onConnect.addListener(deliver);
  try { await chrome.tabs.create({url:address}); } catch { drop(); }
});
