async function language() {
  try { return (await chrome.storage.local.get('lang')).lang==='zh-CN' }
  catch { return false }
}
async function title() {
  await chrome.action.setTitle({title:'LXMediaCicada · '+(await language()?'打开字幕面板':'Open subtitle controls')})
}
chrome.runtime.onInstalled.addListener(()=>title().catch(()=>{}))
chrome.storage.onChanged.addListener(()=>title().catch(()=>{}))
chrome.action.onClicked.addListener(async tab=>{
  if (tab.id===undefined) return
  const tabId=tab.id
  try {
    await chrome.scripting.executeScript({target:{tabId},files:['core.js','view.js','app.js']})
    await chrome.action.setBadgeText({tabId,text:''})
  } catch {
    try {
      await chrome.action.setBadgeText({tabId,text:'!'})
      const message=await language()?'当前页面受限，请打开普通视频网页':'Page restricted. Open a normal video page.'
      await chrome.action.setTitle({tabId,title:'LXMediaCicada · '+message})
    } catch { /* The tab may already be gone. */ }
  }
})
