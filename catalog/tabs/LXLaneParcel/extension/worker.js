'use strict';
// Keep the tool out of the two tab strips being compared.
async function openBoard(tab) {
  if (tab.incognito) return;
  await chrome.windows.create({
    url: chrome.runtime.getURL('panel.html?source='+tab.windowId),
    type:'popup',width:1180,height:860,focused:true
  });
}
chrome.action.onClicked.addListener(async tab=>{
  try { await openBoard(tab); }
  catch { await chrome.action.setBadgeText({tabId:tab.id,text:'!'}); }
});
