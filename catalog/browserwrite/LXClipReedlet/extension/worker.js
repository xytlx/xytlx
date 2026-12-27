'use strict';
importScripts('core.js','capture.js');

async function collect(tabId){
  try{
    const [frame]=await chrome.scripting.executeScript({target:{tabId},func:readArticle});
    return sanitizeArticle(frame.result);
  }catch{return {error:'restricted'};}
}

chrome.action.onClicked.addListener(async tab=>{
  const key=crypto.randomUUID();
  try{
    const data=await collect(tab.id);
    await chrome.storage.session.set({[key]:data});
    await chrome.tabs.create({url:chrome.runtime.getURL('editor.html#'+key)});
  }catch{
    await chrome.storage.session.remove(key).catch(()=>{});
    await chrome.tabs.create({url:chrome.runtime.getURL('editor.html#unavailable')});
  }
});
