chrome.action.onClicked.addListener(async ({id:tabId})=>{
  if(tabId==null)return;
  let text='',title='LXPruneHarebell';
  try{
    const [entry]=await chrome.scripting.executeScript({target:{tabId},files:['picker.js']});
    if(!entry?.result)throw Error('Unsupported');
  }catch{
    let zh=false;
    try{zh=(await chrome.storage.local.get('language')).language==='zh-CN'}catch{}
    text='!';
    title=zh?'无法在此页启用。请打开普通网页后重试。':'Cannot start here. Try a regular web page.';
  }
  try{
    await chrome.action.setBadgeBackgroundColor({tabId,color:'#462ca8'});
    await chrome.action.setBadgeText({tabId,text});
    await chrome.action.setTitle({tabId,title});
  }catch{/* The tab was closed. */}
});
