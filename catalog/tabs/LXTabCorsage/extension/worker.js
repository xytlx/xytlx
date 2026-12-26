'use strict';
importScripts('core.js');
const {tabs,tabGroups:groups,storage:{session}}=chrome;
const {fail,same,guard,members}=Core;
const key=w=>'last-'+w;
const meta=g=>({title:g.title,color:g.color,collapsed:g.collapsed});

async function snapshot(w){
  const list=await tabs.query({windowId:w});
  const native=await groups.query({windowId:w});
  if(!list.length||list.some(t=>t.groupId!==-1&&!native.some(g=>g.id===t.groupId)))fail('stale');
  return Core.ordered({
    window:w,
    tabs:list.map(t=>({id:t.id,group:t.groupId,pinned:t.pinned,selected:t.highlighted,active:t.active})),
    groups:native.map(g=>({id:g.id,title:g.title||'',color:g.color,collapsed:g.collapsed,shared:!!g.shared}))
  });
}
async function checkWindow(w,ids){
  for(const id of ids){
    const t=await tabs.get(id);
    if(t.windowId!==w||t.pinned)fail('stale');
  }
}
async function groupHere(w,tabIds,id){
  await checkWindow(w,tabIds);
  if(id!==undefined&&(await groups.get(id)).windowId!==w)fail('stale');
  return tabs.group(id===undefined?{tabIds,createProperties:{windowId:w}}:{tabIds,groupId:id});
}
async function edit(w,id,fields){
  const g=await groups.get(id);
  if(g.windowId!==w||g.shared)fail('stale');
  await groups.update(id,fields);
}
async function fold(f,id,collapsed){
  if(collapsed&&f.tabs.some(t=>t.active&&t.group===id)){
    const alt=f.tabs.find(t=>t.group!==id&&!f.groups.find(g=>g.id===t.group)?.collapsed);
    if(!alt)fail('visible');
    await tabs.update(alt.id,{active:true});
  }
  await edit(f.window,id,{collapsed});
}
async function apply(f,c){
  const w=f.window,g=guard(f,c);
  if(c.op==='jump'){
    const t=members(f,c.id)[0];
    if(g.collapsed)await edit(w,c.id,{collapsed:false});
    await checkWindow(w,[t.id]);
    await tabs.update(t.id,{active:true});
  }else if(c.op==='fold')await fold(f,c.id,c.collapsed);
  else if(c.op==='edit')await edit(w,c.id,{title:c.title,color:c.color});
  else{
    const ids=f.tabs.filter(t=>t.selected&&t.group!==g?.id).map(t=>t.id);
    const id=await groupHere(w,ids,g?.id);
    c.id=id;
    if(c.op==='new')await edit(w,id,{title:c.title,color:c.color,collapsed:false});
    else if(g.collapsed)await edit(w,id,{collapsed:false});
  }
  const post=await snapshot(w),result=post.groups.find(a=>a.id===c.id);
  if(!result||f.tabs.length!==post.tabs.length)fail('partial');
  const moving=['new','add'].includes(c.op);
  for(const t of f.tabs){
    const b=post.tabs.find(x=>x.id===t.id);
    if(!b||b.pinned!==t.pinned||b.group!==(moving&&t.selected?c.id:t.group))fail('partial');
  }
  if((c.op==='fold'?c.collapsed:c.op==='edit'?g.collapsed:false)!==result.collapsed)fail('partial');
  if(['new','edit'].includes(c.op)&&(result.title!==c.title||result.color!==c.color))fail('partial');
  if(c.op==='jump'&&!post.tabs.some(t=>t.group===c.id&&t.active))fail('partial');
  for(const prev of f.groups){
    if(prev.id===c.id)continue;
    const now=post.groups.find(t=>t.id===prev.id);
    if(now&&JSON.stringify(meta(prev))!==JSON.stringify(meta(now)))fail('partial');
  }
  return post;
}

