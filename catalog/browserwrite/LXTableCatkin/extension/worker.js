'use strict';
chrome.action.onClicked.addListener(async tab => {
  if (Number.isInteger(tab.id)) {
    await chrome.tabs.create({url:chrome.runtime.getURL('index.html#'+tab.id)});
  }
});
