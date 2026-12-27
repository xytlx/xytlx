'use strict';
importScripts('core.js');
const store = chrome.storage.session;
const read = async () => (await store.get('pair')).pair;
const save = pair => store.set({pair});
const forget = () => store.remove('pair');

async function inspect(pair) {
  const win = await chrome.windows.get(pair.leftId).catch(()=>null);
  const tab = await chrome.tabs.get(pair.tabId).catch(()=>null);
  return {status:Pane.guard(pair,win,tab),win};
}

async function restore(pair,win) {
  if (win.state !== 'normal') await chrome.windows.update(win.id,{state:'normal'});
  if (pair.normal) {
    const updated = await chrome.windows.update(win.id,pair.normal);
    if (!Pane.same(pair.normal,updated)) throw Error('restore');
  }
  if (pair.state === 'maximized') {
    const updated = await chrome.windows.update(win.id,{state:'maximized'});
    if (updated.state !== 'maximized') throw Error('restore');
  }
  await forget();
  await chrome.windows.update(win.id,{focused:true}).catch(()=>{});
}

async function begin(m,win) {
  const [tab] = await chrome.tabs.query({windowId:win.id,active:true});
  // A toolbar popup can own OS focus. Bind the click to its exact window, tab and URL.
  if (!Pane.eligible(win,tab) || tab.id !== m.tabId || tab.url !== m.source)
    return {error:'restricted'};
  const dest = Pane.link(m.link);
  const layout = Pane.layout(m.area,m.ratio);
  if (!dest) return {error:'invalid'};
  if (!layout) return {error:'small'};
  const pair = {key:crypto.randomUUID(),leftId:win.id,tabId:tab.id,state:win.state,
    normal:win.state==='normal' ? Pane.bounds(win) : null,
    ratio:Math.round(100*layout.left.width/m.area.width)};
  // Persist before moving. A partially applied layout can still be recovered.
  await save(pair);
  try {
    if (!pair.normal) {
      const normal = await chrome.windows.update(win.id,{state:'normal'});
      pair.normal = Pane.bounds(normal);
      await save(pair);
    }
    const placed = await chrome.windows.update(win.id,layout.left);
    pair.expected = Pane.bounds(placed);
    await save(pair);
    const current = await chrome.tabs.get(tab.id);
    if (!Pane.eligible(placed,current) || current.url !== tab.url) throw Error('changed');
    const right = await chrome.windows.create({...layout.right,url:dest.href,type:'normal',focused:true});
    pair.rightId = right.id;
    await save(pair);
    return {status:'paired'};
  } catch {
    const {status,win:now}=await inspect(pair);
    if (!pair.rightId && (status==='ready' || (now && status!=='gone' && !pair.expected))) {
      try { await restore(pair,now); return {error:'failed'}; } catch { /* keep the snapshot */ }
    }
    return {error:'retry'};
  }
}
async function handle(m) {
  const win = await chrome.windows.get(m.windowId);
  if (win.incognito || win.type !== 'normal') return {error:'restricted'};
  const pair = await read();
  if (m.action==='start') return pair ? {error:'busy'} : begin(m,win);
  if (!pair) return {status:'idle'};
  const {status,win:left}=await inspect(pair);
  const member = win.id===pair.leftId || win.id===pair.rightId;
  const state = {status:member || status==='gone' ? status : 'busy',
    key:pair.key,ratio:pair.ratio,rightOpen:!!(pair.rightId && await chrome.windows.get(pair.rightId).catch(()=>null))};
  if (m.action==='check' || m.key!==pair.key) return state;
  if (m.action==='forget' && (member || status==='gone')) {
    await forget();
    return {status:'forgotten'};
  }
  if (!member || status==='gone') return state;
  if (m.action==='restore' && (status==='ready' || (status==='changed' && m.force))) {
    try { await restore(pair,left); return {status:'restored'}; }
    catch { return {error:'retry'}; }
  }
  return state;
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
  if (sender.id!==chrome.runtime.id || sender.url!==chrome.runtime.getURL('popup.html')) return;
  (async()=>{
    try { reply(await navigator.locks.request('pair',()=>handle(m))); }
    catch { reply({error:'unavailable'}); }
  })();
  return true;
});
