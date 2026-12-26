'use strict';
chrome.action.onClicked.addListener(async ({windowId}) => {
  try {
    await chrome.tabs.create({windowId,url:chrome.runtime.getURL('index.html')});
  } catch { /* The invoking window may have closed. */ }
});