// Place restored blocks at their original offsets. Some Chromium versions keep a
// different order inside a group. Verify membership independently from ordering.
async function restoreOrder(w,want,moved){
  const touched=new Set(moved.map(t=>t.group));
  for(let i=0;i<want.tabs.length;){
    const t=want.tabs[i],n=t.group===-1?1:members(want,t.group).length;
    if(t.pinned){i++;continue}
    if(t.group===-1?!moved.some(a=>a.id===t.id):!touched.has(t.group)){i+=n;continue}
    const now=await snapshot(w);
    if(t.group===-1&&now.tabs[i]?.id!==t.id){
      await checkWindow(w,[t.id]);await tabs.move(t.id,{index:i});
    }else if(t.group!==-1&&touched.has(t.group)&&now.tabs[i]?.group!==t.group){
      if((await groups.get(t.group)).windowId!==w)fail('stale');
      await groups.move(t.group,{index:i});
    }
    i+=n;
  }
}
async function undo(record,now){
  const {before,after,op,id}=record,w=before.window;
  if(!same(after,now,true))fail('stale');
  const want=structuredClone(before);
  const moved=want.tabs.filter(t=>after.tabs.find(b=>t.id===b.id)?.group!==t.group);
  if(moved.length){
    const plain=moved.filter(t=>t.group===-1).map(t=>t.id);
    if(plain.length){await checkWindow(w,plain);await tabs.ungroup(plain)}
    for(const g of want.groups){
      const ids=moved.filter(t=>t.group===g.id).map(t=>t.id);
      if(!ids.length)continue;
      const existing=after.groups.some(h=>h.id===g.id);
      const restored=await groupHere(w,ids,existing?g.id:undefined);
      if(!existing){
        for(const t of want.tabs)if(t.group===g.id)t.group=restored;
        g.id=restored;
        await edit(w,g.id,{title:g.title,color:g.color});
      }
    }
    await restoreOrder(w,want,moved);
  }
  const restoredGroups=(await snapshot(w)).groups;
  for(const g of want.groups){
    const current=restoredGroups.find(a=>a.id===g.id);
    if(!current)fail('partial');
    if(op==='edit'&&g.id===id)await edit(w,id,{title:g.title,color:g.color});
    if(g.collapsed!==current.collapsed){
      if(g.id!==id&&!moved.some(t=>t.group===g.id))fail('partial');
      await fold(await snapshot(w),g.id,g.collapsed);
    }
  }
  const final=await snapshot(w);
  const byId=f=>({...f,tabs:[...f.tabs].sort((a,b)=>a.id-b.id),groups:[...f.groups].sort((a,b)=>a.id-b.id)});
  if(!same(byId(want),byId(final),true))fail('partial');
  return {state:final,reordered:!same(want,final,true)};
}

async function dispatch({w,op,expected,...args}){
  const f=await snapshot(w),k=key(w);
  const record=(await session.get(k))[k];
  if(op==='read')return {state:f,undo:!!record&&same(record.after,f,true)};
  if(!same(f,expected,op==='undo'))fail('stale');
  if(op==='undo'){
    if(!record)fail('stale');
    const result=await undo(record,f);
    await session.remove(k);
    return result;
  }
  const c={op,...args};
  guard(f,c);
  const post=await apply(f,c);
  const changed=!same(f,post,true)&&op!=='jump';
  if(changed){
    try{await session.set({[k]:{before:f,after:post,op,id:c.id}})}
    catch{fail('storage')}
  }
  return {state:post,id:c.id,undo:changed||!!record&&same(record.after,post,true)};
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.url!==chrome.runtime.getURL('popup.html')||!Number.isInteger(message.w))return false;
  (async()=>{
    try{
      const result=await navigator.locks.request(key(message.w),()=>dispatch(message));
      reply(result);
    }catch(e){reply({error:['stale','pinned','shared','visible','already','name','pick','partial','storage'].includes(e.message)?e.message:'failed'})}
  })();
  return true;
});
chrome.windows.onRemoved.addListener(w=>{session.remove(key(w)).catch(()=>{})});
