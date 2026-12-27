'use strict';
// Only the toolbar action opens the workbench. Scanning requires its own click.
async function openBoard() {
  await chrome.tabs.create({url:chrome.runtime.getURL('board.html')});
}
chrome.action.onClicked.addListener(openBoard);
