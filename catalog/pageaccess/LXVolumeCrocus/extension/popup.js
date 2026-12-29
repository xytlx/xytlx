'use strict';
let current,tabId;
const titleFor=r=>t(r.type)+' '+String(r.id).padStart(2,'0');
function saved(){
 const preset=rules.find(r=>r.site===current?.origin);
 $('saved').textContent=preset?t('library')+' · '+preset.volume+'%':t('nosaved');
 return preset;
}
function show(){
 const box=$('channels');box.replaceChildren();
 const rows=current?.rows||[];
 $('mediaCount').textContent=rows.length;
 const count=rows.filter(r=>r.fresh).length;
 $('applyNew').hidden=!count;
 $('applyNew').textContent=t('applyNew')+' · '+count;
 $('applyAll').disabled=$('resetAll').disabled=!rows.length;
 $('save').disabled=!current?.origin;
 $('blocked').textContent=current?.blocked?t('inaccessible'):'';
 if(!rows.length)box.append(make('p','hint',t(current?.origin?'empty':'restricted')));
 for(const r of rows){
  const item=make('section','channel');
  const name=titleFor(r),line=make('div','row');
  const heading=make('strong','',name);
  const info=[r.fresh?t('new'):'',r.frame?t('nested'):'',t(r.paused?'paused':'playing'),r.muted?t('muted'):''].filter(Boolean);
  line.append(heading,make('span','hint',info.join(' · ')),make('span','right digits',t('current')+' '+pct(r.volume)));
  const fader=make('input','');fader.type='range';fader.value=r.draft??Math.round(r.volume*100);
  paint(fader);label(fader,name+' · '+t('gain'));
  const out=make('span','digits',fader.value+'%');
  fader.oninput=()=>{r.draft=fader.value;out.textContent=fader.value+'%'};
  const set=make('button','set',t('set')),reset=make('button','quiet',t('reset')+' '+pct(r.original));
  set.onclick=()=>apply([r],+fader.value);reset.onclick=()=>apply([r],null);
  const use=make('button','quiet use');
  use.append(icon('sliders'));label(use,t('use')+' · '+name);
  use.onclick=()=>{level(Math.round(r.volume*100));$('level').focus();status('reviewed')};
  const controls=make('div','row');controls.append(fader,out,set,reset,use);
  item.append(line,controls);box.append(item);
 }
 saved();
}
async function query(request=null){
 if(document.body.hasAttribute('aria-busy'))return;
 document.body.setAttribute('aria-busy','true');status('scanning');
 try{
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  tabId??=tab.id;
  if(tabId!==tab.id)throw Error();
  const [frame]=await chrome.scripting.executeScript({target:{tabId},func:pageMixer,args:[request]});
  const prev=current;
  current=frame.result;
  $('site').value=current.origin||'';
  if(current.origin!==prev?.origin)level(saved()?.volume??35);
  else if(request&&!current.error){
   for(const row of current.rows){
    if(request.changes.every(c=>c.id!==row.id)){
     const before=prev.rows.find(r=>r.id===row.id);
     if(before?.volume===row.volume)row.draft=before.draft;
    }
   }
  }
  if(current.error)status(current.error,'error');
  else status(request?(request.restore?'restored':'applied'):'reviewed');
 }catch{current=null;$('site').value='';status('restricted','error')}
 finally{
  show();renderRules();document.body.removeAttribute('aria-busy');document.body.dataset.ready='yes';
 }
}
async function apply(rows,value){
 const changes=Core.delta(rows,value);
 if(!await approve(changes,c=>titleFor(rows.find(r=>r.id===c.id))))return;
 await query({token:current.token,origin:current.origin,changes,allow:changes.some(c=>c.raise),restore:value===null});
}
$('applyNew').onclick=()=>apply(current.rows.filter(r=>r.fresh),+$('level').value);
$('applyAll').onclick=()=>apply(current.rows,+$('level').value);
$('resetAll').onclick=()=>apply(current.rows,null);
$('scan').onclick=()=>query();
$('manage').onclick=()=>{
 $('manager').hidden=!$('manager').hidden;
 $('manage').setAttribute('aria-expanded',String(!$('manager').hidden));
 if(!$('manager').hidden)$('manager').scrollIntoView();
};
onLanguage=show;onRules=saved;language(lang);query();
