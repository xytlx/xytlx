(async () => {
  'use strict';
  const {el,ui,brand,style}=LXZF;
  style(document);
  let lang;
  try{lang=(await chrome.storage.local.get('language')).language}catch{}
  const body=document.body;
  const view=ui(document.documentElement,lang,async language=>{
    try{await chrome.storage.local.set({language})}
    catch{if(!start.disabled)view.text(status,'here')}
  });
  const bar=el(body,'div','left');brand(bar);view.languages(bar);
  view.text(el(body,'p'),'popupHint');
  let tabId;
  const start=view.button(body,'start','pick',async()=>{
    start.disabled=true;
    try{
      const [active]=await chrome.tabs.query({active:true,currentWindow:true});
      if(active?.id!==tabId)throw Error();
      await chrome.scripting.executeScript({target:{tabId},files:['core.js','style.js','ui.js','viewer.js','page.js']});
      await chrome.scripting.executeScript({target:{tabId},func:value=>globalThis.LXZF.begin(value),args:[view.lang()]});
      window.close();
    }catch{restricted()}
  },'sample','primary');
  const status=el(body,'p','','status');status.role='status';
  function restricted(){start.disabled=true;view.text(status,'unavailable')}
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    tabId=tab.id;
    const [check]=await chrome.scripting.executeScript({target:{tabId},func:()=>['http:','https:'].includes(location.protocol)});
    if(!check?.result)restricted();
    else view.text(status,'privacy');
  }catch{restricted()}
  view.translate();body.hidden=false;body.dataset.ready='yes';
})();
