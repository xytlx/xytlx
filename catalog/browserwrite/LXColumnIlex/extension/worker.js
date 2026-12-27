'use strict';

chrome.action.onClicked.addListener(async tab => {
  const tabId = tab.id;
  try {
    const [injection] = await chrome.scripting.executeScript({target:{tabId}, files:['core.js','panel.js']});
    if(injection?.result!==true)throw Error('unsupported');
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:chrome.runtime.getManifest().action.default_title});
  } catch {
    let zh = false;
    try { zh = (await chrome.storage.local.get('lang')).lang === 'zh-CN'; } catch {}
    try {
      await chrome.action.setTitle({tabId,title:zh ?
        'LXColumnIlex · 无法访问此页，请在普通网页重试，或使用离线版。' :
        'LXColumnIlex · Cannot open here. Try a regular web page or the offline app.'});
      await chrome.action.setBadgeText({tabId,text:'!'});
    } catch { /* The tab may have closed. */ }
  }
});
