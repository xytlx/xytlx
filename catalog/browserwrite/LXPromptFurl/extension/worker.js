'use strict';
importScripts('bridge.js');
chrome.action.onClicked.addListener(async tab => {
  let session='restricted';
  try {
    const key=crypto.randomUUID();
    const [res]=await chrome.scripting.executeScript({
      target:{tabId:tab.id},func:fieldOperation,args:['lock',key]
    });
    session=res.result==='ok' ? [tab.id,res.documentId,key].join('/') : res.result || 'restricted';
  } catch { /* Protected pages reject script injection. */ }
  try {
    await chrome.tabs.create({url:chrome.runtime.getURL('editor.html')+'#'+session});
  } catch {
    await chrome.action.setBadgeText({tabId:tab.id,text:'!'}).catch(()=>{});
  }
});
