'use strict';
chrome.action.onClicked.addListener(async tab => {
  if (tab.id === undefined) return;
  const tabId = tab.id;
  try {
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','feed.js']});
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:'LXPageCormorant'});
  } catch {
    let zh = false;
    try { zh = (await chrome.storage.local.get('language')).language === 'zh-CN'; } catch {}
    try {
      await chrome.action.setBadgeText({tabId,text:'!'});
      await chrome.action.setBadgeBackgroundColor({tabId,color:'#163456'});
      await chrome.action.setTitle({tabId,title:zh?'请在普通网页上重试':'Try again on a regular web page'});
    } catch {} // The tab may have closed.
  }
});
