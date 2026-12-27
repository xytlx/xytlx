'use strict';
importScripts('strings.js');
async function title(key,tabId) {
  let language;
  try { ({language}=await chrome.storage.local.get('language')); } catch {}
  const label=LXStrings[language==='zh-CN'?language:'en'][key];
  await chrome.action.setTitle({tabId,title:'LXColorChanter · '+label});
}
chrome.action.onClicked.addListener(async tab=>{
  const tabId=tab.id;
  if(tabId==null)return;
  try {
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','strings.js','design.js','reader.js','activate.js']});
    await chrome.action.setBadgeText({tabId,text:''});
    await title('page',tabId);
  } catch {
    try {
      await title('restrict',tabId);
      await chrome.action.setBadgeText({tabId,text:'!'});
    } catch {} // Tab may have closed.
  }
});
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local'&&changes.language) void title('page').catch(()=>{});
});
