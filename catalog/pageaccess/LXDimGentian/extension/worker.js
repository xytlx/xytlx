'use strict';
chrome.action.onClicked.addListener(async tab=>{
  const tabId=tab.id;
  try{
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','panel.js']});
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:'LXDimGentian'});
  }catch{
    let lang;
    try{lang=(await chrome.storage.local.get('lang')).lang}catch{}
    try{
      await chrome.action.setBadgeText({tabId,text:'!'});
      await chrome.action.setBadgeBackgroundColor({tabId,color:'#55429b'});
      await chrome.action.setTitle({tabId,title:lang==='zh-CN'?'此页不可用，请打开普通网页重试':'Unavailable here. Try a normal web page.'});
    }catch{} // The tab may already be gone.
  }
});
