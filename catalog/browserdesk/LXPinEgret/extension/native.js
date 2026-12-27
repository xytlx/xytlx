'use strict'
const Native = (() => {
  let active, group, groups, bindings, pins
  const {check,match,allowed,existing,address} = Shelf
  async function current() {
    return (await chrome.tabs.query({active:true,currentWindow:true}))[0]
  }
  async function discover(tab) {
    // Names may collide across windows. Only group metadata is needed here.
    return tab.groupId<0 ? [] : chrome.tabGroups.query({})
  }
  async function start(data) {
    active = await current()
    groups = active && !active.incognito ? await discover(active) : []
    group = groups.find(g=>g.id===active.groupId && g.windowId===active.windowId)
    bindings = (await chrome.storage.session.get('bindings')).bindings || {}
    return match(data,group,groups,bindings)
  }
  async function guard(data,id) {
    const tab = await current()
    check(allowed(tab) && tab.id===active.id && tab.url===active.url && tab.groupId===active.groupId,'stale')
    const now = await discover(tab)
    const live = now.find(g=>g.id===tab.groupId)
    check(tab.windowId===active.windowId && live?.title===group?.title && live?.id===group?.id,'stale')
    if (id) check(match(data,live,now,bindings)===id,'stale')
    return tab
  }
  async function link(data,id) {
    await guard(data)
    check(group && data.groups.some(g=>g.id===id),'stale')
    const updated = Object.fromEntries(Object.entries(bindings).filter(([key,value])=>
      value!==id && groups.some(g=>g.id===Number(key)) && data.groups.some(s=>s.id===value)))
    updated[group.id]=id
    await chrome.storage.session.set({bindings:updated})
    bindings=updated
  }
  async function candidates() {
    pins=(await chrome.tabs.query({windowId:active.windowId,pinned:true})).filter(allowed)
    return pins
  }
  async function capture(data,id,source) {
    let t=await guard(data,id)
    if(source!=null) {
      const choice=pins.find(p=>p.id===Number(source))
      check(choice,'stale')
      t=await chrome.tabs.get(choice.id)
      check(allowed(t) && t.pinned && t.windowId===active.windowId && t.url===choice.url,'stale')
    }
    return {url:t.url,name:(t.title || new URL(t.url).hostname).slice(0,120)}
  }
  async function launch(data,id,url) {
    const tab=await guard(data,id)
    const {windowId,groupId}=tab
    const tabs=await chrome.tabs.query({windowId,groupId})
    const found=existing(tabs,url,windowId,groupId)
    if (found!==undefined) {
      await chrome.tabs.update(found,{active:true})
      return 'focused'
    }
    // Finish grouping the one new background tab before activation closes the popup.
    const created=await chrome.tabs.create({url:address(url),active:false,windowId})
    try {
      if(groupId>=0) await chrome.tabs.group({groupId,tabIds:[created.id]})
      await chrome.tabs.update(created.id,{active:true})
      return 'opened'
    } catch { throw new Error('partial') }
  }
  return {start,link,candidates,capture,launch,
    ambiguous(data) {
      const name=group?.title?.trim()
      return name && (groups.filter(g=>g.title?.trim()===name).length>1 ||
        data.groups.filter(g=>g.name===name).length>1)
    },
    get tab(){return active},get group(){return group},get usable(){return allowed(active)}}
})()
