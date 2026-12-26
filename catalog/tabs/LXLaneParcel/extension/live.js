'use strict';
const live=true;
const transport={
  async read() {
    const ws=await chrome.windows.getAll({populate:true,windowTypes:['normal']});
    return ws.filter(Lane.regular).map(w=>({
      id:w.id,type:w.type,incognito:w.incognito,
      tabs:w.tabs.map(({id,url,pendingUrl,title,pinned,incognito,groupId,splitViewId,active})=>
        ({id,url,pendingUrl,title,pinned,incognito,groupId,splitViewId,active}))
    }));
  },
  async move(id,windowId,index) {
    await chrome.tabs.move(id,{windowId,index});
  }
};
