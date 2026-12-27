'use strict';
chrome.action.onClicked.addListener(async ({id:tabId})=>{
  if(!Number.isInteger(tabId))return;
  let lang;
  try {({lang}=await chrome.storage.local.get('lang'))} catch {}
  const label=lang==='zh-CN'?'显示键盘提示':'Show keyboard hints';
  try {
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:'LXHoverFinchlet · '+label});
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','hints.js']});
  } catch {
    const message=lang==='zh-CN'?'无法在此页使用。请打开普通网页再试。':'Unavailable here. Try a regular web page.';
    try {
      await chrome.action.setTitle({tabId,title:'LXHoverFinchlet · '+message});
      await chrome.action.setBadgeText({tabId,text:'!'});
    } catch {} // Tab closed during activation.
  }
});
