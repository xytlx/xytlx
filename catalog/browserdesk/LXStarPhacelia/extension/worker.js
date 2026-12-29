'use strict';
// No page read on toolbar click. The review tab requires a separate gesture.
chrome.action.onClicked.addListener(async tab => {
  const entry=chrome.runtime.getURL('index.html');
  await chrome.tabs.create({url:entry+'?from='+tab.id});
});
