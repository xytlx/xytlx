'use strict';
// All window data is short-lived. Only the toolbar action opens this workspace.
const Native = (() => {
  async function snapshot(expected) {
    const self = await chrome.tabs.getCurrent();
    if (!self || (expected !== undefined && self.windowId !== expected)) throw Error('changed');
    const windowId = self.windowId;
    const tabs = (await chrome.tabs.query({windowId})).filter(t=>t.id!==self.id).map(Mandrel.tab);
    const groups = (await chrome.tabGroups.query({windowId})).map(({id,title,color,collapsed,shared})=>
      ({id,title:title||'',color,collapsed,shared:!!shared})).sort((a,b)=>a.id-b.id);
    return {windowId,tabs,groups};
  }

  async function attach(id,windowId,group) {
    if (group) return await chrome.tabs.group({tabIds:[id],groupId:group.id});
    return await chrome.tabs.group({tabIds:[id],createProperties:{windowId}});
  }

  const equivalent = (t,old) => t && t.host===old.host && !t.pinned && t.groupId===old.groupId;
  async function apply(before,rows,color) {
    const {windowId,groups} = before;
    if (JSON.stringify(await snapshot(windowId))!==JSON.stringify(before)) throw Error('changed');
    const changes=[];
    let failed=0;
    for(const row of rows) {
      try {
        const now = await snapshot(windowId);
        if(!equivalent(now.tabs.find(t=>t.id===row.id),row)) throw Error();
        const title=row.rule.group;
        const targets=now.groups.filter(g=>g.title===title);
        if (targets.length>1 || targets[0]?.shared ||
            now.groups.find(g=>g.id===row.groupId)?.shared) throw Error();
        const to = await attach(row.id,windowId,targets[0]);
        changes.push({id:row.id,host:row.host,groupId:to,old:row.groupId,
                      previous:groups.find(g=>g.id===row.groupId)});
        if(!targets.length) await chrome.tabGroups.update(to,{title,color:color(title)});
      } catch { failed++; }
    }
    return {windowId,changes,failed};
  }

  async function undo({windowId,changes}) {
    const recreated=new Map();
    let restored=0;
    for (const change of changes.slice().reverse()) {
      try {
        const now=await snapshot(windowId);
        const current=now.tabs.find(t=>t.id===change.id);
        if (!equivalent(current,change) || now.groups.find(g=>g.id===change.groupId)?.shared) continue;
        if (change.old===-1) {
          await chrome.tabs.ungroup(change.id);
        } else {
          const saved=change.previous;
          if (!saved) continue;
          const prior=now.groups.find(g=>g.id===(recreated.get(change.old)??change.old));
          if (prior && (prior.shared || prior.title!==saved.title)) continue;
          const id=await attach(change.id,windowId,prior);
          if (!prior) {
            recreated.set(change.old,id);
            const {title,color,collapsed}=saved;
            await chrome.tabGroups.update(id,{title,color,collapsed});
          }
        }
        restored++;
      } catch { /* Continue restoring independent tabs. */ }
    }
    return {restored,skipped:changes.length-restored};
  }
  return {snapshot,apply,undo};
})();
