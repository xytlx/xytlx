'use strict';
chrome.action.onClicked.addListener(async tab=>{
  const tabId=tab.id;
  if(tabId===undefined) return;
  try {
    if(!/^https?:\/\//i.test(tab.url||'')) throw Error('restricted');
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','ui.js','page.js']});
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:'LXChannelOriel'});
  } catch {
    let lang;
    try {lang=(await chrome.storage.local.get('ui')).ui} catch {}
    const title=lang==='zh-CN'?'页面受限。请在普通 HTTP 或 HTTPS 信息流页重试。':'Restricted page. Try an ordinary HTTP or HTTPS feed.';
    await chrome.action.setBadgeText({tabId,text:'!'});
    await chrome.action.setTitle({tabId,title:'LXChannelOriel · '+title});
  }
});
