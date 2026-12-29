(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {stamp,serialize,plan,parse}=LXSkip;
  const remote=document.body.classList.contains('remote');
  const params=new URLSearchParams(location.search);
  const key='LXSkipMyosotis.language';
  const example='00:04 00:09 once\n00:16 00:20 always\n00:29 00:37 once\n00:47 00:52 always';
  let lang='en',state=null,controller=null,connected=false,busy=false,working=false;
  let trackId=null,options=[],fileURL=null,personal='',editing=false,baseline='',notice='',badLine=0;
  let status='',values={},previous='',version=0;
  try{if(localStorage.getItem(key)==='zh-CN') lang='zh-CN'}catch{}
  const t=(key,vars={})=>(messages[lang][key]||'').replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
  const text=(id,value)=>{if($(id).textContent!==value) $(id).textContent=value};
  const range=r=>stamp(r.a)+' → '+stamp(r.b);
  const icons={
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 2.8q-1 .3-1 1.7M12 17v.2',
    folder:'M3 19V5h6l2 3h9v3M3 19h16l3-8H6Z',
    back:'M4 4v6h6M4 10a8 8 0 1 1 2 8',
    play:'M6 4v16l13-8Z',pause:'M8 5v14M16 5v14',
    volume:'M3 9v6h4l5 4V5L7 9ZM16 8q4 4 0 8M19 5q6 7 0 14',
    muted:'M3 9v6h4l5 4V5L7 9ZM16 9l6 6M22 9l-6 6',
    full:'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5',
    edit:'M5 15l11-11q1-1 2 0l2 2q1 1 0 2L9 19l-6 2ZM14 6l4 4M14 20h7',
    save:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    markIn:'M10 4H5v16h5M20 12H9m4-4-4 4 4 4',
    markOut:'M14 4h5v16h-5M4 12h11m-4-4 4 4-4 4',
    add:'M12 4v16M4 12h16',remove:'M6 6l12 12M18 6 6 18'
  };
  function icon(node,name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',icons[name]);svg.append(path);node.prepend(svg);
  }
  function label(el,value){el.title=value;el.setAttribute('aria-label',value)}
  function language(code,save=false){
    lang=code==='zh-CN'?code:'en';
    if(save){try{localStorage.setItem(key,lang)}catch{}}
    document.documentElement.lang=lang;
    $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang==='zh-CN');
    document.querySelectorAll('[data-t]').forEach(el=>{
      const kbd=el.querySelector('kbd');
      el.textContent=t(el.dataset.t);if(kbd) el.append(kbd);
    });
    document.querySelectorAll('[data-icon]').forEach(el=>{
      el.querySelector('svg')?.remove();icon(el,el.dataset.icon);
    });
    document.querySelectorAll('[data-label]').forEach(el=>label(el,t(el.dataset.label)));
    text('how',t(remote?'pageHelp':'localHelp'));
    text('filename',personal||t('name'));
    paintOptions();previous='';paint();transport();
  }
  $('zh').onclick=()=>language('zh-CN',true);
  $('en').onclick=()=>language('en',true);
  window.addEventListener('storage',e=>{if(e.key===key)language(e.newValue)});
  $('help').onclick=()=>$('manual').showModal();
  $('close').onclick=()=>$('manual').close();
  function tell(code='',line=0){
    notice=code;badLine=line;
    paintMessage();
  }
  function paintMessage(){
    const issue=notice||state?.fault;
    text('notice',issue?(badLine?t('line',{n:badLine,reason:t(issue)}):t(issue)):'');
    text('status',busy?t(remote?'waiting':'busy'):!connected?t('unavailable'):
      status?t(status,values):t(state.on?'active':'disabled'));
  }
  function inform(code='',data={}){status=code;values=data;paintMessage()}
  function paintOptions(){
    if(!remote)return;
    $('videos').replaceChildren();
    options.forEach((item,i)=>{
      $('videos').add(new Option(t('page',{n:i+1})+' · '+item.width+'×'+item.height+' · '+stamp(item.length),item.id));
    });
    $('videos').value=String(trackId);
  }
  function paint(){
    const ok=connected&&!busy, rows=state?.rows||[];
    const on=ok&&state.on;
    document.body.classList.toggle('live',on);
    $('toggle').setAttribute('aria-checked',!!on);
    text('enabled',t(on?'on':'off'));
    for(const id of ['edit','add','from','to','restore','toggle','start','end','mode','detach','play','scrub','apply']) $(id).disabled=!ok;
    $('toggle').disabled=!ok||!rows.length;
    $('videos').disabled=!ok||options.length<2;
    $('scan').disabled=busy;
    $('track').tabIndex=ok?0:-1;
    $('track').setAttribute('aria-disabled',!ok);
    $('restore').disabled=!ok||!state.last;
    $('open').disabled=$('sample').disabled=busy;
    $('export').disabled=!rows.length;
    $('edit').hidden=editing;
    $('bulk').hidden=!editing;$('table').hidden=editing;
    $('empty').hidden=!!rows.length;
    $('sampleLabel').hidden=!!personal;$('sample').hidden=!personal;
    $('guide').hidden=editing;
    text('filename',personal||t('name'));
    const signature=JSON.stringify([ok,lang,rows,state?.used,state?.length]);
    if(signature!==previous){
      previous=signature;
      renderRows(rows,ok);
      timeline(rows,state?.length||0);
    }
    if(state){
      const now=state.current;
      text('clock',stamp(Math.floor(now/1000)*1000));
      text('position',stamp(now));text('length',stamp(state.length));
      $('scrub').max=state.length;$('scrub').value=now;
      $('scrub').setAttribute('aria-valuetext',stamp(now));
      $('needle').style.left=(100*now/state.length)+'%';
      $('track').setAttribute('aria-valuemax',state.length);
      $('track').setAttribute('aria-valuenow',now);
      $('track').setAttribute('aria-valuetext',stamp(now));
    }
    paintMessage();
  }
  function renderRows(rows,ok){
    const list=$('rows'),scroll=list.scrollTop;
    const focus=list.contains(document.activeElement)?document.activeElement.dataset.ref:null;
    list.replaceChildren();
    const button=(title,fn,ref)=>{
      const el=document.createElement('button');el.disabled=!ok;el.dataset.ref=ref;
      label(el,title);el.onclick=fn;return el;
    };
    const sorted=rows.map((r,i)=>({...r,i})).sort((a,b)=>a.a-b.a);
    for(const {a,b,mode,i} of sorted){
      const used=state.used.includes(i),rangeText=range({a,b});
      const row=document.createElement('li');row.className='row'+(used?' done':'');
      const jump=button(t('cue',{time:stamp(a)}),()=>cue(a),'jump'+i);jump.className='jump';
      const swatch=document.createElement('i'),val=document.createElement('span');
      swatch.className=mode;val.textContent=rangeText;jump.append(swatch,val);
      const next=mode==='once'?'always':'once';
      const change=button(t('change',{time:rangeText})+' · '+t(used?'done':mode),()=>{
        const copy=rows.slice();copy[i]={a,b,mode:next};applyList(serialize(copy));
      },'mode'+i);
      change.className='mode'+(mode==='always'?' repeat':'');
      change.textContent=t(used?'done':mode);
      const remove=button(t('remove',{time:rangeText}),()=>applyList(serialize(rows.filter((_,j)=>i!==j))),'remove'+i);
      remove.className='tool';icon(remove,'remove');row.append(jump,change,remove);list.append(row);
    }
    list.scrollTop=scroll;
    if(focus) (list.querySelector('[data-ref="'+focus+'"]')||list.querySelector('button')||$('edit')).focus({preventScroll:true});
  }
  function timeline(rows,len){
    const {blocks,saved}=plan(rows);
    const later=plan(rows.filter(r=>r.mode==='always')).saved;
    text('saved',len?stamp(saved):'—');text('watch',len?stamp(len-saved):'—');
    text('replay',len?stamp(len-later):'—');
    $('blocks').replaceChildren();$('scale').replaceChildren();
    $('mix').hidden=!blocks.some(r=>r.mode==='mixed');
    text('merges',rows.length?t('count',{n:rows.length,m:blocks.length}):'');
    for(const r of blocks){
      const el=document.createElement('span');
      el.className=r.mode;el.style.left=100*r.a/len+'%';el.style.width=100*(r.b-r.a)/len+'%';
      el.title=range(r)+' · '+t(r.mode);$('blocks').append(el);
    }
    if(len)for(let i=0;i<=4;i++){
      const el=document.createElement('span');el.textContent=stamp(Math.round(len*i/4000)*1000);$('scale').append(el);
    }
  }
  async function send(msg){
    if(!remote)return controller.command(msg);
    if(!params.has('doc'))return {error:'denied'};
    try{
      const [out]=await chrome.scripting.executeScript({
        target:{tabId:Number(params.get('tab')),documentIds:[params.get('doc')]},
        func:request=>globalThis.LXMedia?.dispatch(request),args:[msg]
      });
      return out.result||{error:'lost'};
    }catch{return {error:'denied'}}
  }
  function accept(result){
    if(result.error){
      connected=false;options=[];paintOptions();
      if(result.error==='detached'){state=null;editMode(false)}
      tell(result.error);paint();return false;
    }
    if(result.videos){
      options=result.videos;trackId=result.id;paintOptions();
    }
    if(result.last && state?.last?.a!==result.last.a)inform('skipped',{span:range(result.last)});
    if(result.fault)status='';
    state=result;connected=true;paint();return true;
  }
  async function action(type,extra={}){
    if(working||busy||!connected)return false;
    working=true;version++;tell();
    try{
      return accept(await send({type,id:trackId,rev:state.rev,...extra}));
    }finally{working=false}
  }
  let polling=false;
  async function refresh(){
    if(working||busy||!connected||polling)return;
    const v=version;polling=true;
    try{
      const result=await send({type:'read',id:trackId});
      if(v===version){
        if(result.rev!==state.rev && editing){accept({error:'changed'});return}
        if(result.rev!==state.rev||result.on!==state.on)status='';
        accept(result);
      }
    }finally{polling=false}
  }
  async function scan(id=null){
    if(working||busy)return;
    busy=true;version++;inform();tell();paint();
    const result=await send(id===null?{type:'scan'}:{type:'select',id});
    busy=false;accept(result);
  }
  $('scan').onclick=()=>{
    if(editing&&$('draft').value!==baseline&&!confirm(t('discard')))return;
    editMode(false);scan();
  };
  $('videos').onchange=()=>{
    if((state?.rows.length||editing)&&!confirm(t('keep'))){paintOptions();return}
    editMode(false);resetFields();scan(Number($('videos').value));
  };
  $('detach').onclick=async()=>{
    if((state.rows.length||editing)&&!confirm(t('stopConfirm')))return;
    await action('detach');
  };
  $('toggle').onclick=async()=>{inform();await action('toggle',{on:!state.on})};
  $('restore').onclick=async()=>{
    const last=state.last;
    if(last&&await action('restore')&&!state.fault)inform('restored',{span:range(last)});
  };
  async function cue(at){
    if(await action('seek',{at})&&!state.fault)inform('cued',{time:stamp(at)});
  }
  $('track').onkeydown=e=>{
    if(!connected)return;
    const key=e.key,step=e.shiftKey?10000:1000;
    const at={ArrowLeft:state.current-step,ArrowRight:state.current+step,Home:0,End:state.length}[key];
    if(Number.isFinite(at)){e.preventDefault();cue(Math.max(0,Math.min(state.length,at)))}
  };
  $('track').onclick=e=>{
    if(!connected)return;
    const rect=$('track').getBoundingClientRect();
    cue(Math.max(0,Math.min(state.length,Math.round((e.clientX-rect.left)*state.length/rect.width))));
  };
  function resetFields(){$('start').value='';$('end').value='';$('mode').value='once'}
  function editMode(value){
    editing=value;
    baseline=serialize(state?.rows||[]);
    $('draft').value=value?baseline:'';
    paint();
    if(value)$('draft').focus();
  }
  $('edit').onclick=()=>{tell();editMode(true)};
  $('cancel').onclick=()=>{
    if($('draft').value!==baseline&&!confirm(t('discard')))return;
    tell();editMode(false);$('edit').focus()
  };
  async function applyList(raw){
    try{
      const rows=parse(raw,state.length);
      if(await action('apply',{text:serialize(rows)})){
        inform('reset');if(editing){editMode(false);$('edit').focus()}
        return true;
      }
    }catch(e){
      if(!e.line)throw e;
      tell(e.code,editing?e.line:0);
    }
    return false;
  }
  $('apply').onclick=()=>applyList($('draft').value);
  $('builder').onsubmit=async e=>{
    e.preventDefault();
    if(!connected)return;
    const a=$('start').value.trim(),b=$('end').value.trim();
    if(!Number.isFinite(LXSkip.time(a))||!Number.isFinite(LXSkip.time(b)))return tell('format');
    const raw=serialize(state.rows)+'\n'+a+' '+b+' '+$('mode').value;
    if(await applyList(raw)){resetFields();$('start').focus()}
  };
  for(const [id,target] of [['from','start'],['to','end']])$(id).onclick=async()=>{
    if(await action('read'))$(target).value=stamp(state.current);
  };
  $('import').onclick=()=>$('importFile').click();
  $('importFile').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    if(f.size>65536)return tell('limit');
    try{
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      if($('draft').value!==baseline&&!confirm(t('replace')))return;
      $('draft').value=raw;tell();$('draft').focus();
    }catch{tell('read')}
  };
  $('export').onclick=()=>{
    const url=URL.createObjectURL(new Blob([serialize(state.rows)+'\n'],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='LXSkipMyosotis.txt';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  function transport(){
    if(remote)return;
    const v=$('movie');
    for(const [id,shape,key] of [['play',v.paused?'play':'pause',v.paused?'play':'pause'],
      ['mute',v.muted?'muted':'volume',v.muted?'sound':'mute']]){
      $(id).replaceChildren();icon($(id),shape);label($(id),t(key));
    }
  }
  function hook(v){
    v.onclick=()=>$('play').click();
    v.onpause=v.onplay=v.onvolumechange=transport;
    v.onended=refresh;
  }
  async function load(file){
    if(busy||working)return;
    busy=true;version++;tell();paint();
    const next=document.createElement('video');
    const url=file?URL.createObjectURL(file):demoMovie;
    next.id='movie';next.playsInline=true;next.preload='auto';next.disablePictureInPicture=true;
    let swapped=false;
    try{
      await new Promise((resolve,reject)=>{
        const timeout=setTimeout(reject,30000);
        next.onloadedmetadata=()=>{
          clearTimeout(timeout);
          if(!Number.isFinite(next.duration)||next.duration<=0||next.duration>=36e6||!next.videoWidth)reject();
          else resolve();
        };
        next.onerror=()=>{clearTimeout(timeout);reject()};
        next.src=url;
      });
      if(connected&&(editing||personal&&state.rows.length||!personal&&serialize(state.rows)!==example||$('start').value||$('end').value)&&!confirm(t('keep')))return;
      controller?.close();$('movie').pause();$('movie').replaceWith(next);
      if(fileURL)URL.revokeObjectURL(fileURL);
      swapped=true;personal=file?.name||'';fileURL=file?url:null;
      document.body.classList.toggle('personal',!!file);
      controller=LXMedia.connect(next);hook(next);
      next.onerror=()=>{connected=false;tell('failed');paint()};
      state=controller.command({type:'apply',text:file?'':example});
      if(!file)state=controller.command({type:'toggle',on:true});
      connected=true;status='';resetFields();editMode(false);transport();
    }catch(e){tell('errorVideo')}
    finally{
      if(!swapped){next.removeAttribute('src');if(file)URL.revokeObjectURL(url)}
      busy=false;paint();
    }
  }
  $('open').onclick=()=>$('file').click();
  $('sample').onclick=()=>load();
  $('file').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)load(f)};
  $('play').onclick=async()=>{
    const v=$('movie');
    try{if(v.paused)await v.play();else v.pause();transport()}catch{tell('failed')}
  };
  $('mute').onclick=()=>{$('movie').muted=!$('movie').muted};
  $('scrub').oninput=e=>cue(Number(e.target.value));
  $('full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await $('player').requestFullscreen()}catch{tell('failed')}
  };
  const dialog=$('search');
  let origin;
  const find=()=>{
    if(dialog.open||$('manual').open)return;
    origin=document.activeElement;$('query').value='';dialog.showModal();$('query').focus();matches();
  };
  function matches(){
    const result=$('results'),value=$('query').value.trim().toLowerCase();
    result.replaceChildren();
    document.querySelectorAll('header button,main button').forEach(target=>{
      if(target.disabled||!target.getClientRects().length||target.id==='find')return;
      const title=target.getAttribute('aria-label')||target.innerText;
      if(!title.toLowerCase().includes(value))return;
      const btn=document.createElement('button');btn.textContent=title;
      btn.onclick=()=>{origin=target;dialog.close()};result.append(btn);
    });
    if(!result.childElementCount)result.textContent=t('noMatches');
  }
  dialog.onclose=()=>origin?.focus();
  $('query').oninput=matches;
  $('query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('results').querySelector('button')?.click()}};
  $('find').onclick=find;
  document.addEventListener('keydown',e=>{
    if(!remote&&e.altKey&&(e.code==='Slash'||e.key==='/')){e.preventDefault();find()}
    if(!remote&&e.code==='Space'&&e.target===document.body&&!dialog.open&&!$('manual').open){e.preventDefault();$('play').click()}
  });
  language(lang);
  if(remote)scan();else load();
  setInterval(refresh,remote?450:140);
})();
