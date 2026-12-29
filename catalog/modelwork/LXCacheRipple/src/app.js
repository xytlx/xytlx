(()=>{
 const $=id=>document.getElementById(id);
 const icons={
  lock:'M6 10V7a6 6 0 0 1 12 0v3 M4 10h16v11H4z M12 14v3',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .4-1 2 M12 17h.01',
  save:'M12 3v12m-5-5 5 5 5-5 M4 15v5h16v-5',
  open:'M12 16V3m-5 5 5-5 5 5 M3 15v5h18v-5',
  data:'M5 3h10l4 4v14H5z M14 3v6h5 M8 13h8m-8 4h6',
  swap:'M3 8h17l-4-4m5 12H4l4 4',
  reset:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
  edit:'m4 16 13-13 4 4-13 13-5 1z M14 6l4 4',
  code:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  scan:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M3 12h18',
  read:'M5 5h14v14H5V5 M12 8v8m-3-3 3 3 3-3',
  write:'M5 5h14v14H5V5 M12 16V8m-3 3 3-3 3 3',
  close:'m6 6 12 12M6 18 18 6',
  system:'M12 2 3 6v6q0 6 9 10 9-4 9-10V6z M9 12l2 2 4-5',
  tools:'m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5m-9 5v10',
  messages:'M3 4h18v13H9l-6 4z M8 9h8m-8 4h5',
  same:'m5 12 4 4L19 6',changed:'M12 3 3 20h18zM12 10v4m0 3h.1',
  next:'M6 12h12m-5-5 5 5-5 5',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2'
 };
 const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
 document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon));
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const pad=n=>String(n).padStart(2,'0');
 const fmt=n=>n===null?t('unknown'):n.toLocaleString(lang);
 const key='LXCacheRipple.language';
 let lang='en',noticeTimer;
 try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
 const t=k=>messages[lang][k];
 function notify(s){
   $('notice').textContent=s;clearTimeout(noticeTimer);
   noticeTimer=setTimeout(()=>$('notice').textContent='',3200);
 }
 function synthetic(){
   const system=[{type:'text',text:'You are a coastal survey assistant. Compare sensor readings across tidal stations.'},
     {type:'text',text:'Report UTC times, metric units and uncertainty. Flag gaps in the record.'}];
   const firstTool={name:'station_lookup',description:'Find a station by its code.',input_schema:{type:'object',properties:{code:{type:'string'}}}};
   const secondTool={name:'tide_history',description:'Read a day of water levels.',input_schema:{type:'object',properties:{date:{type:'string'}}}};
   const readings=[[0,1920],[1920,512],[1664,768],[640,1856],[0,2688],[]];
   return JSON.stringify(readings.map(([read,write],i)=>{
     const c=i<2?'K-17':'K-42';
     const m=[{role:'user',content:'Check station '+c+' for the morning survey.'},
       {role:'assistant',content:'The gauge reports a 0.42 m rise since dawn.'},
       {role:'user',content:'Compare the last three tides. Include the nearest upstream gauge.'},
       {role:'assistant',content:'The reference station peaks twelve minutes later.'},
       {role:'user',content:i<2?'Prepare a concise summary.':i===5?'补充潮位记录。':'Show the readings in a table.'}];
     const tool=i<3?firstTool:{name:firstTool.name,input_schema:firstTool.input_schema,description:firstTool.description};
     return {timestamp:'2026-04-18T'+['09:12:04','09:13:22','09:16:08','09:23:56','09:32:43','09:30:12'][i]+'Z',
       request:{system,tools:[tool,secondTool],messages:i===0?m.slice(0,3):i===4?m.concat({role:'assistant',content:'Table ready.'}):m},
       usage:{cache_read_input_tokens:read,cache_creation_input_tokens:write}};
   }),null,2);
 }
 const sample=synthetic();
 let raw=sample,logs=Ripple.parse(raw),source='demo',fileName='',a=1,b=2,edited=null,diff,selected=-1;
 let mode='',error=null,loading=false,draftFile='',ticket=0;
 const label=i=>t('request')+' '+pad(i+1);
 const current=()=>edited||logs[b];
 function localize(next){
   if(next){
     lang=next;
     try{localStorage.setItem(key,lang)}catch{notify(t('temporary'))}
   }
   document.documentElement.lang=lang;
   document.title='LXCacheRipple · '+t('caption');
   document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
   document.querySelectorAll('[data-label]').forEach(n=>{
     n.setAttribute('aria-label',t(n.dataset.label));n.title=t(n.dataset.label);
   });
   for(const id of ['en','zh','dialogEn','dialogZh']){
     $(id).setAttribute('aria-pressed',String(id.toLowerCase().endsWith('en')===(lang==='en')));
   }
   for(const opt of $('ttl').options)opt.textContent=opt.value/60+' '+t('minute');
   if($('dialog').open)dialogText();
   render(false);
 }
 function duration(seconds){
   if(seconds===null)return t('unknown');
   const s=Math.abs(seconds),min=Math.floor(s/60),sec=+(s-min*60).toFixed(3);
   return (seconds<0?'−':'')+(min?fmt(min)+(lang==='en'?'m ':' 分 '):'')+fmt(sec)+(lang==='en'?'s':' 秒');
 }
 function clock(row){
   return row.stamp===null?t('unknown'):new Date(row.stamp).toISOString().split('T')[1].slice(0,8);
 }
 function renderList(){
   const top=$('list').scrollTop;
   $('total').textContent=logs.length;
   $('source').textContent=source==='file'?fileName:t(source);
   $('source').title=$('source').textContent;
   $('list').innerHTML=logs.map((r,i)=>{
     const active=i===a?'A':i===b?'B':'';
     return '<button class="entry '+active+'" data-index="'+i+'" aria-pressed="'+!!active+'"><span class="serial">'+pad(i+1)+'</span><span class="rowtext"><strong>'+label(i)+'</strong><small>'+clock(r)+(r.stamp===null?'':' UTC')+'</small></span>'+(active?'<b class="letter '+active.toLowerCase()+'">'+active+'</b>':'')+'</button>';
   }).join('');
   $('list').scrollTop=top;
   for(const [id,index] of [['left',a],['right',b]]){
     $(id).innerHTML=logs.map((_,i)=>'<option value="'+i+'">'+label(i)+'</option>').join('');
     $(id).value=index;
   }
 }
 function plot(x,y){
   const width=600,span=540,origin=38,scale=Math.max(x.bytes.length,y.bytes.length);
   const point=v=>origin+v/scale*span;
   let svg='<svg viewBox="0 0 600 184" preserveAspectRatio="none" aria-hidden="true">';
   for(let i=0;i<=24;i++){
     const u=origin+span*i/24;
     svg+='<path d="M'+u+' 9V157" class="grid '+(i%6?'':'major')+'"/>';
     if(i%6===0)svg+='<text x="'+u+'" y="177" text-anchor="middle">'+Math.round(scale*i/24)+'</text>';
   }
   for(const y0 of [51,120]){
     svg+='<path d="M38 '+y0+'H578" class="grid major"/>';
   }
   const stop=point(diff.prefix);
   svg+='<rect x="38" y="11" width="'+(stop-origin)+'" height="145" fill="#36ddd1" opacity=".04"/>';
   for(const [j,z] of [x,y].entries()){
     const cy=51+j*69, length=z.bytes.length;
     svg+='<text x="3" y="'+(cy+5)+'" class="track">'+(j?'B':'A')+'</text>';
     // Bins never straddle the first differing byte.
     for(const [start,end,color] of [[0,diff.prefix,'#49ded4'],[diff.prefix,length,'#93b4f5']]){
       const bins=Math.min(end-start,Math.max(1,Math.round((point(end)-point(start))/2.5)));
       let bars='';
       for(let i=0;i<bins;i++){
         const from=start+Math.floor((end-start)*i/bins),to=start+Math.floor((end-start)*(i+1)/bins);
         let sum=0;
         for(let k=from;k<to;k++)sum+=Math.abs(z.bytes[k]-(z.bytes[k-1]??z.bytes[k]));
         const h=2+Math.min(27,sum/(to-from)*.54);
         bars+='M'+((point(from)+point(to))/2).toFixed(2)+' '+(cy-h).toFixed(1)+'v'+(2*h).toFixed(1);
       }
       if(bars)svg+='<path d="'+bars+'" stroke="'+color+'" stroke-width="1.65"/>';
     }
   }
   if(diff.kind!=='equal'){
     svg+='<path d="M'+stop+' 9v149" stroke="#a4c0f7" stroke-width="1.35" stroke-dasharray="4 3"/><path d="M'+(stop-5)+' 3h10l-5 8z" fill="#a4c0f7"/>';
   }
   $('plot').innerHTML=svg+'</svg>';
   $('prefix').textContent=fmt(diff.prefix);
   $('ratio').textContent=(diff.kind==='equal'?100:Math.min(99.9,diff.prefix/scale*100)).toFixed(1)+'%';
   $('ratio').title=fmt(diff.prefix)+' / '+fmt(scale)+' B';
   $('axis').textContent=t('axis')+' · A '+fmt(x.bytes.length)+' B  /  B '+fmt(y.bytes.length)+' B';
   $('delta').textContent=diff.kind==='equal'?t('equal'):t('split')+' '+fmt(diff.prefix);
 }
 function short(block){
   const obj=block.node;
   const scalar=obj.value??obj.pairs?.find(p=>['text','name','content'].includes(p.key)&&p.node.type==='string')?.node.value;
   return typeof scalar==='string'?scalar:obj.raw;
 }
 function rows(){
   const top=$('rows').scrollTop;
   $('nblocks').textContent=diff.rows.length;
   $('rows').innerHTML=diff.rows.map((row,i)=>{
     if($('changes').checked&&row.same)return '';
     const block=row.b||row.a;
     const state=row.same?'same':!row.a?'added':!row.b?'removed':'changed';
     const size=v=>v?new TextEncoder().encode(v.node.raw).length:'–';
     const summary=short(block).slice(0,150);
     return '<button class="block cols '+(i===selected?'selected ':'')+state+'" aria-pressed="'+(i===selected)+'" data-block="'+i+'"><span class="num">'+pad(i+1)+'</span><span class="type '+block.field+'">'+icon(block.field)+t(block.field)+'</span><span class="excerpt" dir="auto">'+esc(summary)+'</span><span class="sizes">'+size(row.a)+' / '+size(row.b)+'</span><span class="state">'+icon(row.same?'same':'changed')+t(state)+'</span></button>';
   }).join('')||'<p class="empty">'+t('none')+'</p>';
   $('rows').scrollTop=top;
 }
 function highlight(one,two){
   if(one===undefined)return '<em>'+t('absent')+'</em>';
   let s=0,e=0;
   const other=two??'';
   while(s<one.length&&one[s]===other[s])s++;
   if(s===one.length&&one===other)return esc(one.slice(0,84))+(one.length>84?'…':'');
   while(e<Math.min(one.length,other.length)-s&&one.at(-e-1)===other.at(-e-1))e++;
   if(/[\udc00-\udfff]/.test(one[s]))s--;
   if(e&&/[\udc00-\udfff]/.test(one[one.length-e]))e--;
   const end=one.length-e;
   return (s>24?'…':'')+esc(one.slice(Math.max(0,s-24),s))+'<mark>'+esc(one.slice(s,Math.min(end,s+44))||'∅')+(end>s+44?'…':'')+'</mark>'+esc(one.slice(end,end+32))+(e>32?'…':'');
 }
 function detail(){
   const row=diff.rows[selected]||diff.rows[0];
   const first=selected===diff.first&&diff.first>=0;
   const kind=first?diff.kind:diff.kind==='equal'?'equal':row.same?'same':!row.a?'added':!row.b?'removed':'changed';
   $('jump').textContent=diff.first<0?'#'+pad(selected+1):t('first')+' · '+pad(diff.first+1);
   $('jump').disabled=diff.first<0;
   const path=first?diff.path:row.path;
   let html='<div class="verdict '+(row.same?'match':'')+'" id="kind">'+icon(row.same?'same':'changed')+t(kind)+'</div><div id="path" tabindex="0" dir="auto">'+esc(path)+'</div>';
   const [av,bv]=first&&diff.values?diff.values:[row.a?.node.raw,row.b?.node.raw];
   html+='<div class="snippet"><b>A</b><code>'+highlight(av,bv)+'</code><b>B</b><code>'+highlight(bv,av)+'</code></div>';
   const orders=first?diff.orders:[row.a,row.b].map(v=>v?.node.pairs?.map(p=>p.key)||[]);
   const order=k=>k.map(x=>esc(x)).join(' → ')||'—';
   const same=JSON.stringify(orders[0])===JSON.stringify(orders[1]);
   html+='<div class="line keyHead"><span>'+t('orderTitle')+'</span><button class="quiet" id="full">'+t('full')+icon('next')+'</button></div>';
   html+='<div class="keys" tabindex="0">'+(same?order(orders[0]):'A · '+order(orders[0])+'<br>B · '+order(orders[1]))+'</div>';
   $('details').innerHTML=html;
   $('full').onclick=()=>open('diff');
 }
 function timing(){
   const info=Ripple.time(logs[a],logs[b],Number($('ttl').value));
   $('gap').textContent=duration(info.gap);
   $('window').className=info.state;
   $('window').innerHTML=icon('clock')+t(info.state);
 }
 function render(fresh=true){
   const x=logs[a],y=current();
   diff=Ripple.compare(x,y);
   if(fresh||selected<0)selected=Math.max(0,diff.first);
   renderList();plot(x,y);rows();detail();timing();
   $('trialInfo').hidden=$('reset').hidden=!edited;
   $('model').hidden=x.model===y.model;
   $('origin').textContent=edited?t('original'):t('recorded');
   if(edited){
     const prev=Ripple.compare(x,logs[b]).prefix;
     $('trialInfo').textContent=t('trial')+'  ·  '+t('previous')+' '+fmt(prev)+' B   →   '+t('now')+' '+fmt(diff.prefix)+' B   ('+(prev<=diff.prefix?'+':'')+fmt(diff.prefix-prev)+' B)';
   }
   for(const [suffix,r] of [['A',x],['B',logs[b]]]){
     for(const k of ['read','write'])$(k+suffix).textContent=fmt(r[k]);
   }
   $('announce').textContent=t('done')+' · '+fmt(diff.prefix)+' '+t('common')+' · '+t(diff.kind);
   if(fresh){
     const node=$('rows').querySelector('.selected');
     $('rows').scrollTop=node?node.offsetTop-96:0;
   }
 }
