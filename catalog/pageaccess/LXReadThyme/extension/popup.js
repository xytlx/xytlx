'use strict';
let current, existing, failure;
function refresh() {
  localize();
  existing=library.items.find(i=>i.url && i.url===current?.url);
  const issue=failure || (!existing && current?.error);
  $('state').textContent=t(issue || (existing?'saved':current?'current':'loading'));
  $('result').hidden=!!issue || !current;
  if($('result').hidden) return;
  const row=existing || {...current,progress:0};
  $('pageTitle').textContent=row.title;
  $('source').textContent=row.url;
  $('stats').textContent=lengthOf(row);
  $('readingTime').textContent=t(Thyme.status(row.progress))+' · '+row.progress+'% · '+t('time')+' '+duration(Thyme.minutes(row,library.pace));
  $('saveView').textContent=t(existing?'show':'saveView');
}
async function openList(id='') {
  try { await chrome.tabs.create({url:chrome.runtime.getURL('desk.html')+(id?'#'+id:'')}); }
  catch { failure='popupFail';refresh(); }
}
$('library').onclick=()=>openList();
$('saveView').onclick=async()=>{
  if(existing) return openList(existing.id);
  const row={...current,id:crypto.randomUUID(),progress:0,group:''};
  try {
    if(!store({...library,items:[row,...library.items]})) { refresh(); return; }
    if(temporary) throw Error();
    await openList(row.id);
  } catch { failure='popupFail'; refresh(); }
};
async function inspect() {
  refresh();
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    const [frame]=await chrome.scripting.executeScript({target:{tabId:tab.id},files:['core.js','capture.js']});
    current=frame.result;
    if (!current) throw Error();
  } catch {failure='restricted';}
  refresh();
}
inspect();
