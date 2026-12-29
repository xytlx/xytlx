'use strict';
// Only discard a key. Neither listener injects code or reads a document.
function forget(id) { chrome.storage.session.remove('tab-'+id).catch(()=>{}); }
chrome.tabs.onRemoved.addListener(forget);
chrome.tabs.onUpdated.addListener((id,change)=>{
  if (change.status==='loading' || change.discarded) forget(id);
});
