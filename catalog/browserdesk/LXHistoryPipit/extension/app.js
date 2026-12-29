'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const ext=location.protocol==='chrome-extension:';
  const pref='LXHistoryPipit.lang';
  let lang='en';
  try { if(localStorage.getItem(pref)==='zh-CN') lang='zh-CN'; } catch {}
  const t=(k,...values)=>words[k][lang==='en'?0:1].replace(/\{(\d)\}/g,(_,i)=>values[i]);
  const make=(tag,cls,text)=>{
    const e=document.createElement(tag);
    if(cls) e.className=cls;
    if(text!=null) e.textContent=text;
    return e;
  };
  const paths={
    left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',plus:'M5 12h14M12 5v14',
    shield:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5z M8 12l3 3 5-6',
    filter:'M3 7h6m4 0h8M3 17h11m4 0h3M9 4v6m9 4v6',
    search:'M17 17l4 4M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3v.2',
    folder:'M3 18V5h7l2 3h8v3M3 19l3-8h16l-3 8z',
    down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    copy:'M9 8h11v13H9zM5 16H3V3h12v2',x:'M6 6l12 12M6 18 18 6'
  };
  function svgNode(tag,attrs) {
    const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
    return e;
  }
  function icon(name) {
    const s=svgNode('svg',{viewBox:'0 0 24 24',class:'ico','aria-hidden':'true'});
    s.append(svgNode('path',{d:paths[name]}));return s;
  }
  const button=(cls,label,fn)=>{
    const b=make('button',cls,label);b.onclick=fn;return b;
  };
  const label=(e,text)=>{e.title=text;e.setAttribute('aria-label',text);};
  const date=(d,opts)=>new Date(d).toLocaleDateString(lang,opts);
  const short=d=>date(d,{month:'short',day:'numeric'});
  const day=Archive.day;
  const host=v=>new URL(v.url).hostname;
  const civil=v=>Date.parse(day(v)+'T00:00:00Z')/86400000;
  const atCivil=n=>new Date(new Date(n*86400000).toISOString().slice(0,10)+'T12:00:00');
  const monthOf=time=>{const d=new Date(time);return new Date(d.getFullYear(),d.getMonth(),1);};
  const pageSize=30;
  let rows=[],visible=[],sample=true,month=monthOf(Date.now()),page=0,invalid=false,busy=false,cancelled=false;
  let message=[],failure=false,current=null,commands=[],pos=0,returnTo=null;
  const fields=['from','to','include','exclude','search'];
  const vals=()=>Object.fromEntries(fields.map(k=>[k,$(k).value]));
  const captureScope=()=>({from:$('since').value,to:$('until').value,include:$('allowSites').value,exclude:$('blockSites').value,strip:$('strip').checked});
  const show=(id,key,...values)=>{
    const e=$(id);e._msg=key?[key,...values]:null;
    e.textContent=key?t(key,...values):'';
  };
  function notice(error,key,...values) {
    message=key?[key,...values]:[];failure=error;
    displayNotice();
  }
  function displayNotice(){
    $('notice').classList.toggle('error',failure);
    $('notice').textContent=message.length?(failure?'⚠ ':'')+t(...message):'';
  }
  function sampleData(){
    const topics=[
      ['tidebook','Tide tables for the northern coast','charts/spring'],
      ['fieldnotes','Identifying shorebirds in flight','guides/shorebirds'],
      ['northline','Coastal railway timetable','routes/harbor'],
      ['estuary','Salt marsh restoration journal','research/wetlands'],
      ['skyatlas','Reading a coastal weather chart','library/weather'],
      ['wildprint','A field guide to sea grasses','plants/sea-grass'],
      ['soundings','Hydrophone recordings from the pier','audio/pier'],
      ['fieldnotes','Planning a low-tide survey','notebook/survey'],
      ['tidebook','Spring tide predictions','charts/moon'],
      ['skyatlas','Wind patterns above the bay','library/wind'],
      ['northline','Ferry links to the outer islands','routes/ferry'],
      ['wildprint','Sketching the intertidal zone','studio/drawing'],
      ['estuary','Mapping a changing shoreline','maps/coast'],
      ['soundings','Dawn chorus on the headland','audio/headland']
    ];
    const entries=[];
    [5,8,3,10,6,0,9,15,11,4,6,10,12,0,5,8,13,19,14,7,9,12,6,4].forEach((count,i)=>{
      for(let j=0;j<count;j++){
        const [site,title,slug]=topics[(i*3+j*5+1)%topics.length];
        const mins=8*60+Math.floor(720*(j+1)/(count+1))+(i*j%17);
        entries.push({title,url:'https://'+site+'.example/'+slug,at:+new Date(2026,3,i+1,0,mins)});
      }
    });
    return Archive.merge(entries);
  }

  function translate(){
    document.documentElement.lang=lang;
    document.title=t('title')+' · LXHistoryPipit';
    for(const e of document.querySelectorAll('[data-i]')) e.textContent=t(e.dataset.i);
    for(const e of document.querySelectorAll('[data-ph]')) e.placeholder=t(e.dataset.ph);
    for(const e of document.querySelectorAll('[data-label]')) label(e,t(e.dataset.label));
    for(const e of document.querySelectorAll('[data-icon]')){
      if(!e.querySelector('.ico')) e.prepend(icon(e.dataset.icon));
    }
    for(const id of ['en','zh','enIn','zhIn']) $(id).setAttribute('aria-pressed',String(id.startsWith('en')===(lang==='en')));
    for(const id of ['readError','saveError','copied','importError']){
      const msg=$(id)._msg;if(msg) show(id,...msg);
    }
    $('mode').textContent=t(ext?'local':'offline');
    $('method').textContent=t(sample?'sampleNote':'mergeNote');
    $('week').replaceChildren(...Array.from({length:7},(_,i)=>make('span','',date(new Date(2026,1,2+i),{weekday:lang==='en'?'short':'narrow'}))));
    if($('detail').open) details(current);
    if($('commands').open) listCommands();
    displayNotice();render();
  }
  function change(next){
    lang=next;try{localStorage.setItem(pref,next)}catch{}
    translate();
  }
  for(const id of ['en','enIn']) $(id).onclick=()=>change('en');
  for(const id of ['zh','zhIn']) $(id).onclick=()=>change('zh-CN');
  window.addEventListener('storage',e=>{
    if(e.key===pref || e.key===null){lang=e.newValue==='zh-CN'?'zh-CN':'en';translate();}
  });
  function calendar() {
    const y=month.getFullYear(),m=month.getMonth();
    $('month').textContent=date(month,{month:'long',year:'numeric'});
    const counts=new Map();
    for(const v of rows){
      const d=day(v.at);counts.set(d,(counts.get(d)||0)+1);
    }
    const el=$('calendar');el.replaceChildren();
    $('prev').disabled=!rows.length || month<=monthOf(rows[rows.length-1].at);
    $('next').disabled=!rows.length || month>=monthOf(rows[0].at);
    for(let b=0;b<(month.getDay()+6)%7;b++) el.append(make('span'));
    for(let j=1;j<=new Date(y,m+1,0).getDate();j++){
      const d=day(new Date(y,m,j)),count=counts.get(d)||0;
      const on=$('from').value===d && $('to').value===d;
      const within=($('from').value || $('to').value) && (!$('from').value || d>=$('from').value) && (!$('to').value || d<=$('to').value);
      const b=button(on?'active':within?'hit':'',j,()=>{
        $('from').value=$('to').value=on?'':d;
        apply();el.querySelector('[data-day="'+d+'"]')?.focus();
      });
      b.disabled=!count;b.dataset.day=d;b.setAttribute('aria-pressed',String(on));
      label(b,d+' · '+t('byDate',count));el.append(b);
    }
  }

  function totals(sites,days){
    if(lang==='zh-CN') return t('totals',sites,days);
    return sites+(sites===1?' domain':' domains')+' · '+days+(days===1?' active day':' active days');
  }
  function plot(){
    const el=$('plot');el.replaceChildren();
    const last=visible[0]?.at,first=visible.at(-1)?.at;
    $('count').textContent=visible.length;
    $('breakdown').textContent=totals(new Set(visible.map(host)).size,new Set(visible.map(v=>day(v.at))).size);
    if(!visible.length){
      $('period').textContent=t('emptyPlot');$('scale').textContent='';el.setAttribute('aria-label',t('emptyPlot'));return;
    }
    const year=date(last,{year:'numeric'});
    const end=date(last,{month:'short',day:'numeric',year:'numeric'});
    $('period').textContent=day(first)===day(last)?end:(date(first,{year:'numeric'})===year?short(first):date(first))+' – '+end;
    const a=civil(first),z=civil(last),step=Math.ceil((z-a+1)/31);
    const buckets=Array.from({length:Math.floor((z-a)/step)+1},()=>({n:0,sites:new Set()}));
    for(const v of visible){
      const b=buckets[Math.floor((civil(v.at)-a)/step)];b.n++;b.sites.add(host(v));
    }
    $('scale').textContent=step===1?t('daily'):t('span',step);
    const w=Math.max(240,el.clientWidth),left=40,width=w-left-4;
    const chart=svgNode('svg',{viewBox:'0 0 '+w+' 120','aria-hidden':'true'});
    const unit=width/buckets.length,bw=Math.min(unit*.57,36);
    const top=Math.ceil(Math.max(...buckets.map(b=>b.n))/2)*2;
    const y=n=>92-n/top*79;
    function txt(x,y,str,anchor){
      const node=svgNode('text',{x,y,'text-anchor':anchor,fill:'#c4d9f5','font-size':11});
      node.textContent=str;chart.append(node);
    }
    for(const v of [0,top/2,top]){
      chart.append(svgNode('path',{d:'M'+left+' '+y(v)+'H'+w,stroke:'#39567c','stroke-dasharray':v?'3 4':'0'}));
      txt(left-8,y(v)+4,v,'end');
    }
    const points=[],descriptions=[];
    const every=Math.max(1,Math.ceil(76/unit));
    buckets.forEach((b,i)=>{
      const x=left+unit*(i+.5);
      chart.append(svgNode('rect',{x:x-bw/2,y:y(b.n),width:bw,height:92-y(b.n),rx:2,fill:'#56b4e9'}));
      points.push([x,y(b.sites.size)]);
      const start=a+i*step,finish=Math.min(z,start+step-1);
      descriptions.push(day(atCivil(start))+(step>1?' – '+day(atCivil(finish)):'')+' · '+t('visits')+' '+b.n+' · '+t('sites')+' '+b.sites.size);
      if(i%every===0 && (i===0 || w-x>28)) txt(x,114,short(atCivil(start)),i===0 && unit<56?'start':'middle');
    });
    chart.append(svgNode('polyline',{points:points.join(' '),fill:'none',stroke:'#54e7bd','stroke-width':2,'stroke-linejoin':'round'}));
    points.forEach(([x,y],i)=>{
      chart.append(svgNode('circle',{cx:x,cy:y,r:3,fill:'#54e7bd',stroke:'#102d58'}));
      const hit=svgNode('rect',{x:x-unit/2,y:0,width:unit,height:95,fill:'transparent'});
      const title=svgNode('title',{});title.textContent=descriptions[i];hit.append(title);chart.append(hit);
    });
    el.setAttribute('aria-label',descriptions.join(' / '));el.append(chart);
  }

  function details(v) {
    current=v;$('fullTitle').textContent=v.title || t('untitled');
    $('stamp').textContent=new Date(v.at).toLocaleString(lang,{dateStyle:'long',timeStyle:'long'})+' · '+String(v.at%1000).padStart(3,'0')+' ms';
    $('fullUrl').value=v.url;
    if(!$('detail').open){show('copied');$('detail').showModal();}
  }
  function list(){
    const el=$('rows');el.replaceChildren();
    const start=page*pageSize,end=Math.min(start+pageSize,visible.length);
    const ordered=$('sort').value==='new'?visible:visible.slice().reverse();
    const sizes=new Map();
    for(const v of ordered){
      const d=day(v.at); sizes.set(d,(sizes.get(d)||0)+1);
    }
    let last='';
    for(const v of ordered.slice(start,end)){
      const d=day(v.at);
      if(d!==last){
        const head=make('div','group',date(v.at,{weekday:'long',month:'long',day:'numeric',year:'numeric'}));
        head.append(make('span','',t('byDate',sizes.get(d))));el.append(head);last=d;
      }
      const site=host(v).replace(/^www\./,'');
      const b=button('entry','',()=>details(v));
      const info=make('span','record');
      const name=make('b','',v.title||t('untitled'));name.dir='auto';
      info.append(name,make('span','',v.url.replace(/^https?:\/\//,'')));
      b.append(make('time','',new Date(v.at).toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})),make('span','node'),
        make('span','tile t'+(site.charCodeAt(0)%3),site.charAt(0).toUpperCase()),info,icon('right'));
      el.append(b);
    }
    if(!visible.length) el.append(make('div','empty',t(rows.length?'noMatches':'noData')));
    $('page').textContent=t('pagination',visible.length?start+1:0,end,visible.length);
    $('back').disabled=!page;$('more').disabled=end>=visible.length;
  }
  function render(){
    $('source').textContent=t(sample?'example':rows.length?'personal':'empty');
    $('source').classList.toggle('personal',!sample);
    $('sample').hidden=rows.length>0;$('sample').disabled=rows.length>0;$('clear').disabled=!rows.length;
    $('export').disabled=!visible.length || invalid;
    $('method').textContent=t(sample||!rows.length?'sampleNote':'mergeNote');
    $('exportInfo').textContent=(sample?t('sampleOut')+' ':'')+t('saving',visible.length);
    calendar();plot();list();
  }
  function apply(keep=false){
    page=0;invalid=false;
    if(!keep) notice(false);
    try{
      const f=vals();
      if($('from').validity.badInput || $('to').validity.badInput) throw Error('dates');
      visible=Archive.filter(rows,{...f,keyword:f.search});
    }catch(err){invalid=true;visible=[];notice(true,err.message==='dates'?'dates':'domain');}
    render();
  }
  function reset(){
    for(const k of fields) $(k).value='';
    $('sort').value='new';month=monthOf(rows[0]?.at??Date.now());apply();
  }
  for(const id of fields) $(id).oninput=()=>apply();
  $('sort').onchange=()=>{page=0;list();};
  $('reset').onclick=reset;
  for(const id of ['prev','next']) $(id).onclick=()=>{
    month.setMonth(month.getMonth()+(id==='prev'?-1:1));calendar();
  };
  for(const id of ['back','more']) $(id).onclick=()=>{
    page+=id==='back'?-1:1;list();$('rows').querySelector('button')?.focus();$('rows').scrollIntoView();
  };
  $('clear').onclick=()=>$('clearDialog').showModal();
  $('confirmClear').onclick=()=>{rows=[];sample=false;current=null;$('clearDialog').close();reset();};
  $('sample').onclick=()=>{sample=true;rows=sampleData();reset();};
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(current.url);show('copied','copied');}
    catch{$('fullUrl').select();show('copied','manual');}
  };
  $('detail').onclose=()=>{current=null;$('fullUrl').value='';$('fullTitle').textContent='';$('stamp').textContent='';};
  window.addEventListener('resize',plot);
  function closeDialog(dialog){
    if(busy){
      if(dialog.id==='captureDialog') cancelled=true;
      return;
    }
    dialog.close();
  }
  for(const dialog of document.querySelectorAll('dialog')){
    const x=button('square x','',()=>closeDialog(dialog));x.dataset.label='close';x.append(icon('x'));dialog.append(x);
    const title=dialog.querySelector('h2');title.id=dialog.id+'Title';dialog.setAttribute('aria-labelledby',title.id);
    dialog.oncancel=e=>{e.preventDefault();closeDialog(dialog);};
  }
  $('help').onclick=()=>$('helpDialog').showModal();
  $('instructions').onclick=()=>$('helpDialog').showModal();
  $('open').onclick=()=>{show('importError');$('importDialog').showModal();};

  function add(incoming,isSample=false){
    const before=sample?[]:rows;
    const all=Archive.merge(before,incoming);
    Archive.encode(all,isSample);
    const added=all.length-before.length;
    rows=all;sample=isSample;reset();
    return added;
  }
  async function readFiles(files) {
    if(!files.length || busy) return;
    busy=true;$('files').disabled=true;$('instructions').disabled=true;
    show('importError','busy');
    try{
      if(files.length>100 || files.reduce((n,f)=>n+f.size,0)>Archive.maxBytes) throw Error('limit');
      const next=[];let isSample;
      for(const file of files){
        const {sample:demo,visits:batch}=Archive.unpack(await file.text());
        if((isSample!==undefined && demo!==isSample) || (demo && !sample && rows.length)) throw Error('mixed');
        isSample=demo;
        for(const visit of batch) next.push(visit);
        if(next.length>100000) throw Error('limit');
      }
      if(!next.length) throw Error('bad');
      const added=add(next,isSample);
      $('importDialog').close();notice(false,'loaded',files.length,added,next.length-added);
    } catch(err){show('importError',['limit','mixed'].includes(err.message)?err.message:'bad');}
    finally{busy=false;$('files').disabled=false;$('files').value='';$('instructions').disabled=false;}
  }
  $('files').onchange=e=>readFiles([...e.target.files]);
  window.addEventListener('dragover',e=>e.preventDefault());
  window.addEventListener('drop',e=>e.preventDefault());
  $('drop').ondrop=e=>{e.preventDefault();readFiles([...e.dataTransfer.files]);};
  $('export').onclick=()=>{
    show('saveError');$('stripExport').checked=false;
    $('exportDialog').showModal();
  };
  $('save').onclick=()=>{
    try{
      const out=$('stripExport').checked ? Archive.merge(visible.map(v=>{
        const u=new URL(v.url);u.hash='';u.search='';return {...v,url:u.href};
      })) : visible;
      const json=Archive.encode(out,sample);
      const a=make('a');
      a.download='LXHistoryPipit-'+(sample?'sample-':'')+day(out.at(-1).at)+'_'+day(out[0].at)+'.json';
      a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      $('exportDialog').close();notice(false,'saved');
    } catch{show('saveError','limit');}
  };
  if(ext){
    window.addEventListener('pagehide',async()=>{
      if(busy && $('captureDialog').open){
        cancelled=true;
        try {await chrome.permissions.remove({permissions:['history']});} catch {}
      }
    });
    $('capture').hidden=false;$('capture').onclick=()=>{
      show('readError');$('captureDialog').showModal();
    };
    $('cancel').onclick=()=>closeDialog($('captureDialog'));
    const today=new Date(),start=new Date(today);start.setDate(start.getDate()-6);
    $('since').value=day(start);$('until').value=day(today);
    $('read').onclick=async()=>{
      if(busy)return;
      const scope=captureScope();
      try{
        Archive.range(scope.from,scope.to);Archive.policy(scope);
      }catch(err){show('readError',err.message==='dates'?'dates':'domain');return;}
      busy=true;cancelled=false;
      const controls=document.querySelectorAll('#captureDialog input,#read');
      for(const e of controls)e.disabled=true;
      const ask={permissions:['history']};
      let granted=false,unreleased=false,results,error;
      show('readError','reading');
      try{
        granted=await chrome.permissions.request(ask);
        if(!granted) throw Error('permission');
        results=await Archive.collect(chrome.history,scope,
          (i,n)=>show('readError','progress',i,n),()=>cancelled);
      }catch(err){
        error=({cancel:'cancelRead',permission:'permission',limit:'limit'})[err.message]||'failed';
      }finally{
        if(granted){
          try{
            await chrome.permissions.remove(ask);
            unreleased=await chrome.permissions.contains(ask);
          }catch{unreleased=true;}
        }
        busy=false;
        for(const e of controls)e.disabled=false;
      }
      if(unreleased){show('readError','release');return;}
      if(cancelled){$('captureDialog').close();notice(false,'cancelRead');return;}
      if(error || !results?.length){show('readError',error||'zero');return;}
      try{
        const added=add(results);
        $('captureDialog').close();notice(false,'captured',results.length,added);
      }catch{show('readError','limit');}
    };
  }else{
    $('open').classList.add('primary');

  }

  function listCommands(){
    const needle=$('command').value.trim().toLowerCase();
    commands=['open','capture','export','search','from','to','include','exclude','reset','clear','sample','help','en','zh']
      .filter(id=>!$(id).hidden && !$(id).disabled)
      .map(id=>[id,words[id]?t(id):$(id).textContent])
      .filter(([,name])=>name.toLowerCase().includes(needle));
    pos=0;
    $('choices').replaceChildren(...commands.map(([,name],i)=>button('',name,()=>jump(i))));
    if(!commands.length)$('choices').append(make('p','',t('none')));
    mark();
  }
  function mark(){
    [...$('choices').children].forEach((b,i)=>b.setAttribute('aria-current',String(pos===i)));
    $('choices').children[pos]?.scrollIntoView({block:'nearest'});
  }
  function jump(i){
    if(commands[i]){
      $('commands').close();
      $(commands[i][0]).focus();
    }
  }
  function find(){
    returnTo=document.activeElement;
    $('command').value='';$('commands').showModal();$('command').focus();listCommands();
  }
  $('find').onclick=find;
  $('command').oninput=listCommands;
  $('command').onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();jump(pos);}
    if(commands.length && ['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();pos=(pos+(e.key==='ArrowDown'?1:-1)+commands.length)%commands.length;mark();
    }
  };
  $('commands').oncancel=e=>{e.preventDefault();$('commands').close();returnTo?.focus();};
  document.addEventListener('keydown',e=>{
    if(e.altKey && (e.key==='/' || e.code==='Slash') && !document.querySelector('dialog[open]')){
      e.preventDefault();find();
    }
  });
  rows=sampleData();visible=rows;month=monthOf(rows[0].at);
  translate();
})();
