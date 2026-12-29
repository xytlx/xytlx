const title = zh => zh ? 'LXKeyDamson · 选择多行输入框' : 'LXKeyDamson · Choose a text area';
async function chinese() {
  try { return (await chrome.storage.local.get('lang')).lang === 'zh-CN'; }
  catch { return false; }
}
chrome.runtime.onStartup.addListener(async () => {
  await chrome.action.setTitle({title:title(await chinese())});
});
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area === 'local' && changes.lang)
    await chrome.action.setTitle({title:title(changes.lang.newValue === 'zh-CN')});
});
chrome.action.onClicked.addListener(async tab => {
  const tabId = tab.id;
  try {
    await chrome.action.setBadgeText({tabId, text:''});

    await chrome.scripting.executeScript({target:{tabId}, files:['guard.js','select.js']});
  } catch {
    // Browser settings, store pages and other restricted documents cannot host the picker.
    const zh = await chinese();
    try {
      await chrome.action.setBadgeBackgroundColor({tabId, color:'#7632c5'});
      await chrome.action.setTitle({tabId, title:zh
        ? '无法在此页启用，请在普通网页重试。'
        : 'Unavailable here. Try a regular web page.'});
      await chrome.action.setBadgeText({tabId, text:'!'});
    } catch { /* the tab may already be closed */ }
  }
});
