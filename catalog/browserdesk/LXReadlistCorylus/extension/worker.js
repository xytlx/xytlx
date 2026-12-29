'use strict';
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({url:chrome.runtime.getURL('index.html')})
    .catch(() => chrome.action.setBadgeText({text:'!'}));
});
