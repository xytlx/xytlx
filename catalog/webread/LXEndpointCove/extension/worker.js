'use strict';
// Bind the workspace to this tab and this navigation, never the next active tab.
chrome.action.onClicked.addListener(async tab => {
  let fragment='blocked';
  try {
    const [frame]=await chrome.scripting.executeScript({
      target:{tabId:tab.id},func:()=>window===window.top
    });
    if (frame?.result && frame.documentId) fragment=tab.id+'/'+frame.documentId;
  } catch { /* The workspace explains restricted pages. */ }
  try {
    await chrome.tabs.create({url:chrome.runtime.getURL('index.html')+'#'+fragment});
  } catch (error) { console.warn('Workspace unavailable',error.name); }
});

// The browser can expose an unpacked action before its first worker starts.
// Register the handler synchronously above, then make the action clickable.
// These lifecycle hooks change the button only. They never inspect a page.
async function enableAction(){
  try { await chrome.action.enable(); }
  catch(error) { console.warn('Toolbar unavailable',error.name); }
}
self.addEventListener('activate',event=>event.waitUntil(enableAction()));
chrome.runtime.onStartup.addListener(enableAction);
