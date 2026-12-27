const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pref='LXHuddleMantle.lang';
let lang='en';
try{if(localStorage.getItem(pref)==='zh-CN')lang='zh-CN'}catch{}
const t=(key,args={})=>words[lang][key].replace(/\{(\w+)\}/g,(_,k)=>args[k]);
const btn=(id,label,svg='',cls='',extra='')=>`<button type="button" id="${id}" class="${cls}" ${extra}>${svg?icon(svg):''}${esc(label)}</button>`;
const relay=new Relay();
const drafts=new Map(), targets=new Map();
const draftKey=id=>[info.id,role,id].join(':');
const targetKey=()=>draftKey(root);
let info,role,root,focusId,view='all',query='',dirty=false;
let current=[],timer;
function sampleData(){
  const roles=['Atlas','Pixel','Echo','Sage'];
  const room=relay.create_room({name:'Coastal Field Guide',roles});
  let minutes=8*60+10;
  const packet={format:'LXHuddleMantle/1',room,recipient:roles[0],messages:[]};
  function note(from,to,subject,text,p=null,ack=false){
    const id=crypto.randomUUID();
    const kind=ack?'ack':p?'reply':'question';
    const at=new Date(Date.UTC(2026,4,18,0,minutes)).toISOString();
    minutes+=7;
    const m={id,kind,at,from:roles[from],to:roles[to],room:room.id,subject,text,parent:p?.id||null,root:p?.root||id};
    packet.messages.push(m);
    return m;
  }
  const print=note(0,2,'Print dimensions','Will the pocket edition fit on a single sheet?');
  note(2,0,'','Yes. Fold the sheet twice for an A6 booklet.',print);
  note(1,0,'Map legend','Could we label the two walking routes with distinct line styles?');
  const tide=note(3,0,'Tide chart sources','Should the chart credit appear below the data or on the last page?');
  note(0,3,'','Below the chart, next to the observation date.',tide);
  note(0,1,'Photo credits','Can we use just the photographer’s initials in the index?');
  const checklist=note(0,3,'Shorebird checklist','Did we include every species in the field notes?');
  note(3,0,'','All 12 species are in the final list.',checklist);
  note(2,0,'Captions for the rock pools','Do we want a scale bar in each of the close-ups?');
  const cover=note(1,0,'Cover illustration','I’ve narrowed the cover down to a lighthouse and a heron. Which one feels more like a field guide?');
  const decision=note(0,1,'','Let’s go with the heron. Keep the shoreline visible so readers can recognize the habitat.',cover);
  note(1,0,'','',decision,true);
  note(1,0,'','The heron is in place. Should I keep the title on one line?',decision);
  relay.import_packet({room:room.id,role:roles[0],packet});
  return room;
}
const sample=sampleData();
function notify(label){
  clearTimeout(timer);
  $('status').textContent=label;
  timer=setTimeout(()=>$('status').textContent='',3600);
}
function languages(dialog=false){
  return `<div class="langs">${[['en','English'],['zh-CN','简体中文']].map(([code,name],i)=>
    btn((dialog?'d':'')+(i?'zh':'en'),name,'','',`data-lang="${code}" lang="${code}" aria-pressed="${lang===code}"`)).join('')}</div>`;
}
const stamp=at=>at.slice(11,16);
function time(m,base=m){
  return `<time datetime="${m.at}" title="${m.at}">${base.at.slice(0,10)===m.at.slice(0,10)?'':m.at.slice(0,10)+' · '}${stamp(m.at)}</time>`;
}
function load(room,as=room.roles[0],thread=null){
  info=room; role=as; root=thread; view='all';query='';
  render();
  $('list').scrollTop=0;
  $('chain').scrollTop=$('chain').scrollHeight;
}
function refresh(){
  current=relay.inbox({room:info.id,role,view:'all'}).messages;
}
function render(){
  refresh();
  $('bar').innerHTML=`<span class="local">${icon('disk')}${t('offline')}</span>
    ${btn('import',t('import'),'import')}${btn('export',t('export'),'export')}
    ${btn('help','','help','bare',`aria-label="${t('help')}" title="${t('help')}"`)}${languages()}`;
  const rooms=relay.list_rooms().rooms;
  $('rail').innerHTML=`<div class="roomRow"><label for="room">${t('room')}</label>${info.id===sample.id?`<span class="demo">${t('sample')}</span>`:`<span title="${info.id}">#${info.id.slice(0,6)}</span>`}</div>
    <div class="selectWrap"><select id="room" title="${esc(info.name)} · ${info.id}">${rooms.map(r=>`<option value="${r.id}" ${r.id===info.id?'selected':''}>${esc(r.name)}${rooms.filter(o=>o.name===r.name).length>1?' · '+r.id.slice(0,6):''}</option>`).join('')}</select>${icon('down')}</div>
    ${btn('newRoom',t('newRoom'),'plus','railBtn')}
    <div class="roleTitle">${t('roles')} <span>${info.roles.length}</span></div>
    <div class="roles scroll">${info.roles.map((name,i)=>{
      const n=relay.inbox({room:info.id,role:name,view:'all'}).messages.filter(m=>m.kind==='question').length;
      return `<button type="button" data-role="${i}" aria-pressed="${name===role}" title="${esc(t('switch',{name}))}">${avatar(name)}<span>${esc(name)}</span><b>${n}</b></button>`;
    }).join('')}</div>
    <div class="bottom">${letter}${btn('sample',t('sampleOpen'),'sample','railBtn')}<p>${t('session')}</p></div>`;
  $('filters').innerHTML=`<div class="heading"><h2>${t('threads')}</h2>${btn('compose',t('compose'),'compose','primary')}</div>
    <label class="search">${icon('search')}<input type="search" id="search" maxlength="100" value="${esc(query)}" placeholder="${t('search')}" aria-label="${t('search')}"></label>
    <div class="views">${['all','received','sent'].map(v=>btn(v,t(v),'','',`aria-pressed="${view===v}"`)).join('')}</div>`;
  renderList();
}
function renderList(){
  const groups=new Map();
  for(const m of current){
    if(!groups.has(m.root))groups.set(m.root,[]);
    groups.get(m.root).push(m);
  }
  const shown=[...groups.values()].filter(arr=>arr.some(m=>
    (view==='all'||(view==='received'?m.to===role:m.from===role)) &&
    [m.from,m.to,m.subject,m.text].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  )).sort((a,b)=>b.at(-1).at.localeCompare(a.at(-1).at));
  if(!shown.some(arr=>arr[0].id===root))root=shown[0]?.[0].id;
  $('list').innerHTML=shown.map(arr=>{
    const q=arr[0],last=arr.at(-1),peer=q.to===role?q.from:q.to;
    const pending=last.to===role&&last.kind!=='ack';
    return `<button type="button" class="thread" data-root="${q.id}" aria-pressed="${root===q.id}">
      <span class="threadTop">${avatar(peer)}<strong>${esc(peer)}</strong>${time(last)}</span>
      <span class="subject">${pending?'<i></i>':''}${esc(q.subject)}</span>
      <span class="excerpt">${last.kind==='ack'?icon('ack'):last.from===role?icon('reply'):''}${esc(last.text||t('ack'))}</span></button>`;
  }).join('')||`<p class="hint">${t(current.length?'noBody':'emptyBody')}</p>`;
  renderThread();
}
function renderThread(){
  const chain=current.filter(m=>m.root===root);
  const q=chain[0];
  if(!q){
    $('topic').innerHTML=$('composer').innerHTML='';
    $('chain').innerHTML=`<div class="empty">${icon('inbox')}<h2>${t(current.length?'noResults':'empty')}</h2>
      <p>${t(current.length?'noBody':'emptyBody')}</p>${current.length?'':btn('askFirst',t('compose'),'compose','primary')}</div>`;
    return;
  }
  const peer=q.from===role?q.to:q.from;
  const incoming=chain.filter(m=>m.kind!=='ack' && m.to===role);
  focusId=targets.get(targetKey())||incoming.at(-1)?.id;
  const index=id=>chain.findIndex(m=>m.id===id)+1;
  $('topic').innerHTML=`<h2>${esc(q.subject)}</h2>
    <div class="meta">${icon('chat')}${t(chain.length===1?'viaOne':'via',{n:chain.length})}<span>·</span>${q.at.slice(0,10)} <span>·</span> UTC</div>`;
  $('chain').innerHTML=chain.map((m,i)=>{
    const ack=m.kind==='ack',received=m.to===role;
    const confirmed=chain.some(x=>x.kind==='ack' && x.parent===m.id);
    const reference=`<button type="button" class="ref" data-ref="${m.parent}" title="${t('go',{n:index(m.parent)})}">${esc(t(ack?'confirmed':'parent',{n:index(m.parent)}))}</button>`;
    return `<article id="m-${m.id}" class="${ack?'receipt':'note'}" tabindex="-1">
      ${ack?`<span class="seal">${icon('ack')}</span>`:avatar(m.from)}
      <div><div class="line"><strong>${esc(m.from)}</strong>
        ${m.parent?reference:`<span class="tag">${t('question')}</span>`}${time(m,q)}</div>
        ${ack?'':`<p>${esc(m.text)}</p>`}
        ${!ack&&received?`<div class="actions">
          <button type="button" class="pick" data-reply="${m.id}">${icon('reply')}${t('reply')}</button>
          ${confirmed?'':`<button type="button" class="ack" data-ack="${m.id}">${icon('ack')}${t('acknowledge')}</button>`}</div>`:''}
      </div></article>`;
  }).join('');
  $('composer').innerHTML=focusId?`<div class="composerBox"><label for="answer">${icon('reply')}${esc(t('replyTo',{name:peer}))} · #${index(focusId)}</label>
    <textarea id="answer" maxlength="4000" rows="2" placeholder="${t('write')}"></textarea>
    <div class="sendRow"><span>${t('enter')}</span>${btn('send',t('send'),'send','primary')}</div></div>`:
    `<div class="waiting"><span>${esc(t('noAnswer',{name:peer}))}</span>${btn('switch',t('switch',{name:peer}),'arrow')}</div>`;
  if(focusId)$('answer').value=drafts.get(draftKey(focusId))||'';
}
function post(kind,parent){
  const args={room:info.id,from:role,parent};
  if(kind==='reply')args.text=$('answer').value;
  relay[kind](args);
  dirty=true;
  if(kind==='reply'){drafts.delete(draftKey(parent));targets.delete(targetKey())}
  load(info,role,root);
  notify(t(kind==='reply'?'sentOk':'acked'));
}

const dialog=document.querySelector('dialog');
let mode,packet,reading=false;
const label=(id,key,control)=>`<label for="${id}">${t(key)}</label>${control}`;
const input=(id,key,max)=>label(id,key,`<input id="${id}" maxlength="${max}" autocomplete="off">`);
const select=(id,items,selected)=>`<select id="${id}">${items.map(([v,l])=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
const roleList=roles=>roles.map(r=>[r,r]);
function openPanel(kind,restore=false){
  $('status').textContent='';
  mode=kind;
  let title=kind,body='',ok='',tail='';
  const others=info.roles.filter(r=>r!==role);
  if(kind==='newRoom'){
    body=input('roomName','roomName',60)+input('roles','rolesIn',310)+`<p>${t('roleHelp')}</p>`;
    ok='create';
  }else if(kind==='compose'){
    body=`<p>${esc(t('as',{name:role}))}</p>`+label('to','to',select('to',roleList(others)))+input('subject','subject',96)+
      label('question','body','<textarea id="question" maxlength="4000" rows="4"></textarea>')+`<p>${t('newHint')}</p>`;
    ok='ask';
  }else if(kind==='help'){
    body=['how1','how2','how3'].map(k=>`<h3>${t(k)}</h3><p>${t(k+'b')}</p>`).join('')+`<p class="info">${t('caution')} ${t('remember')}</p>`;
  }else if(kind==='export'){
    title='exportPacket';
    const last=current.filter(m=>m.root===root).at(-1);
    body=`<div class="parcel">${letter}<div><strong>${esc(info.name)}</strong><span id="summary"></span></div></div>`+
      label('scope','scope','<select id="scope"></select>')+
      label('target','target',select('target',roleList(info.roles),last?.to||role))+
      `<p>${t('plain')}</p><details><summary>${t('preview')}</summary><textarea readonly aria-label="JSON" id="json" rows="4"></textarea></details>`;
    tail=btn('copy',t('copy'),'copy')+btn('download',t('download'),'import','primary');
  }else if(kind==='import'){
    title='importPacket';
    body=`<input hidden type="file" id="packetFile" accept=".json,application/json">${btn('file',t('file'),'file','file')}
      ${label('payload','paste','<textarea id="payload" rows="7" spellcheck="false"></textarea>')}`;
    tail=btn('inspect',t('inspect'),'arrow','primary');
  }else if(kind==='review'){
    title='importPacket';
    const r=packet.room;
    body=`<div class="info"><strong>${esc(r.name)}</strong><p>ID · ${esc(r.id)}</p>${esc(t('incoming',{name:packet.recipient}))} · ${t(packet.messages.length===1?'viaOne':'via',{n:packet.messages.length})}</div>
      ${label('expected','expect',select('expected',[['',t('choose')],...roleList(r.roles)]))}
      <p>${t('verify')}</p>`;
    tail=btn('back',t('edit'));ok='merge';
  }
  const previous=restore?[...dialog.querySelectorAll('textarea,input:not([type="file"]),select')].map(e=>[e.id,e.value]):[];
  $('fault').textContent='';
  $('panel').innerHTML=`<div class="dialogHeading">${languages(true)}${btn('close','','close','bare',`aria-label="${t('close')}"`)}</div>
    <h2 id="dialogTitle">${t(title)}</h2>${body}
    <div class="footer">${tail || (ok?btn('cancel',t('cancel')):'')}${ok?btn('confirm',t(ok),'','primary'):''}</div>`;
  for(const [id,v] of previous)if($(id))$(id).value=v;
  if(mode==='export')updatePacket(previous.find(([id])=>id==='scope')?.[1]);
  if(!dialog.open)dialog.showModal();
  if(kind==='help')$('close').focus();
  const first=dialog.querySelector('input:not([hidden]),select,#file');
  if(first)first.focus();
}
function updatePacket(scope){
  const scoped=current.find(m=>m.id===root);
  $('scope').innerHTML=(scoped?`<option value="one">${t('one')}</option>`:'')+`<option value="every">${t('every')}</option>`;
  if(scope==='every')$('scope').value=scope;
  // Changing recipient must never widen a single-thread export.
  const single=$('scope').value==='one';
  for(const item of $('target').options)item.disabled=single && !member(scoped,item.value);
  if(single && !member(scoped,$('target').value))$('target').value=role;
  const args={room:info.id,role:$('target').value};
  if($('scope').value==='one')args.root=root;
  const data=relay.export_packet(args);
  $('json').value=JSON.stringify(data);
  const n=data.messages.length,k=new Set(data.messages.map(m=>m.root)).size;
  $('summary').textContent=t(n===1?'summaryOne':k===1?'summarySingle':'summary',{n,k});
}
function inspect(){
  const text=$('payload').value;
  if(new TextEncoder().encode(text).length>1048576)throw new Error('readError');
  try{packet=JSON.parse(text)}catch{throw new Error('readError')}
  if(!packet?.room || !Array.isArray(packet.messages))throw new Error('format');
  // Preview against an isolated relay. The user confirms the intended recipient separately.
  new Relay().import_packet({room:packet.room.id,role:packet.recipient,packet});
  openPanel('review');
}
function confirm(){
  if(mode==='newRoom'){
    const roles=$('roles').value.split(/[,，]/).map(r=>r.trim());
    const data=relay.create_room({name:$('roomName').value,roles});
    dirty=true;load(data);
  }else if(mode==='compose'){
    const q=relay.send_question({room:info.id,from:role,to:$('to').value,subject:$('subject').value,text:$('question').value});
    dirty=true;load(info,role,q.id);notify(t('sentOk'));
  }else if(mode==='review'){
    const result=relay.import_packet({room:packet.room.id,role:$('expected').value,packet});
    const last=packet.messages.at(-1);
    dirty=true;load(packet.room,result.role,last?.root);
    notify(t('merged',{n:result.added,d:result.duplicates}));
  }
  dialog.close();
}
function translate(code){
  const positions=['chain','list','rail'].map(id=>[id,$(id).scrollTop]);
  lang=code;
  document.documentElement.lang=lang;
  $('status').textContent='';
  try{localStorage.setItem(pref,lang)}catch{notify(t('storage'))}
  render();
  for(const [id,v] of positions)$(id).scrollTop=v;
  if(dialog.open)openPanel(mode,true);
  else $(lang==='en'?'en':'zh').focus();
}
function fail(error){
  const message=error.message==='readError'?t('readError'):explain(error.message,lang);
  if(dialog.open)$('fault').textContent=message;
  else notify(message);
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b||reading)return;
  const d=b.dataset;
  try{
    if(d.lang)return translate(d.lang);
    if(d.role)return load(info,info.roles[Number(d.role)],root);
    if(d.root){
      root=d.root;renderList();$('chain').scrollTop=$('chain').scrollHeight;
      document.querySelector('[data-root="'+root+'"]').focus({preventScroll:true});
      return;
    }
    if(d.ref)return $('m-'+d.ref).focus();
    if(d.reply){
      targets.set(targetKey(),d.reply);renderThread();$('answer').focus();return;
    }
    if(d.ack)return post('acknowledge',d.ack);
    switch(b.id){
      case 'send':post('reply',focusId);break;
      case 'sample':load(sample);break;
      case 'switch':load(info,current.find(m=>m.root===root).to,root);break;
      case 'sent':case 'received':case 'all':view=b.id;render();$(view).focus();break;
      case 'close':case 'cancel':dialog.close();break;
      case 'askFirst':openPanel('compose');break;
      case 'help':case 'compose':case 'newRoom':case 'export':case 'import':openPanel(b.id);break;
      case 'file':$('packetFile').click();break;
      case 'inspect':inspect();break;
      case 'back':openPanel('import');$('payload').value=JSON.stringify(packet);break;
      case 'confirm':confirm();break;
      case 'copy':
        try{await navigator.clipboard.writeText($('json').value);$('fault').textContent=t('copied')}
        catch{dialog.querySelector('details').open=true;$('json').select();$('fault').textContent=t('manual')}
        break;
      case 'download':{
        const a=document.createElement('a');
        const href=URL.createObjectURL(new Blob([$('json').value],{type:'application/json'}));
        a.href=href;
        a.download='LXHuddleMantle-'+info.id.slice(0,8)+'-'+$('target').value+'.json';
        a.click();setTimeout(()=>URL.revokeObjectURL(href),30000);dialog.close();notify(t('saved'));break;
      }
    }
  }catch(error){fail(error)}
});
document.addEventListener('change',async e=>{
  const x=e.target;
  try{
    if(x.id==='room')load(relay.list_rooms().rooms.find(r=>r.id===x.value));
    if(x.id==='target'||x.id==='scope')updatePacket($('scope').value);
    if(x.id==='packetFile'&&x.files.length){
      const f=x.files[0];x.value='';
      if(f.size>1048576)throw new Error('readError');
      reading=true;$('fault').textContent=t('reading');dialog.setAttribute('aria-busy','true');
      try{
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
        $('payload').value=text;
      }catch{throw new Error('readError')}
      finally{reading=false;dialog.removeAttribute('aria-busy')}
      inspect();
    }
  }catch(error){fail(error)}
});
dialog.addEventListener('cancel',e=>{if(reading)e.preventDefault()});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){query=e.target.value;renderList()}
  if(e.target.id==='answer')drafts.set(draftKey(focusId),e.target.value);
});
document.addEventListener('keydown',e=>{
  if(e.target.id==='answer' && (e.ctrlKey||e.metaKey) && e.key==='Enter'&&!e.isComposing){
    e.preventDefault();$('send').click();
  }
});
window.addEventListener('beforeunload',e=>{
  if(dirty||[...drafts.values()].some(Boolean)||(dialog.open && dialog.querySelector('input:not([hidden]),textarea:not([readonly])')?.value)){
    e.preventDefault();e.returnValue=true;
  }
});
document.documentElement.lang=lang;
load(sample);
