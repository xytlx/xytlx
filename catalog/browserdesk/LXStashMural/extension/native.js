'use strict';
const NativeGroups = ((core) => {
  async function scan(api) {
    const groups=[];
    let skipped=0;
    const windows=await api.windows.getAll({windowTypes:['normal']});
    for(const win of windows) {
      if(win.type!=='normal' || win.incognito) continue;
      const sorted=[];
      let list;
      try { list=await api.tabGroups.query({windowId:win.id}); }
      catch { throw new Error('scanError'); }
      for(const item of list) {
        let tabs;
        try { tabs=await api.tabs.query({windowId:win.id,groupId:item.id}); }
        catch { throw new Error('scanError'); }
        tabs.sort((a,b)=>a.index-b.index);
        const g={title:item.title??'',color:item.color,collapsed:item.collapsed,tabs:[]};
        let index;
        for(const t of tabs) {
          if(t.incognito || t.windowId!==win.id || t.groupId!==item.id) continue;
          const tab={title:t.title??'',url:t.url};
          try { core.validate([{...g,tabs:[tab]}]); }
          catch { skipped++; continue; }
          index??=t.index;
          g.tabs.push(tab);
        }
        if(g.tabs.length) sorted.push({g,index});
      }
      sorted.sort((a,b)=>a.index-b.index);
      groups.push(...sorted.map(x=>x.g));
    }
    return {groups,skipped};
  }

  async function restore(api,groups,progress=()=>{}) {
    const snapshot=core.parse(core.stringify(groups));
    const win=await api.windows.create({url:'about:blank',type:'normal',focused:false});
    if(!Number.isInteger(win?.id) || win.id<0 || win.incognito) throw new Error('windowError');
    const report={opened:0,errors:[],windowId:win.id};
    let done=0;
    for(const [i,g] of snapshot.entries()) {
      const ids=[];
      for(const [j,tab] of g.tabs.entries()) {
        try {
          const created=await api.tabs.create({windowId:win.id,url:tab.url,active:false});
          if(!Number.isInteger(created.id)) throw new Error('tab');
          ids.push(created.id);
          report.opened++;
        } catch { report.errors.push({group:i+1,tab:j+1}); }
        progress(++done);
      }
      if(!ids.length) continue;
      try {
        const groupId=await api.tabs.group({tabIds:ids,createProperties:{windowId:win.id}});
        await api.tabGroups.update(groupId,{title:g.title,color:g.color,collapsed:g.collapsed});
      } catch { report.errors.push({group:i+1}); }
    }
    return report;
  }
  return {scan,restore};
})(typeof module!=='undefined'?require('./core.js'):Archive);
if(typeof module!=='undefined') module.exports=NativeGroups;
