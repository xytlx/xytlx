'use strict';
importScripts('core.js');

// Events can overlap. Always read durable data inside the lock, including on a cold start.
async function refresh() {
  try {
    await navigator.locks.request('alder-schedule',async()=>{
      const {items=[],lang} = await chrome.storage.local.get(['items','lang']);
      if (!Alder.validList(items)) throw Error('invalid data');
      const {count,next} = Alder.group(items);
      const zh = Alder.language(lang)==='zh-CN';
      const old = await chrome.alarms.get('due');
      if (next === null) {
        if (old) await chrome.alarms.clear('due');
      } else if (old?.scheduledTime !== next) {
        await chrome.alarms.create('due',{when:next});
      }
      await chrome.action.setBadgeBackgroundColor({color:'#933D19'});
      await chrome.action.setBadgeText({text:count ? String(count) : ''});
      await chrome.action.setTitle({title:'LXRemindAlder · '+(zh ? '已到期 '+count : count+' due')});
    });
  } catch {
    await chrome.action.setBadgeText({text:'!'});
  }
}

// Only a toolbar invocation starts a capture. The URL contains no page metadata.
chrome.action.onClicked.addListener(async tab=>{
  if (tab.incognito) return;
  try {
    await chrome.tabs.create({windowId:tab.windowId,url:chrome.runtime.getURL('index.html#'+tab.id)});
    await refresh();
  } catch { await chrome.action.setBadgeText({text:'!'}); }
});
chrome.runtime.onInstalled.addListener(refresh);
chrome.runtime.onStartup.addListener(refresh);
chrome.alarms.onAlarm.addListener(alarm=>{ if (alarm.name==='due') void refresh(); });
chrome.storage.onChanged.addListener((changes,area)=>{ if (area==='local') void refresh(); });
void refresh();
