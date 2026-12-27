'use strict';
const strings={
  title:['Catch up on a discussion','复查公开讨论'],
  scope:['Open one public HTTPS discussion and expand the replies. Only visible replies with stable IDs can be compared. Never check private conversations.','请打开单个公开 HTTPS 讨论页，展开回复。仅有稳定标识且可见的回复可对照。切勿检查私聊。'],
  data:['Saving keeps local page and reply fingerprints, times and read marks. No message text or account names are saved. Nothing is sent.','保存时仅在本机保留页面与回复指纹、时间和已读标记。不保存正文或账号，不发送数据。'],
  consent:['This is a public discussion','我确认这是公开讨论'],scan:['Check replies','检查回复'],again:['Check again','重新检查'],
  save:['Save baseline','保存基线'],undo:['Undo save','撤回保存'],clear:['Clear all data','清除所有数据'],
  base:['Baseline','基线'],now:['This visit','本次检查'],known:['Changes','可定位更新'],uncertain:['Uncertain','无法确认'],
  next:['Next unseen ↓','下一条未读 ↓'],cancel:['Cancel','取消'],confirm:['Confirm','确认'],
  overwrite:['Use this visit as the baseline? This replaces the older undo copy. Only replies visible now will be kept.','将本次可见回复设为基线？更早的撤回副本会被覆盖，只保留本次可见的回复。'],
  erase:['Clear all saved discussions, undo copies, read marks and language choice on this device? This cannot be undone.','清除本机所有讨论的基线、撤回副本、已读标记和语言偏好？此操作不可撤销。'],
  new:['New','新增'],edited:['Edited','已编辑'],absent:['Not visible','本次未见'],weak:['Unmatched','无法匹配'],
  jump:['Jump ↗','跳转 ↗'],read:['Mark seen','标为已读'],seen:['✓ Seen','✓ 已读'],reply:['Reply','回复'],unknown:['No unique ID','无唯一标识'],
  checking:['Checking visible replies…','正在检查可见回复…'],first:['Stable replies found · Save to compare on your next visit.','找到稳定回复。保存后可在下次访问时对照。'],
  none:['No stable replies. Expand the discussion or try a supported page.','没有可识别的稳定回复。请展开讨论或更换页面。'],
  saved:['Baseline saved on this device.','基线已保存在本机。'],restored:['Previous baseline restored.','已恢复上一份基线。'],
  removed:['First save undone. No baseline remains here.','已撤回首次保存，本页没有基线。'],
  done:['Comparison complete','对照完成'],cleared:['All local extension data cleared.','已清除扩展的全部本地数据。'],
  stale:['The reply or page changed. Check again before jumping.','回复或页面已变化，请重新检查后跳转。'],
  restricted:['Cannot check this page. Use the toolbar on a public HTTPS discussion.','无法检查此页。请在公开 HTTPS 讨论页从工具栏使用。'],
  private:['This looks private. Open a public discussion instead.','疑似私密页面，请改用公开讨论页。'],
  limit:['Page too large. Try a shorter thread or the offline file.','页面超出上限，请换较短的讨论或使用离线版。'],
  storage:['Local storage failed. Check available space and try again.','本地存储失败，请检查可用空间后重试。'],
  miss:['Hidden, paginated or unloaded replies may be missing. This does not establish deletion.','折叠、分页或虚拟列表可能隐藏回复，不能据此判定删除。'],
  same:['No new or edited replies in view.','本次没有可定位的新增或已编辑回复。'],
  total:['Visible with stable IDs','有稳定标识的可见回复'],unread:['unseen','未读'],blank:['No uncertain replies.','无待确认回复。'],
  jumped:['Reply highlighted on the page.','已在页面上标出回复。'],ready:['Confirm the page is public before checking.','检查前请确认页面公开。'],
  missing:['Previously visible reply','先前可见的回复'],conflict:['Saved data changed elsewhere. Check again.','其他窗口已修改数据，请重新检查。']
};
const $=id=>document.getElementById(id);
let lang='en', scan=null, state=null, unknown=false, pending=null, message='ready', busy=false;
let lastJump='';
const t=key=>strings[key][lang==='zh-CN'?1:0];
const store=chrome.storage.local;
function say(key) {
  message=key;
  $('status').dataset.key=key;
  $('status').dataset.fail=['none','storage','restricted','limit','private','stale','conflict'].includes(key);
  $('status').textContent=t(key);
}
function time(at) {
  return new Date(at).toLocaleString(lang,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
}
function textNode(tag,value,cls) {
  const el=document.createElement(tag);
  el.textContent=value;
  if(cls) el.className=cls;
  return el;
}
const stable=()=>Review.clean(scan.rows).filter(x=>x.mark).length;
function render(){
  document.documentElement.lang=lang;
  for(const el of document.querySelectorAll('[data-msg]')) el.textContent=t(el.dataset.msg);
  for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',id===lang.slice(0,2));
  say(message);
  $('scan').textContent=t(scan?'again':'scan');
  $('scan').disabled=!$('consent').checked || busy;
  $('results').hidden=!scan;
  $('intro').hidden=!!scan;
  $('save').hidden=!scan || scan.preview || !stable();
  $('undo').hidden=!state;
  $('list').replaceChildren();
  if(!scan) return;
  $('now').textContent=time(scan.at);
  $('base').textContent=state?time(state.at):'—';
  const rows=Review.compare(state?.items || [],scan.rows,state?.seen);
  const changes=state?rows.filter(x=>['new','edited'].includes(x.kind)):[];
  const doubts=rows.filter(x=>['absent','uncertain'].includes(x.kind));
  const unread=changes.filter(x=>!x.seen);
  $('known').textContent=t('known')+' · '+changes.length;
  $('uncertain').textContent=t('uncertain')+' · '+doubts.length;
  $('known').setAttribute('aria-pressed',!unknown);
  $('uncertain').setAttribute('aria-pressed',unknown);
  $('next').disabled=!unread.length;
  $('next').onclick=()=>act(async()=>{
    const start=changes.findIndex(x=>x.row.id===lastJump)+1;
    const next=changes.slice(start).find(x=>!x.seen) || unread[0];
    if(next) await jump(next);
  });
  $('hint').textContent=t('miss');
  if(state && message==='done') $('status').textContent+='  ·  '+unread.length+' '+t('unread');
  const showing=unknown?doubts:changes;
  if(!showing.length) $('list').textContent=unknown?t('blank'):state?t('same'):t('total')+' · '+stable();
  for(const [i,change] of showing.entries()){
    const {kind,row,seen}=change;
    const line=textNode('div','','entry '+kind);
    if(row?.id) {
      line.dataset.key=row.id;
      if(row.id===lastJump) line.setAttribute('aria-current','true');
    }
    const name=row?.label ? t('reply')+' #'+row.label : kind==='absent'?t('missing')+' '+(i+1):unknown?t('unknown')+' · '+(i+1):t('reply')+' '+(scan.rows.indexOf(row)+1);
    line.append(textNode('span',t(kind==='uncertain'?'weak':kind)),textNode('b',name));
    if(!unknown){
      const go=textNode('button',t('jump'),'jump');
      go.setAttribute('aria-label',t('jump')+' '+name);
      go.onclick=()=>act(()=>jump(change));
      const mark=textNode('button',t(seen?'seen':'read'),'read');
      mark.setAttribute('aria-pressed',seen);
      mark.setAttribute('aria-label',t('read')+' '+name);
      mark.onclick=()=>act(async()=>{
        const scroll=$('list').scrollTop;
        if(await persist(Review.toggle(state,change))){
          message='done';render();$('list').scrollTop=scroll;
          document.querySelectorAll('.read')[i]?.focus({preventScroll:true});
        }
      });
      line.append(go,mark);
    }
    $('list').append(line);
  }
}
async function act(fn){
  if(busy) return;
  busy=true;$('consent').disabled=true;document.body.setAttribute('aria-busy','true');
  try{await fn();}catch{say('storage');}
  finally{busy=false;$('consent').disabled=false;$('scan').disabled=!$('consent').checked;document.body.setAttribute('aria-busy','false');}
}
async function run(request){
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(request && tab.id!==scan.tab) return {error:'stale'};
    const [frame]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:inspectReplies,args:[request]});
    return {...frame.result,tab:tab.id};
  } catch {return {error:'restricted'};}
}
async function check(){
  if(!$('consent').checked) return;
  scan=state=null;lastJump='';unknown=false;message='checking';render();
  const result=await run(null);
  if(result.error) return say(result.error);
  let prior;
  try {prior=(await store.get(result.key))[result.key] || null;}
  catch {
    scan={...result,preview:true};message='storage';render();return;
  }
  if(!prior && !Review.clean(result.rows).some(r=>r.mark)) return say('none');
  state=prior;scan=result;
  message=state?'done':'first';render();
}
async function jump(change) {
  if(!$('consent').checked || !scan) return;
  const {id,mark}=change.row;
  const result=await run({key:scan.key,id,mark});
  if(result.ok) {
    lastJump=id;unknown=false;render();
    const line=[...document.querySelectorAll('.entry')].find(el=>el.dataset.key===id);
    line?.scrollIntoView({block:'nearest'});
  }
  say(result.error || 'jumped');
}
async function persist(next){
  const {key}=scan;
  const current=(await store.get(key))[key] || null;
  // The storage backend can reorder object keys on round-trip.
  const fields=['at','items','seen','previous','id','mark'];
  if(JSON.stringify(current,fields)!==JSON.stringify(state,fields)) {say('conflict');return false;}
  if(next) await store.set({[key]:next});
  else await store.remove(key);
  state=next;return true;
}
function ask(key,fn){
  pending=fn;$('question').textContent=t(key);$('ask').showModal();$('cancel').focus();
}
async function save(){
  if(await persist(Review.save(state,scan.rows,scan.at))){message='saved';unknown=false;render();}
}
$('consent').onchange=()=>{
  if(!$('consent').checked){scan=state=null;message='ready';}
  render();
};
$('scan').onclick=()=>act(check);
$('known').onclick=()=>{unknown=false;render();};
$('uncertain').onclick=()=>{unknown=true;render();};
$('save').onclick=()=>state?ask('overwrite',save):act(save);
$('undo').onclick=()=>act(async()=>{
  if(await persist(Review.undo(state))){message=state?'restored':'removed';unknown=false;render();}
});
$('clear').onclick=()=>ask('erase',async()=>{
  await store.clear();state=scan=null;lang='en';$('consent').checked=false;message='cleared';render();
});
$('cancel').onclick=()=>$('ask').close();
$('confirm').onclick=()=>{$('ask').close();act(pending);};
for(const id of ['en','zh']) $(id).onclick=()=>act(async()=>{
  lang=id==='en'?'en':'zh-CN';render();await store.set({language:lang});
});
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && changes.language){lang=Review.language(changes.language.newValue);render();}
});
(async()=>{
  try {lang=Review.language((await store.get('language')).language);}
  catch {message='storage';}
  render();document.body.hidden=false;document.body.dataset.ready='yes';
})();
