'use strict'
chrome.action.onClicked.addListener(async tab => {
  const tabId = tab.id
  if (!Number.isInteger(tabId)) return
  let zh = false
  try { zh = (await chrome.storage.local.get('language')).language === 'zh-CN' } catch {}
  try {
    const [result] = await chrome.scripting.executeScript({
      target:{tabId}, world:'ISOLATED',
      func:()=>['http:', 'https:'].includes(location.protocol) && document.contentType === 'text/html'
    })
    if (!result?.result) throw Error('unsupported')
    await chrome.scripting.executeScript({target:{tabId},world:'ISOLATED',files:['core.js','page.js']})
    await chrome.action.setBadgeText({tabId,text:''})
    await chrome.action.setTitle({tabId,title:zh ? 'LXHintCorolla · 开启或关闭键盘阅读' : 'LXHintCorolla · Start or stop keyboard reading'})
  } catch {
    try {
      await chrome.action.setTitle({tabId,title:zh ? '此页受限。请在普通网页重试。' : 'Page unavailable. Try a regular web page.'})
      await chrome.action.setBadgeText({tabId,text:'!'})
    } catch { /* The tab may have closed. */ }
  }
})
