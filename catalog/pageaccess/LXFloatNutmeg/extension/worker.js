importScripts("words.js");
function words(code) { return code === "zh-CN" ? LXFloatWords.zh : LXFloatWords.en; }
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.lang)
    chrome.action.setTitle({title:"LXFloatNutmeg · " + words(changes.lang.newValue).action});
});
chrome.action.onClicked.addListener(async ({id:tabId}) => {
  let code;
  try { code = (await chrome.storage.local.get("lang")).lang; } catch {}
  const t = words(code);
  try {
    await chrome.scripting.executeScript({
      target:{tabId}, files:["core.js","words.js","picker.js"]
    });
    await chrome.action.setBadgeText({tabId, text:""});
    await chrome.action.setTitle({tabId,title:""});
  } catch {
    try {
      await chrome.action.setTitle({tabId, title:"LXFloatNutmeg · " + t.restricted});
      await chrome.action.setBadgeBackgroundColor({tabId,color:"#8a3d15"});
      await chrome.action.setBadgeText({tabId,text:"!"});
    } catch { /* The tab may have closed before injection. */ }
  }
});
