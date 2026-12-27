'use strict';
// A fresh snapshot only when invoked. No tab listeners or persistent service state.
chrome.action.onClicked.addListener(async () => {
  try {
    await chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html')});
  } catch {
    await chrome.action.setBadgeText({text:'!'});
    return;
  }
  await chrome.action.setBadgeText({text:''});
});
