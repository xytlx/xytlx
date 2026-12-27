'use strict';
const $=id=>document.getElementById(id);
const langKey='LXInboxCivet.lang';
let language='en';
try{if(localStorage.getItem(langKey)==='zh-CN')language='zh-CN'}catch{}
const t=key=>messages[language][key];
const paths={
  import:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  save:'M12 3v12m5-5-5 5-5-5M4 15v5h16v-5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3h.01',
  lens:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  file:'M5 3h10l4 4v14H5zM9 11h6m-6 4h6M14 3v5h5',
  link:'m10 14 4-4m-3-3 3-3a4.25 4.25 0 0 1 6 6l-3 3M7 11l-3 3a4.25 4.25 0 0 0 6 6l3-3',
  left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',check:'m4 12 5 5L20 6',
  plus:'M12 5v14M5 12h14',minus:'M5 12h14',redo:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  shield:'M4 5l8-3 8 3v6q0 7-8 11-8-4-8-11zM12 8v5m0 3h.01',
  stack:'m3 7 9-5 9 5-9 5zm0 5 9 5 9-5M3 17l9 5 9-5',
  user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2q0-5 8-5t8 5v2',
  tag:'M3 3h9l9 9-9 9-9-9zM8 8h.1',claim:'M5 4h14v16l-7-5-7 5z',
  inbox:'M3 13l4-9h10l4 9v7H3zM3 13h5l2 3h4l2-3h5',
  pencil:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',done:'M21 12a9 9 0 1 1-9-9h2m-6 9 4 4 9-11',
  signal:'M5 19v-4m6 4V9m6 10V4'
};
function icon(key){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[key]);svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');svg.classList.add('ico');svg.append(path);return svg;
}
function node(tag,cls,...contents){
  const el=document.createElement(tag);el.className=cls;el.append(...contents);return el;
}
function label(el,key,symbol,only=false){
  el.replaceChildren();
  if(symbol)el.append(icon(symbol));
  if(!only)el.append(t(key));
  else {el.title=t(key);el.setAttribute('aria-label',t(key))}
}
function button(id,key,fn,cls='',symbol,only=false){
  const el=node('button',cls);if(id)el.id=id;el.onclick=fn;label(el,key,symbol,only);return el;
}
const tag=(str,cls='')=>node('span','tag '+cls,str);
const line=(...items)=>node('div','line',...items);
const val=v=>(Array.isArray(v)?v.join(', '):v)||'—';
const isChanged=r=>Civet.blocked(r)||r.change==='updated';
let review,selected,mode='edit',filter='all',sample=true,dirty=false;
let visible=[],prior=new Map(),timer,summary='';
const current=()=>review.rows.find(r=>r.source.id===selected);
function notice(text,error=false){
  clearTimeout(timer);
  $('feedback').textContent=text;
  $('feedback').classList.toggle('error',error);
  timer=setTimeout(()=>{$('feedback').textContent=''},4800);
}
function safeToReplace(){return sample||!dirty||window.confirm(t('replace'))}
function setInbox(newReview,isSample,old,stats){
  review=newReview;sample=isSample;dirty=false;summary=stats;
  prior=new Map(old?.rows.map(r=>[r.source.id,r.source]));
  $('query').value='';filter='all';mode='edit';selected=review.rows[0]?.source.id;
  $('issues').scrollTop=0;$('sheet').scrollTop=0;notice('');paint();
}
function example(){
  if(!safeToReplace())return;
  const topics=[
    ['WEB-284','Keep filters when switching views','High','Navigation','Switching between board and list drops the selected team and label filters. Reopening the project should start a fresh view.'],
    ['WEB-279','Restore the last open tab','High','Workspace','Remember the selected tab for each project. If it no longer exists, open the overview. Do not store the contents of a tab.'],
    ['API-113','Clarify export error messages','Medium','Exports','A failed export needs to explain how to retry.'],
    ['WEB-271','Align keyboard shortcuts','Medium','Accessibility','Keep keyboard shortcuts consistent between the editor and preview.'],
    ['API-108','Skip empty archive entries','Low','Exports','Prevent zero-byte items from appearing twice in the index.'],
    ['WEB-263','Show dates in local time','Low','Activity','Retire the timestamp experiment.'],
    ['WEB-254','Polish the empty project view','Low','Workspace','Help a new team add its first item.']
  ];
  const data=topics.map(([id,title,priority,topic,description],i)=>({id,title,priority,labels:[topic],
    description,team:id.startsWith('WEB')?'Web platform':'Platform API',assignee:'Rowan',
    state:i===2?'In progress':'Todo',version:'v1',url:'https://example.org/issues/'+id}));
  const old=Civet.run('screen',{data,owner:'Rowan'}).review;
  data[1]={...data[1],description:'Restore the most recent tab per project. Fall back to Overview after a tab is removed. Keep the selection for this session only.',version:'v2',priority:'Urgent'};
  data[4]={...data[4],assignee:'Sage'};data[5]={...data[5],state:'Canceled'};
  const r=Civet.run('compare',{data,review:old}).review;
  Object.assign(r.rows[0],{goal:'Preserve the selected team and label filters when moving between list and board views.',
    scope:'Update the view switcher and shared filter state. Leave saved views and server queries unchanged.',
    checks:['Switching to the board keeps both active filters.','Returning to the list shows the same matching issues.','Clearing filters resets both views.']});
  Object.assign(r.rows[1],{goal:'Reopen the last tab for each project.',scope:'Keep changes inside the workspace navigation.',checks:['A missing tab falls back to Overview.']});
  Object.assign(r.rows[3],{goal:'Align editor shortcuts.',scope:'Keyboard commands only.',checks:['Both views use the same shortcuts.'],confirmed:true,claimed:true});
  Object.assign(r.rows[6],{goal:'Explain the first step.',scope:'Empty project copy.',checks:['An empty project shows the first action.'],confirmed:true});
  setInbox(r,true,old);
}
