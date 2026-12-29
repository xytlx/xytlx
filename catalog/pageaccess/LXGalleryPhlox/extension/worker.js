chrome.action.onClicked.addListener(async tab => {
  if (tab.id == null) return;
  const tabId = tab.id;
  try {
    await chrome.action.setBadgeText({tabId, text: ''});
    await chrome.action.setTitle({tabId, title:'LXGalleryPhlox'});
    await chrome.scripting.executeScript({target: {tabId}, files:['content.js']});
  } catch {
    let zh = false;
    try { zh = (await chrome.storage.local.get('lang')).lang === 'zh-CN'; } catch {}
    try {
      await chrome.action.setBadgeText({tabId, text:'!'});
      await chrome.action.setTitle({tabId, title:zh ? '无法在此页运行，请打开普通网页。' : 'Unavailable here. Try a regular web page.'});
    } catch { /* Tab closed. */ }
  }
});
