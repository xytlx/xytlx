'use strict';
(() => {
 const $=s=>document.querySelector(s), {esc,find,own,list}=Graph;
 const langKey='LXComponentFirth.lang';
 let lang='en';
 try{if(localStorage.getItem(langKey)==='zh-CN')lang='zh-CN'}catch{}
 const t=k=>labels[lang][k];
 let m=Graph.sample(),selected='orders',tab='properties',start='',connecting=false;
 const history=Graph.historyOf(m);
 let saved=JSON.stringify(m),scale=1,auto=true,issues=[],timer,reading=false;
 const icons={
   ...Graph.glyphs,plus:'M5 12h14M12 5v14',minus:'M5 12h14',check:'M4 12l5 5L20 6',
   undo:'M9 5 3 11l6 6 M4 11h10q7 0 7 8',redo:'M15 5l6 6-6 6 M20 11H10q-7 0-7 8',
   save:'M4 3h13l4 4v14H3V3Z M7 3v6h9V3 M7 21v-7h10v7',
   open:'M3 18V5h6l3 3h8v3M3 19l3-8h16l-3 8Z',
   export:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
   help:'M2 12a10 10 0 1 1 20 0 10 10 0 0 1-20 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17v.3',
   new:'M5 2h9l5 5v15H5Z M14 2v6h5 M9 14h6M12 11v6',
   edit:'M4 16 17 3l4 4L8 20l-5 1Z M14 6l4 4',
   link:'M3 5h5v5H3Z M16 14h5v5h-5Z M8 7h4v10h4',
   layout:'M3 3h7v6H3Z M14 3h7v6h-7Z M9 15h6v6H9Z M6 9v3h12V9 M12 12v3',
   fit:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M9 9h6v6H9Z',
   properties:'M3 7h4m4 0h10M3 17h10m4 0h4 M7 4h4v6H7Z M13 14h4v6h-4Z',
   checks:'M3 12 6 15l5-6 M13 13l3 3 6-8',
   outline:'M3 5h18M3 12h18M3 19h18',
   earlier:'M6 14l6-6 6 6',later:'M6 10l6 6 6-6',next:'M9 6l6 6-6 6',
   remove:'M3 6h18M9 6V3h6v3 M6 6l1 15h10l1-15M10 10v7M14 10v7',
   sample:'M4 4h6v6H4Z M14 4h6v6h-6Z M4 14h6v6H4Z M14 14h6v6h-6Z',
   offline:'M5 10h14v11H5Z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
   warn:'M12 3 2 21h20Z M12 9v5 M12 17v.2',close:'M6 6l12 12M6 18 18 6'
 };
 const icon=(k,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`;
 const button=(id,key=id,symbol=id,cls='',extra='')=>`<button id="${id}" class="${cls}" title="${t(key)}" aria-label="${t(key)}" ${extra}>${symbol?icon(symbol):''}${cls.includes('square')?'':`<span>${t(key)}</span>`}</button>`;
 const divider='<div class="separator"></div>';
 const entry=id=>find(m,id);
 const type=id=>list(m,id);
 const titleOf=a=>a?.name||a?.id||'—';
 const parent=()=>type(selected)==='ports'?entry(selected).node:type(selected)==='nodes'?selected:'';
 const endpoint=p=>p?.node?`${titleOf(entry(p.node))} / ${titleOf(p)} · ${p.api}`:t('missing');
 const wire=l=>`${endpoint(entry(l.from))} → ${endpoint(entry(l.to))}`;
 const warn=code=>`<div class="warning">${icon('warn')}<span>${t(code)}</span></div>`;
 function notice(k,error=false){
   const el=$('#notice'); clearTimeout(timer);el.hidden=false;el.dataset.key=k;
   el.className=error?'error':'';el.textContent=t(k);
   timer=setTimeout(()=>el.hidden=true,error?6000:3200);
 }
 function chrome(){
   document.documentElement.lang=lang;
   document.title='LXComponentFirth · '+t('workspace');
   for(const id of ['en','zh'])$('#'+id).setAttribute('aria-pressed',String(lang.startsWith(id)));
   $('#project').setAttribute('aria-label',t('project'));
   $('#project').placeholder=t('untitled');
   if(!$('#projectBox svg'))$('#projectBox').insertAdjacentHTML('beforeend',icon('edit',15));
   $('#help').setAttribute('aria-label',t('help'));
   $('#help').title=t('help');$('#help').innerHTML=icon('help',20);
   $('#files').innerHTML=button('new')+button('open')+button('save')+button('export','export','export','primary');
   $('#workspace').setAttribute('aria-label',t('workspace'));
   $('#view').setAttribute('aria-label',t('workspace'));
   $('#tools').setAttribute('aria-label',t('tools'));
   $('#tools').innerHTML=button('addNode','addNode','plus','accent')+button('addGroup','addGroup','group')+
     button('connect','connect','link')+divider+button('undo','undo','undo','square')+button('redo','redo','redo','square')+
     divider+button('layout')+'<div class="spacer"></div>'+button('outline')+button('sample');
   $('#key').innerHTML=`<span>${icon('give',23)}${t('give')}</span><span>${icon('need',23)}${t('need')}</span>`;
   $('#zoom').innerHTML=button('zoomOut','zoomOut','minus','square')+'<output id="percent"></output>'+button('zoomIn','zoomIn','plus','square')+divider+button('fit','fit','fit','square');
   $('#offline').innerHTML=icon('offline',14)+t('offline')+' · v0.1.0';
   $('#guide').innerHTML=`<div class="line"><h2 id="helpTitle">${t('helpTitle')}</h2>${button('close','close','close','square')}</div>`+
     ['h1','h2','h3','h4','h5'].map(k=>`<p>${t(k)}</p>`).join('');
   if(!$('#notice').hidden)$('#notice').textContent=t($('#notice').dataset.key);
 }
 function scaleSheet(){
   const view=$('#view'),svg=$('#sheet > svg'); if(!svg)return;
   const {width,height}=svg.viewBox.baseVal;
   if(auto)scale=Math.max(.15,Math.min(1.25,(view.clientWidth-10)/width,(view.clientHeight-10)/height));
   svg.style.width=width*scale+'px';svg.style.height=height*scale+'px';
   $('#percent').textContent=Math.round(scale*100)+'%';
 }
 function savedState(){
   $('#reminder').textContent=JSON.stringify(m)===saved?'':t('reminder');
 }
 function renderCanvas(){
   savedState();$('#export').disabled=!m.nodes.length&&!m.groups.length;
   issues=Graph.check(m);
   $('#undo').disabled=!history.canUndo();$('#redo').disabled=!history.canRedo();
   $('#connect').setAttribute('aria-pressed',String(connecting));
   $('#state').innerHTML=icon(issues.length?'warn':'check',17)+(issues.length?t('issues')+' · '+issues.length:m.nodes.length?t('clean'):t('noCheck'));
   $('#state').classList.toggle('bad',!!issues.length);
   $('#counts').innerHTML=['nodes','ports','links'].map((k,i)=>`<span>${icon(['box','port','link'][i],16)}${m[k].length} ${t(k)}</span>`).join('');
   $('#tabs').innerHTML=button('properties','properties','properties','',`aria-pressed="${tab==='properties'}"`)+
     `<button id="checks" aria-pressed="${tab==='checks'}">${icon('checks')}${t('checks')}<b class="${issues.length?'red':''}">${issues.length}</b></button>`;
   $('#sheet').innerHTML=m.nodes.length||m.groups.length?Graph.svg(m,{editor:true,selected,start,noPorts:t('noPorts')}):
     `<div class="empty">${icon('box',50)}<h2>${t('empty')}</h2>${button('first','addNode','plus','primary')}</div>`;
   scaleSheet();
 }
 function pick(id,content,cls='row'){
   return `<button class="${cls}" data-pick="${id}">${content}${icon('next',16)}</button>`;
 }
 const field=(key,value,label=key)=>`<label>${t(label)}<input id="${key}" data-field="${key}" maxlength="80" value="${esc(value)}" autocomplete="off"></label>`;
 const options=(key,value,values,label=key)=>`<label>${t(label)}<select id="${key}" data-field="${key}">${values.map(([id,s])=>`<option value="${id}" ${id===value?'selected':''}>${esc(s)}</option>`).join('')}</select></label>`;
 const names=items=>items.map(a=>[a.id,titleOf(a)]);
 const part=(title,html,action='')=>`<section class="part"><div class="line"><h3>${t(title)}</h3>${action}</div>${html}</section>`;
 const row=(a,k)=>pick(a.id,icon(a.icon||k)+`<span>${esc(titleOf(a))}</span>`);
 const portRow=p=>pick(p.id,icon(p.role,21)+`<span><strong>${esc(p.api||'—')}</strong><small>${esc(p.name||'—')}</small></span><em>${t(p.role)}</em>`,'row portRow');
 const linkRow=l=>pick(l.id,icon('link')+`<span>${esc(titleOf(l))}<small>${esc(wire(l))}</small></span>`);
 const peers=(a,k)=>m[k].filter(b=>k==='ports'?a.node===b.node:k==='nodes'?a.group===b.group:true);
 function endpoints(l){
   const values=role=>m.ports.filter(p=>p.role===role).map(p=>[p.id,endpoint(p)]);
   return ['from','to'].map((key,i)=>{
     const opts=values(i?'give':'need'),current=l?.[key]||'';
     if(current&&!opts.some(([id])=>id===current))opts.unshift([current,entry(current)?endpoint(entry(current)):t('missing')+' · '+current]);
     return options(key,current,opts);
   }).join('');
 }
 function details(){
   const a=entry(selected),k=type(selected);
   if(connecting){
     const ready=m.ports.some(p=>p.role==='need')&&m.ports.some(p=>p.role==='give');
     const p=entry(start);
     return `<h2>${t('addWire')}</h2><p>${t(ready?start?'pickSecond':'connectHint':'needPorts')}</p>`+
       (ready?endpoints(p?{[p.role==='need'?'from':'to']:p.id}:null)+button('addWire','addWire','plus','accent'):'')+button('cancel','cancel',null);
   }
   if(tab==='checks'){
     return issues.length?`<h2>${t('issues')} · ${issues.length}</h2><p>${t('issueHint')}</p>`+issues.map(issue=>{
       const obj=entry(issue.id),caption=type(issue.id)==='links'?wire(obj):obj.node?endpoint(obj):titleOf(obj);
       return `<button data-issue="${issue.id}" class="row issue">${icon('warn')}<span><strong>${t(issue.code)}</strong><small>${esc(caption)}</small></span>${icon('next')}</button>`;
     }).join(''):`<h2>${icon('check')}${t('clean')}</h2><p>${t(m.nodes.length?'clearText':'noCheck')}</p>`;
   }
   if(tab==='outline'||!a){
     return `<h2>${t('outline')}</h2><p>${t('idle')}</p>`+Graph.types.map((key,i)=>m[key].length?
       part(key,m[key].map(b=>key==='links'?linkRow(b):key==='ports'?portRow(b):row(b,['group','box'][i])).join('')):'').join('');
   }
   const sym={nodes:'box',ports:'port',groups:'group',links:'link'}[k];
   const siblings=peers(a,k),idx=siblings.indexOf(a);
   let html=`<div class="line"><h2>${icon(a.icon||sym,21)}${t(k.slice(0,-1))}</h2><div class="actions">`+
     (k==='links'?'':button('earlier','earlier','earlier','square',idx===0?'disabled':'')+button('later','later','later','square',idx===siblings.length-1?'disabled':''))+
     button('remove','remove','remove','square danger')+'</div></div><div id="advice"></div>';
   if(k==='ports')html+=pick(a.node,icon('box')+'<span>'+esc(titleOf(entry(a.node)))+'</span>');
   html+=field('name',a.name,k==='links'?'label':'name');
   if(k==='nodes')html+=options('group',a.group,[['',t('noGroup')],...names(m.groups)])+
     `<fieldset><legend>${t('icon')}</legend><div id="symbols">${Graph.icons.map(s=>`<button title="${t(s)}" aria-label="${t(s)}" data-symbol="${s}" aria-pressed="${a.icon===s}">${icon(s,19)}</button>`).join('')}</div></fieldset>`;
   if(k==='ports')html+=options('role',a.role,['give','need'].map(s=>[s,t(s)]))+field('api',a.api);
   if(k==='links')html+=endpoints(a)+['from','to'].map(key=>entry(a[key])?.node?portRow(entry(a[key])):'').join('');
   html+=`<label>${t('note')}<textarea id="note" data-field="note" maxlength="500" rows="2">${esc(a.note)}</textarea></label>`;
   if(k==='nodes')html+=part('ports',own(m,a.id).map(portRow).join('')+`<p>${t('editHint')}</p>`,button('addPort','addPort','plus','small'));
   if(k==='groups')html+=part('nodes',m.nodes.filter(n=>n.group===a.id).map(n=>row(n,'box')).join(''),button('inGroup','addNode','plus','small'));
   if(k==='ports')html+=part('links',m.links.filter(l=>l.from===a.id||l.to===a.id).map(linkRow).join(''),button('portConnect','connect','link','small'));
   return html;
 }
 function advice(){
   if($('#advice'))$('#advice').innerHTML=issues.filter(i=>i.id===selected||type(selected)==='ports'&&[entry(i.id)?.from,entry(i.id)?.to].includes(selected)).map(i=>warn(i.code)).join('');
 }
 function draw(keep=false){
   const panel=$('#panel'),top=panel.scrollTop;
   $('#project').value=m.title;
   renderCanvas();panel.innerHTML=details();advice();panel.scrollTop=keep?top:0;
 }
 function reveal(){
   const item=$('#sheet [data-node="'+selected+'"],#sheet [data-port="'+selected+'"],#sheet [data-group="'+selected+'"],#sheet [data-link="'+selected+'"]');
   if(item)item.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function select(id,focus=false){
   selected=id;tab='properties';connecting=false;start='';history.end();draw();reveal();
   if(focus&&$('#name')){$('#name').focus();$('#name').select()}
 }
 function commit(id=selected,focus=false){
   history.push(m);select(id,focus);
 }
 function add(k,data){
   if(m[k].length>=Graph.limits[k])return notice('limit',true);
   let i=1;while(entry(k+i)||m.links.some(l=>[l.from,l.to].includes(k+i)))i++;
   const id=k+i;
   m[k].push({id,name:t(k.slice(0,-1))+' '+i,note:'',...data});
   commit(id,true);
 }
 function connect(id){
   const a=entry(id);
   if(!start){start=id;draw();return}
   const b=entry(start);
   if(b.role===a.role){start=id;draw();notice('direction',true);return}
   const [from,to]=a.role==='give'?[b.id,a.id]:[a.id,b.id];
   add('links',{from,to,name:''});if(!connecting)notice('linked');
 }
 function move(delta){
   const k=type(selected),a=entry(selected),arr=peers(a,k),other=arr[arr.indexOf(a)+delta];
   if(!other)return;
   const i=m[k].indexOf(a),j=m[k].indexOf(other);
   [m[k][i],m[k][j]]=[other,a];commit();
 }
 function download(svg){
   const data=svg?Graph.svg(m):JSON.stringify(m,null,2);
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([data],{type:svg?'image/svg+xml':'application/json'}));
   a.download='LXComponentFirth.'+(svg?'svg':'json');a.click();
   if(!svg){saved=JSON.stringify(m);savedState()}
   setTimeout(()=>URL.revokeObjectURL(a.href),30000);notice(svg?'exported':'saved');
 }
 function replace(model,message){
   auto=true;m=model;if(message==='opened')saved=JSON.stringify(m);commit(m.nodes[0]?.id||m.groups[0]?.id||'');notice(message);
 }
 function undo(redo=false){
   m=redo?history.redo():history.undo();$('#notice').hidden=true;
   select(entry(selected)?selected:m.nodes[0]?.id||'');
 }
 function activate(id){
   if(id==='en'||id==='zh'){
     lang=id==='zh'?'zh-CN':'en';
     try{localStorage.setItem(langKey,lang)}catch{notice('storage')}
     const pending=connecting?[$('#from')?.value,$('#to')?.value]:[];
     chrome();draw(true);
     if(pending[0]){$('#from').value=pending[0];$('#to').value=pending[1]}
   }else if(id==='new')replace(Graph.blank(t('untitled')),'restorable');
   else if(id==='sample')replace(Graph.sample(),'restorable');
   else if(id==='save'||id==='export')download(id==='export');
   else if(id==='open')$('#file').click();
   else if(id==='help')$('#guide').showModal();
   else if(id==='close')$('#guide').close();
   else if(id==='undo'||id==='redo')undo(id==='redo');
   else if(['outline','checks','properties','cancel'].includes(id)){
     tab=id==='cancel'?'properties':id;connecting=false;start='';draw();$('#'+tab)?.focus();
   }else if(id==='addNode'||id==='first'||id==='inGroup'){
     add('nodes',{group:type(selected)==='groups'?selected:entry(parent())?.group||'',icon:'box'});
   }else if(id==='addGroup')add('groups',{});
   else if(id==='addPort')add('ports',{node:selected,role:'need',api:'IService'});
   else if(id==='connect'||id==='portConnect'){
     if(connecting)return select(selected);
     start=type(selected)==='ports'?selected:'';connecting=true;tab='properties';draw();
   }else if(id==='addWire'){
     add('links',{from:$('#from').value,to:$('#to').value,name:''});if(!connecting)notice('linked');
   }else if(id==='earlier'||id==='later')move(id==='earlier'?-1:1);
   else if(id==='remove'){
     const next=entry(selected).node||entry(selected).group||'';
     Graph.remove(m,selected);commit(next);notice('removed');
   }else if(id==='layout'){
     Graph.organize(m);auto=true;commit();notice('arranged');
   }else if(['fit','zoomIn','zoomOut'].includes(id)){
     auto=id==='fit';if(!auto)scale=Math.max(.15,Math.min(2.5,scale*(id==='zoomIn'?1.2:1/1.2)));
     scaleSheet();reveal();
   }
 }
 const objects='[data-node],[data-port],[data-link],[data-group]';
 function hit(item,focus){
   const d=item.dataset,id=d.node||d.group||d.port||d.link;
   if(connecting){
     if(d.port)connect(id);else notice('connectHint');
   }else select(id,focus);
 }
 document.addEventListener('click',e=>{
   if(reading)return;
   const item=e.target.closest(objects);
   if(item)return hit(item,false);
   const b=e.target.closest('button');if(!b)return;
   const {pick,issue,symbol}=b.dataset;
   if(pick||issue)select(pick||issue,!!issue);
   else if(symbol){entry(selected).icon=symbol;commit();$('[data-symbol="'+symbol+'"]').focus()}
   else activate(b.id);
 });
 document.addEventListener('input',e=>{
   const el=e.target;
   if(reading||connecting&&el.id!=='project')return;
   const key=el.dataset.field,project=el.id==='project';
   if(!key&&!project)return;
   const a=project?m:entry(selected);
   const field=project?'title':key;
   a[field]=el.value.replace(/[\u0000-\u0008\u000B-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu,'�');
   history.push(m,(project?'':selected)+'.'+field);
   if(el.tagName==='SELECT'){draw(true);$('#'+key)?.focus();reveal()}
   else {renderCanvas();advice()}
 });
 document.addEventListener('focusout',()=>history.end());
 $('#file').onchange=async e=>{
   const file=e.target.files[0];if(!file||reading)return;
   e.target.value='';reading=true;notice('busy');
   document.body.setAttribute('aria-busy','true');
   try{
     if(file.size>2000000)throw Error();
     const bytes=await file.arrayBuffer();
     replace(Graph.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),'opened');
   }catch{notice('invalid',true)}
   finally{reading=false;document.body.removeAttribute('aria-busy')}
 };
 document.addEventListener('keydown',e=>{
   if($('#guide').open||reading||e.isComposing)return;
   const input=e.target.matches('input,textarea,select'),key=e.key.toLowerCase();
   if(key==='escape'&&connecting){select(selected);return}
   if((e.ctrlKey||e.metaKey)&&key==='s'){e.preventDefault();download(false);return}
   if(input)return;
   if((e.ctrlKey||e.metaKey)&&(key==='z'||key==='y')){e.preventDefault();undo(e.shiftKey||key==='y');return}
   const item=e.target.closest(objects);
   if(item&&(key==='enter'||key===' ')){e.preventDefault();hit(item,true);return}
   if((item||e.target.id==='view')&&key.startsWith('arrow')){
     e.preventDefault();const items=Array.from(document.querySelectorAll(objects));if(!items.length)return;
     const n=items.indexOf(item),step=['arrowup','arrowleft'].includes(key)?-1:1;
     items[n===-1?0:(n+step+items.length)%items.length].focus();
   }
 });
 new ResizeObserver(scaleSheet).observe($('#view'));
 chrome();draw();
})();
