// Only the browser action initiates injection. No persistent page access.
chrome.action.onClicked.addListener(async tab=>{
  const tabId=tab.id;
  try{
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','messages.js','reader.js']});
    await chrome.action.setBadgeText({tabId,text:''});
    await chrome.action.setTitle({tabId,title:'LXAltBracken · '+await title(false)});
  }catch{
    try{
      await chrome.action.setBadgeText({tabId,text:'!'});
      await chrome.action.setTitle({tabId,title:'LXAltBracken · '+await title(true)});
    }catch{/* tab already closed */}
  }
});
async function title(failed){
  let zh=false;
  try{zh=(await chrome.storage.local.get('lang')).lang==='zh-CN'}catch{}
  if(failed)return zh?'此页无法读取，请在普通 HTTPS 页面重试。':'Page unavailable. Retry on a regular HTTPS page.';
  return zh?'打开或关闭图片说明':'Show or close image descriptions';
}
