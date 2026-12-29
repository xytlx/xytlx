'use strict';
// A browser action grants access to one document. The editor never follows navigation.
chrome.action.onClicked.addListener(async tab=>{
  let url=chrome.runtime.getURL('editor.html');
  try{
    const [result]=await chrome.scripting.executeScript({
      target:{tabId:tab.id},files:['core.js','media.js']
    });
    url+='?tab='+tab.id+'&doc='+encodeURIComponent(result.documentId);
  }catch{ /* The editor provides guidance for restricted pages. */ }
  await chrome.windows.create({url,type:'popup',width:590,height:830,focused:true});
});
