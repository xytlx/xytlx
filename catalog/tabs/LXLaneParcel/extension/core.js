'use strict';
const Lane = (() => {
  function regular(w) {
    return w?.type === 'normal' && w.incognito === false && Number.isInteger(w.id) &&
      w.id >= 0 && Array.isArray(w.tabs) && w.tabs.length > 0 && w.tabs.every(t =>
        !t.incognito && Number.isInteger(t.id) && t.id >= 0);
  }

  function reason(t) {
    if (t.incognito) return 'restricted';
    if (t.pinned !== false) return 'pinned';
    if (t.groupId !== -1) return 'grouped';
    if ((t.splitViewId ?? -1) !== -1) return 'split';
    if (t.pendingUrl) return 'loading';
    try {
      const u = new URL(t.url);
      if (!['http:', 'https:'].includes(u.protocol) ||
          u.hostname === 'chromewebstore.google.com' ||
          (u.hostname === 'chrome.google.com' && u.pathname.startsWith('/webstore')) ||
          (u.hostname === 'microsoftedge.microsoft.com' && u.pathname.startsWith('/addons'))) return 'restricted';
    } catch { return 'restricted'; }
    return '';
  }

  function plan(a,b,ids) {
    if (!regular(a) || !regular(b) || a.id === b.id) throw Error('windows');
    const set = new Set(ids);
    if (!set.size) throw Error('empty');
    if (set.size >= a.tabs.length) throw Error('last');
    const order = a.tabs.filter(t=>set.has(t.id));
    if (new Set([...a.tabs,...b.tabs].map(t=>t.id)).size !== a.tabs.length+b.tabs.length ||
        set.size !== ids.length || order.length !== ids.length || order.some(reason)) throw Error('restricted');
    return {base:structuredClone([a,b]), order:order.map(t=>t.id), count:0};
  }

  // A journal position identifies one exact layout. Never move any bystander.
  function layout(job, count) {
    const [a,b] = job.base;
    const done = new Set(job.order.slice(0,count));
    return [{...a,tabs:a.tabs.filter(t=>!done.has(t.id))},
      {...b,tabs:b.tabs.concat(a.tabs.filter(t=>done.has(t.id)))}];
  }

  function same(actual, expected) {
    return expected.every(w=>{
      const x = actual.find(v=>v.id===w.id);
      return regular(x) && x.tabs.length === w.tabs.length && w.tabs.every((t,i)=>{
        const now=x.tabs[i];
        return ['id','url','pendingUrl','pinned','groupId','splitViewId'].every(k=>t[k]===now[k]);
      });
    });
  }

  async function run(job,io,undo=false) {
    let count=job.count, restoring=undo;
    const finish = code => ({code,count,ticket:count ? {...job,count} : null});
    try {
      while (restoring ? count>0 : count<job.order.length) {
        const before=layout(job,count);
        const next=count+(restoring?-1:1);
        const after=layout(job,next);
        const id=job.order[restoring?next:count];
        const to=after[restoring?0:1];
        const index=to.tabs.findIndex(t=>t.id===id);
        const from=before[restoring?1:0];
        if (from.tabs.length<2 || index<0 || reason(to.tabs[index]) ||
            !same(await io.read(),before)) return finish('changed');

        // A promise can reject after a change. Classify by the observed state.
        let rejected=false;
        try { await io.move(id,to.id,index); } catch { rejected=true; }
        const actual=await io.read();
        if (same(actual,after)) {
          count=next;
          if(rejected) restoring=true;
          continue;
        }
        if (!same(actual,before)) return finish('changed');
        if (!count) return finish('failed');
        if (restoring) return finish('partial');
        restoring=true;
      }
      return finish(undo?'undone':restoring?'restored':'moved');
    } catch { return finish('unavailable'); }
  }

  return {regular,reason,plan,layout,same,run};
})();
if (typeof module !== 'undefined') module.exports=Lane;
