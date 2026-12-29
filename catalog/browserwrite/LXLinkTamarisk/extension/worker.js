'use strict';
// Only a tab number is passed. The temporary grant follows a real action.
chrome.action.onClicked.addListener(async tab => {
  await chrome.tabs.create({url:chrome.runtime.getURL('app.html')+'#'+tab.id});
});
