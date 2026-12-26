'use strict'
window.live=(()=>{
  let pane,refresh,serial=0,timer,initial,closed=new Set(),previous=[]
  const api=chrome.tabs
  async function start(receive,fail){
    try{
      pane=await api.getCurrent()
      if(!pane)throw Error()
      const here=chrome.runtime.getURL('pane.html')
      initial=/^#\d+$/.test(location.hash)?Number(location.hash.slice(1)):null
      history.replaceState(null,'',location.pathname)
      refresh=async()=>{
        const turn=++serial
        try{
          const now=await api.getCurrent()
          if(!now)throw Error()
          const tabs=await api.query({windowId:now.windowId})
          if(turn!==serial)return
          const moved=pane.windowId!==now.windowId
          pane=now
          previous=Branch.observe(tabs.filter(t=>t.url?.split('#')[0]!==here),pane.windowId,pane.id,moved?[]:previous,closed)
          closed.clear()
          receive(previous,initial,moved)
          initial=null
        }catch{if(turn===serial)fail()}
      }
      function schedule(){
        ++serial
        clearTimeout(timer)
        timer=setTimeout(refresh,60)
      }
      api.onCreated.addListener(t=>{if(t.windowId===pane.windowId)schedule()})
      api.onUpdated.addListener((id,info,t)=>{
        if(t.windowId===pane.windowId&&id!==pane.id)schedule()
      })
      api.onRemoved.addListener((id,info)=>{
        if(info.windowId===pane.windowId){closed.add(id);schedule()}
      })
      api.onAttached.addListener((id,info)=>{if(id===pane.id||info.newWindowId===pane.windowId)schedule()})
      api.onDetached.addListener((id,info)=>{if(id===pane.id||info.oldWindowId===pane.windowId)schedule()})
      api.onMoved.addListener((id,info)=>{if(info.windowId===pane.windowId)schedule()})
      api.onReplaced.addListener(schedule)
      api.onActivated.addListener(info=>{if(info.tabId===pane.id)schedule()})
      chrome.runtime.onMessage.addListener((msg,sender)=>{
        if(sender.id===chrome.runtime.id&&msg.pane===pane.id){
          if(previous.some(t=>t.id===msg.select)){
            receive(previous,msg.select,false)
          }else{
            initial=msg.select
            schedule()
          }
        }
      })
      await refresh()
    }catch{fail()}
  }
  async function jump(id){
    const [current,tab]=await Promise.all([api.getCurrent(),api.get(id)])
    if(current.windowId!==pane.windowId||tab.windowId!==pane.windowId||tab.incognito||
      !/^https?:\/\//i.test(tab.url)||id===pane.id)throw Error()
    await api.update(id,{active:true})
  }
  return {start,jump,reload:()=>refresh?refresh():location.reload()}
})()
