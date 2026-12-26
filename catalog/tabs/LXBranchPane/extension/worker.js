'use strict'
// No passive history collection. The tree and its listeners live in the pane.
const opening=new Set()
chrome.action.onClicked.addListener(async tab=>{
  const {windowId,id}=tab
  if(opening.has(windowId)||tab.incognito)return
  opening.add(windowId)
  try {
    const url=chrome.runtime.getURL('pane.html')
    const existing=(await chrome.tabs.query({windowId})).find(t=>t.url?.split('#')[0]===url)
    if(existing){
      if(existing.id!==id){
        const target=await chrome.tabs.get(existing.id)
        if(target.windowId!==windowId||target.url?.split('#')[0]!==url)return
        await chrome.tabs.update(existing.id,{active:true})
        await chrome.runtime.sendMessage({pane:existing.id,select:id}).catch(()=>{})
      }
    }else await chrome.tabs.create({windowId,url:url+'#'+id,active:true})
  }catch{
    // Window closed during the click. The next action starts a fresh lookup.
  }finally{opening.delete(windowId)}
})
