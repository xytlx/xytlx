'use strict';
chrome.action.onClicked.addListener(async tab=>{
  const tabId=tab.id;
  try{
    if(!/^https?:\/\//.test(tab.url||''))throw Error();
    await chrome.scripting.executeScript({target:{tabId},files:['layout.js','panel.js']});
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:'LXMeasureFern'});
  }catch{
    const zh=await chrome.storage.local.get('lang').then(x=>x.lang==='zh-CN').catch(()=>false);
    const title=zh?'请在允许扩展的普通网页重试。':'Try again on a regular web page that allows extensions.';
    await Promise.allSettled([
      chrome.action.setBadgeText({tabId,text:'!'}),
      chrome.action.setBadgeBackgroundColor({tabId,color:'#453ddd'}),
      chrome.action.setTitle({tabId,title})
    ]);
  }
});
