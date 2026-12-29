'use strict';
chrome.action.onClicked.addListener(async () => {
  try {
    await chrome.tabs.create({url: chrome.runtime.getURL('index.html')});
  } catch {
    await chrome.action.setBadgeText({text:'!'});
  }
});
