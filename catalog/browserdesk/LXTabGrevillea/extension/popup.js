'use strict';
const capture = document.getElementById('capture');
const statusLine = document.getElementById('status');
let message = 'ready', count = 0;
function refresh() {
  statusLine.textContent = t(message,{n:count});
}
initLanguage(refresh);
async function readCount() {
  const all=await chrome.storage.session.get(null);
  count=Object.keys(all).filter(k=>k.startsWith('tab-')).length;
  return all;
}
async function begin() {
  try { await readCount(); } catch { message='storage'; }
  refresh();
  document.body.dataset.result='idle';
  document.body.dataset.ready='yes';
}
capture.onclick=async()=>{
  capture.disabled=true;
  message='reading';
  refresh();
  document.body.dataset.result='error';
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab || !/^https?:\/\//.test(tab.url || '') || tab.status!=='complete') {
      message='blocked';
      return;
    }
    const id='tab-'+tab.id;
    const all=await readCount();
    if (!all[id] && count>=Search.pages) {message='full';return;}
    const [response]=await chrome.scripting.executeScript({
      target:{tabId:tab.id},func:readPage,args:[Search.chars,null]
    });
    const result=response?.result;
    if(!result?.text || !response.documentId) {
      message=result?.error || 'blocked';
      await chrome.storage.session.remove(id);
      return;
    }
    const page={id,tabId:tab.id,documentId:response.documentId,title:result.title,text:result.text,
      time:all[id]?.time || Date.now()};
    try {
      await chrome.storage.session.set({[id]:page});
      await readCount();
    } catch {message='storage';return;}
    document.body.dataset.result='ok';
    message=all[id]?'updated':'added';
  } catch {message='blocked';}
  finally {capture.disabled=false;refresh();}
};
document.getElementById('workspace').onclick=async()=>{
  const url=chrome.runtime.getURL('index.html');
  const existing=(await chrome.tabs.query({url})).find(tab=>tab.url===url);
  if(existing){
    await chrome.tabs.update(existing.id,{active:true});
    await chrome.windows.update(existing.windowId,{focused:true});
  } else await chrome.tabs.create({url});
};
begin();
