'use strict';
chrome.action.onClicked.addListener(async tab=>{
  const tabId=tab.id;
  try {
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','style.js','ui.js','page.js']});
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:''});
  } catch {
    let zh=false;
    try {zh=(await chrome.storage.local.get('lang')).lang==='zh-CN'} catch {}
    try {
      await chrome.action.setBadgeText({tabId,text:'!'});
      const title=zh?'此页面受限，请在普通网页选中正文后重试。':'Restricted page. Select text on a regular website and try again.';
      await chrome.action.setTitle({tabId,title:'LXProseThicket · '+title});
    }catch { /* The tab may have closed. */ }
  }
});
