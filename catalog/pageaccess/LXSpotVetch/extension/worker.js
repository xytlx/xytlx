'use strict';
chrome.action.onClicked.addListener(async tab => {
  const tabId=tab.id;
  let zh=false;
  try { zh=(await chrome.storage.local.get('language')).language==='zh-CN'; } catch {}
  try {
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:zh?'LXSpotVetch · 选择阅读位置':'LXSpotVetch · Choose a reading spot'});
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','content.js']});
  } catch {
    const title=zh?'此页受限，请在普通 HTTP 或 HTTPS 网页上重试。':'Restricted page. Try a regular HTTP or HTTPS page.';
    await chrome.action.setTitle({tabId,title:'LXSpotVetch · '+title});
    await chrome.action.setBadgeBackgroundColor({tabId,color:'#7d29dd'});
    await chrome.action.setBadgeText({tabId,text:'!'});
  }
});
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if(sender.id!==chrome.runtime.id || !sender.tab) return;
  const title=msg.language==='zh-CN'?'LXSpotVetch · 选择阅读位置':'LXSpotVetch · Choose a reading spot';
  chrome.action.setTitle({title});
  chrome.action.setTitle({tabId:sender.tab.id,title});
  respond(true);
});