function choose(i,j){
   if(i===j)[i,j]=[b,a];
   if(j!==b)edited=null;
   a=i;b=j;render();
 }
 $('left').onchange=e=>choose(+e.target.value,b);
 $('right').onchange=e=>choose(a,+e.target.value);
 $('swap').onclick=()=>choose(b,a);
 $('list').onclick=e=>{
   const node=e.target.closest('[data-index]');
   if(node){
     const i=+node.dataset.index;
     choose(i===0?0:i-1,i===0?1:i);
     $('list').children[i].focus({preventScroll:true});
   }
 };
 $('rows').onclick=e=>{
   const node=e.target.closest('[data-block]');
   if(node){
     selected=+node.dataset.block;rows();detail();
     $('rows').querySelector('.selected').focus({preventScroll:true});
     $('announce').textContent=$('kind').textContent+' · '+$('path').textContent;
   }
 };
 $('changes').onchange=()=>{
   if($('changes').checked&&diff.first>=0&&diff.rows[selected].same)selected=diff.first;
   rows();detail();
 };
 $('jump').onclick=()=>{
   selected=diff.first;rows();detail();
   $('rows').querySelector('.selected')?.scrollIntoView({block:'nearest'});
 };
 $('reset').onclick=()=>{edited=null;render();$('edit').focus()};
 $('ttl').onchange=timing;
 function dialogText(){
   $('dialogTitle').textContent=t(mode);
   $('guide').hidden=!['help','diff'].includes(mode);
   $('editor').hidden=!$('guide').hidden;
   if(mode==='help'){
     $('guide').innerHTML=[1,2,3,4].map(n=>'<h3>'+t('guide'+n)+'</h3><p>'+t('guide'+n+'body')+'</p>').join('');
   }else if(mode==='diff'){
     const row=diff.rows[selected];
     $('guide').innerHTML='<div class="fullview">'+[row.a,row.b].map((block,i)=>'<section><h3>'+(i?'B':'A')+' · '+esc(block?.path||t('absent'))+'</h3><pre tabindex="0">'+esc(block?Ripple.format(block.node):'—')+'</pre></section>').join('')+'</div>';
   }else{
     $('hint').textContent=t(mode+'Hint');
     $('choose').parentElement.hidden=mode!=='import';
     $('fileName').textContent=draftFile;
     $('apply').textContent=t(loading?'busy':mode==='edit'?'apply':'load');
     $('apply').disabled=$('choose').disabled=loading;
     $('input').readOnly=loading;
     $('error').hidden=!error;
     $('error').textContent=error?(error.file?t('file')+' '+error.file+' · ':'')+(error.line?t('where')+' '+error.line+' · ':'')+t(error.code):'';
   }
 }
 function open(which){
   mode=which;error=null;loading=false;draftFile='';
   $('file').value='';
   const body=current().body;
   $('input').value=mode==='edit'?Ripple.format(body):mode==='sample'?sample:mode==='view'?raw:'';
   dialogText();$('dialog').showModal();
   if(!$('editor').hidden)$('input').focus();
 }
 for(const id of ['import','view','sample','edit','help'])$(id).onclick=()=>open(id);
 for(const id of ['en','dialogEn'])$(id).onclick=()=>localize('en');
 for(const id of ['zh','dialogZh'])$(id).onclick=()=>localize('zh-CN');
 $('close').onclick=$('cancel').onclick=()=>$('dialog').close();
 $('dialog').onclose=()=>{ticket++;$('input').value='';$('file').value='';$('guide').replaceChildren()};
 $('choose').onclick=()=>$('file').click();
 $('file').onchange=async()=>{
   const files=[...$('file').files];if(!files.length)return;
   const job=++ticket;error=null;loading=true;dialogText();
   try{
     if(files.length>500||files.reduce((n,f)=>n+f.size,0)>Ripple.limit)throw {code:'large'};
     const decoder=new TextDecoder('utf-8',{fatal:true}),texts=[];
     for(const file of files){
       texts.push(decoder.decode(await file.arrayBuffer()));
       if(job!==ticket)return;
     }
     $('input').value=texts.length===1?texts[0]:Ripple.combine(texts);
     draftFile=files.map(f=>f.name).join(' + ');
   }catch(e){if(job===ticket)error={code:e.code==='large'?'large':'fileError'}}
   finally{if(job===ticket){loading=false;$('file').value='';dialogText()}}
 };
 $('input').oninput=()=>{draftFile='';error=null;dialogText()};
 $('apply').onclick=async()=>{
   const job=++ticket;loading=true;error=null;dialogText();
   await new Promise(r=>setTimeout(r,32));
   if(job!==ticket||!$('dialog').open)return;
   try{
     const data=$('input').value;
     if(mode==='edit'){edited=Ripple.trial(data);$('changes').checked=false}
     else{
       const incoming=Ripple.parse(data);
       if(incoming.length<2)throw {code:'two'};
       logs=incoming;raw=data;fileName=draftFile;
       source=data===sample?'demo':draftFile?'file':'paste';
       a=source==='demo'?1:0;b=a+1;edited=null;
       $('changes').checked=false;
       $('list').scrollTop=0;
     }
     render();$('dialog').close();
   }catch(e){
     loading=false;
     error=e.code&&Object.hasOwn(messages.en,e.code)?e:{code:'syntax'};
     dialogText();$('input').focus();
   }
 };
 $('export').onclick=()=>{
   try{
     const json=JSON.stringify(Ripple.report(diff,a+1,b+1),null,2)+'\n';
     const link=document.createElement('a');
     link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
     link.download='LXCacheRipple-'+(a+1)+'-'+(b+1)+(edited?'-B':'')+'.json';
     link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000);notify(t('saved'));
   }catch{notify(t('saveFail'))}
 };
 localize();
})();
