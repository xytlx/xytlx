'use strict';
// A toolbar click grants activeTab on the source. Pass only its numeric ID.
chrome.action.onClicked.addListener(async tab => {
  try {
    const url = chrome.runtime.getURL('index.html') + '#' + tab.id;
    await chrome.tabs.create({url});
    await chrome.action.setBadgeText({text:''});
  } catch {
    await chrome.action.setBadgeText({text:'!'});
  }
});
