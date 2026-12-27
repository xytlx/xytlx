'use strict';
importScripts('field.js');
// Each invocation stands alone, including after worker suspension.
chrome.action.onClicked.addListener(async tab=>{
  const key=crypto.randomUUID();
  const info=new URLSearchParams({tab:tab.id,win:tab.windowId,key,state:'restricted'});
  // Allow one more read-only probe on a cold start. Never retry a mutation.
  for(let attempt=0;attempt<2;attempt++){
    try {
      const [active]=await chrome.tabs.query({windowId:tab.windowId,active:true});
      if(active?.id!==tab.id) break;
      const [response]=await chrome.scripting.executeScript({
        target:{tabId:tab.id},func:editField,args:['arm',key,'']
      });
      if(!response?.documentId || !response.result) continue;
      info.set('doc',response.documentId);
      info.set('state',response.result.state);
      info.set('selected',String(response.result.selected||0));
      break;
    } catch { /* If access stays unavailable, the editor opens with no target. */ }
  }
  const url=chrome.runtime.getURL('studio.html')+'#'+info;
  try { await chrome.windows.create({url,type:'popup',width:1300,height:900}); }
  catch { await chrome.tabs.create({url:chrome.runtime.getURL('studio.html')}); }
});
