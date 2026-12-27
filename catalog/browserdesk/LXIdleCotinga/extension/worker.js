'use strict';
// No state survives a click. Browser restarts never schedule work.
chrome.action.onClicked.addListener(async tab => {
  if (tab.incognito || !Number.isInteger(tab.id)) return;
  try {
    const url = chrome.runtime.getURL('index.html#' + tab.windowId + '/' + tab.id);
    await chrome.tabs.create({windowId:tab.windowId, active:true, url});
  } catch {
    // The source window may have closed. Never fall back to another window.
  }
});
