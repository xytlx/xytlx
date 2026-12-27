'use strict';
// Keep no page data or pending jobs across worker lifetimes.
chrome.action.onClicked.addListener(async tab => {
  if (!Number.isInteger(tab.id)) return;
  try {
    await chrome.tabs.create({windowId:tab.windowId, url:chrome.runtime.getURL('desk.html#'+tab.id)});
  } catch { /* The originating window closed. Nothing to retry. */ }
});