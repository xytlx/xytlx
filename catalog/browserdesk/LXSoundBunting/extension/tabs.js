'use strict';
const owner=chrome.runtime.id;
const owned=t=>Sound.ours(t,owner);
let current;
async function scan(mode, ids){
  if(busy) return;
  pending(true,mode?'busy':'checking');
  try{
    const result=mode && await Sound.change(chrome.tabs,owner,rows,mode,ids);
    const win=await chrome.windows.getCurrent();
    current=win.id;
    const tabs=await chrome.tabs.query({});
    const windows=[...new Set(tabs.filter(t=>!t.incognito).map(t=>t.windowId))].sort((a,b)=>a-b);
    rows=tabs.filter(t=>Sound.visible(t,owner))
      .map(({id,windowId,index,audible,mutedInfo,discarded})=>({id,windowId,index,audible,mutedInfo,discarded}))
      .sort((a,b)=>a.windowId-b.windowId||a.index-b.index);
    for(const t of rows) t.number=windows.indexOf(t.windowId)+1;
    if(mode) selected.clear();
    if(result) say(result.skipped?'skipped':'done',{n:result.changed,k:result.skipped});
    else say('snapshot');
  }catch{say('denied')}
  finally{pending(false);draw()}
}
async function locate(tab) {
  try {
    const fresh=await chrome.tabs.get(tab.id);
    if(!Sound.visible(fresh,owner) || fresh.windowId!==tab.windowId) throw Error('gone');
    await chrome.tabs.update(tab.id,{active:true});
    await chrome.windows.update(fresh.windowId,{focused:true});
  } catch {say('gone')}
}
function line(t){
  const own=owned(t), live=Sound.live(t), key=live?'active':own?'mine':'theirs';
  const r=el('div','line source '+key);
  const name=tr('window',{n:pad(t.number)}), position=tr('tab',{n:pad(t.index+1)});
  const dest=el('div','identity'),badge=el('span','symbol');
  badge.innerHTML=icon('window');
  const title=el('div');title.append(el('strong','',name),el('small','',tr(t.windowId===current?'here':'other')));
  dest.append(badge,title);
  const state=el('div','state');state.innerHTML=icon(live?'wave':own?'mute':'lock');state.append(tr(key));
  const tools=el('div','tools'), full=name+' · '+position;
  const mute=btn(own?'release':'mute',own?'sound':'mute','single',()=>scan(own?'release':'mute',[t.id]),false,full);
  const solo=btn('solo','solo','solo',()=>scan('solo',[t.id]),false,full);
  mute.disabled=!live&&!own;solo.disabled=!live||rows.filter(Sound.live).length<2;
  tools.append(mute,solo,btn('go','go','locate',()=>locate(t),false,full));
  r.append(checkBox(t,full),dest,el('strong','position',position),state,tools);
  return r;
}
const app={
  offline:false,eligible:Sound.live,owned,columns:['where','','state','actions'],command:scan,line,
  toolbar(){
    const b=btn('retry','retry','primary',()=>scan()); b.id='refresh';$('#add').append(b);
    for(const [key,n] of [['seen',rows.filter(Sound.live).length],['own',rows.filter(owned).length]]){
      const stat=el('span','stat '+key);stat.innerHTML=icon(key==='seen'?'wave':'mute');stat.append(tr(key,{n}));$('#controls').append(stat);
    }
  },
  summary(){
    $('#summary').textContent=tr('windows',{n:new Set(rows.map(t=>t.windowId)).size});
  }
};
boot();scan();
