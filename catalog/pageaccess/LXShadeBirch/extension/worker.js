chrome.action.onClicked.addListener(async tab => {
  try {
    await chrome.scripting.executeScript({
      target: {tabId:tab.id}, files:['core.js', 'language.js', 'reader.js']
    });
  } catch {
    await chrome.tabs.create({url:chrome.runtime.getURL('help.html')});
  }
});
chrome.runtime.onMessage.addListener((message,sender)=>{
  if (sender.id===chrome.runtime.id && message.type==='unsupported') {
    chrome.tabs.create({url:chrome.runtime.getURL('help.html')});
  }
});
