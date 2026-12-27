'use strict';
chrome.action.onClicked.addListener(async tab=>{
  if(!Number.isInteger(tab.id)) return;
  try {
    await chrome.windows.create({
      type:'popup', width:1180, height:860,
      url:chrome.runtime.getURL('editor.html?tab='+tab.id+'&win='+tab.windowId)
    });
  } catch {
    await chrome.action.setBadgeText({tabId:tab.id,text:'!'});
  }
});
