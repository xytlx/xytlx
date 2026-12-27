'use strict';
(() => {
  const $=id=>document.getElementById(id), C=Peony;
  const extension=location.protocol==='chrome-extension:';
  const languageKey='LXSlidePeony.language';
  let rows=[], original=[], queue=[], history=[], sortKey='', dir=1, source='', info='', skipped=0, limit=false;
  let pending, editing, documentId, tabId, dirty=false, language='en', toastTimer;
  const readLang=x=>x==='zh-CN'?x:'en';
  try {language=readLang(localStorage.getItem(languageKey));} catch {}
  const t=(k,n)=>copy[k][language==='en'?0:1].replace('{n}',String(n??''));
  const elem=(tag,cls='',label='')=>{
    const e=document.createElement(tag);
    e.className=cls; e.textContent=label; return e;
  };
  function button(cls,symbol,desc,action,disabled=false) {
    const b=elem('button',cls);
    b.append(icon(symbol)); b.title=desc; b.setAttribute('aria-label',desc);
    b.addEventListener('click',action); b.disabled=disabled;
    return b;
  }
  function toast(key){
    clearTimeout(toastTimer); $('toast').textContent=t(key);
    toastTimer=setTimeout(()=>$('toast').textContent='',4000);
  }
  const examples=[
    ['The last light in the valley','2026-03-08','12:48','342K'],
    ['A gate above the tide','2025-10-27','08:15','1.2M'],
    ['Nightfall in the foothills','2026-01-14','26:40','870K'],
    ['The windmill keeper','2025-08-19','18:26','218K'],
    ['Across the quiet strait','2026-02-05','34:12','640K'],
    ['An arch in the afternoon','2025-12-22','06:52','94.6K'],
    ['Where the forest begins','2025-11-03','21:05','530K'],
    ['After the city sleeps','','14:30','']
  ].map(([title,date,duration,views])=>({title,date,duration,views,url:''}));
  function clearFilters(){
    sortKey=''; dir=1; $('search').value=''; $('length').value='all';
  }
  function load(data,kind,notice='tips',restore=false) {
    rows=data.rows; original=rows.map(x=>({...x})); skipped=data.skipped||0; limit=data.limited;
    source=kind; info=notice; dirty=false;
    queue=kind==='example'?[0,2,4]:restore?rows.map((_,i)=>i):[];
    history=[]; clearFilters(); render();
  }
  function guard(action) {
    if (!dirty && (source==='example' || !rows.length)) return action();
    pending=action; $('replace').showModal();
  }
  function sample(){load(C.clean(examples),'example');}
  function visible() {
    const q=$('search').value.trim().toLowerCase(), len=$('length').value;
    return C.sort(rows.filter(r=>{
      const n=C.duration(r.duration);
      return r.title.toLowerCase().includes(q) && (len==='all' || (n===null ? len==='unknown' :
        len==='short'?n<600:len==='long'?n>1800:n>=600 && n<=1800));
    }),sortKey,dir);
  }
  const fmt=(k,x)=>{
    const n=C[k](x);
    if(n===null) return t('unknown');
    if(k==='duration') return C.clock(n);
    if(k==='views') return n.toLocaleString('en-US');
    return n;
  };
  function metric(row,k,max) {
    const v=C[k](row[k]), cell=elem('div','metric '+k+(v===null?' unknown':''));
    const label=elem('span','',fmt(k,row[k]));
    if (row[k]) label.title=row[k];
    cell.append(label);
    if(k!=='date' && v!==null){
      const bar=elem('progress'); bar.max=max; bar.value=v;
      bar.setAttribute('aria-hidden','true'); cell.append(bar);
    }
    return cell;
  }
  function renderRows() {
    const data=visible();
    $('total').textContent=t('total',data.length);
    $('addAll').disabled=!data.some(r=>!queue.includes(rows.indexOf(r)));
    for(const k of ['date','views','duration']){
      const active=sortKey===k, key=dir===1?'asc':'desc';
      $(k).replaceChildren(t(k),icon(active?key:'arrows'));
      $(k).classList.toggle('sorted',active);
      $(k).setAttribute('aria-label',t('sort').replace('{field}',t(k))+(active?' · '+t(key,queue.length):''));
    }
    const maxV=Math.max(1,...rows.map(r=>C.views(r.views)||0));
    const maxD=Math.max(1,...rows.map(r=>C.duration(r.duration)||0));
    const frag=document.createDocumentFragment();
    for(const row of data) {
      const i=rows.indexOf(row), selected=queue.includes(i);
      const item=elem('div','row grid'), main=elem('div','video');
      const name=elem('button','name',row.title);
      name.title=t('edit')+' · '+row.title;
      name.addEventListener('click',()=>edit(i));
      if(source==='example') main.append(poster(i));
      else main.append(elem('span','index',String(i+1).padStart(2,'0')));
      main.append(name);
      if(source==='web') main.append(button('locate','locate',t('find')+' · '+row.title,()=>locate(i)));
      if(row.url) main.append(button('open','open',t('open')+' · '+row.url,()=>openOne(row.url)));
      const pick=button('pick'+(selected?' chosen':''),selected?'check':'plus',t(selected?'remove':'pick')+' · '+row.title,()=>{
        change(selected?queue.filter(n=>n!==i):[...queue,i]);
        $('rows').querySelector('[data-index="'+i+'"]')?.focus({preventScroll:true});
      });
      pick.dataset.index=i;
      item.append(main,metric(row,'date'),metric(row,'duration',maxD),metric(row,'views',maxV),pick);
      frag.append(item);
    }
    if(!data.length) frag.append(elem('p','blank',t(rows.length?'noMatch':info)));
    $('rows').replaceChildren(frag);
  }
  function change(next,focus,cls) {
    history.push(queue.slice()); if(history.length>100) history.shift();
    queue=next; dirty=true; renderRows(); renderQueue();
    if (cls) {
      const row=$('queue').children[focus];
      let target=row?.querySelector('.'+cls+':enabled')||row?.querySelector('button:enabled')||$('undo');
      target.focus({preventScroll:true}); target.scrollIntoView({block:'nearest'});
    }
  }
  function move(pos,step) {
    const next=queue.slice();
    [next[pos],next[pos+step]]=[next[pos+step],next[pos]];
    change(next,pos+step,step===1?'down':'up');
  }
  function libraryOrder() {
    const selected=new Set(queue);
    return C.sort(rows,sortKey,dir).map(r=>rows.indexOf(r)).filter(i=>selected.has(i));
  }
  $('match').onclick=()=>change(libraryOrder());
  function renderQueue() {
    $('match').disabled=libraryOrder().every((i,n)=>i===queue[n]);
    const list=$('queue'), frag=document.createDocumentFragment();
    let unknown=0,sum=0;
    queue.forEach((i,pos)=>{
      const row=rows[i], seconds=C.duration(row.duration), item=elem('li','queued');
      if (seconds===null) unknown++; else sum+=seconds;
      const body=elem('div','qbody');
      const name=elem('button','qname',row.title);
      name.title=row.title; name.addEventListener('click',()=>edit(i));
      body.append(name,elem('span','',fmt('duration',row.duration)));
      item.append(elem('span','number',String(pos+1).padStart(2,'0')),body);
      for (const [cls,step] of [['up',-1],['down',1]]) {
        item.append(button(cls,cls,t(cls)+' · '+row.title,()=>move(pos,step),pos+step<0||pos+step>=queue.length));
      }
      item.append(button('remove','remove',t('remove')+' · '+row.title,()=>change(queue.filter(j=>j!==i),Math.min(pos,queue.length-2),'remove')));
      frag.append(item);
    });
    list.replaceChildren(frag); $('empty').hidden=!!queue.length;
    $('runtime').replaceChildren(t(queue.length===1?'one':'minutes',queue.length),icon('clock'),unknown===queue.length && unknown?t('unknown'):C.clock(sum));
    if(unknown && unknown!==queue.length) $('runtime').append(' + '+t('incomplete',unknown));
    $('undo').disabled=!history.length; $('export').disabled=!queue.length;
  }
  function render() {
    document.documentElement.lang=language;
    document.title='LXSlidePeony · '+t('heading');
    for(const el of document.querySelectorAll('[data-t]')) {
      el.textContent=t(el.dataset.t);
      if(el.dataset.icon) el.prepend(icon(el.dataset.icon));
    }
    for(const el of document.querySelectorAll('[data-symbol]')) el.replaceChildren(icon(el.dataset.symbol));
    for(const id of ['en','zh','editEn','editZh']) $(id).setAttribute('aria-pressed',String(id.toLowerCase().endsWith(language==='en'?'en':'zh')));
    $('source').textContent=t(source);
    $('notice').textContent=[t(info),skipped?t('skipped',skipped):'',limit?t('cap'):''].filter(Boolean).join(' ');
    $('search').placeholder=t('search');
    $('search').setAttribute('aria-label',t('search')); $('length').setAttribute('aria-label',t('length'));
    $('toast').textContent='';
    for(const id of ['inputError','editError']) if($(id).dataset.key) $(id).textContent=t($(id).dataset.key,queue.length);
    renderRows(); renderQueue();
    if ($('edit').open) editLabels();
  }
  function switchTo(lang,save=true){
    language=readLang(lang);
    render();
    if(save) try {localStorage.setItem(languageKey,language);} catch {toast('denied');}
  }
  for(const id of ['en','editEn','zh','editZh']) $(id).onclick=()=>switchTo(id.toLowerCase().endsWith('en')?'en':'zh-CN');
  window.addEventListener('storage',e=>{if(e.key===languageKey || e.key===null) switchTo(e.newValue,false);});
  $('reset').onclick=()=>{clearFilters();renderRows();renderQueue();};
  $('length').onchange=$('search').oninput=renderRows;
  for (const key of ['date','views','duration']) $(key).onclick=()=>{
    dir=sortKey===key?-dir:key==='duration'?1:-1;sortKey=key;renderRows();renderQueue();
  };
  $('addAll').onclick=()=>change([...new Set([...queue,...visible().map(r=>rows.indexOf(r))])]);
  $('undo').onclick=()=>{if(history.length){queue=history.pop();renderRows();renderQueue();}};
  $('guide').onclick=()=>$('help').showModal();
  $('confirm').onclick=()=>{$('replace').close();pending();};
  $('sample').onclick=()=>guard(sample);
  for(const el of document.querySelectorAll('[data-close]')) el.onclick=()=>el.closest('dialog').close();

  function error(id,key=''){
    $(id).dataset.key=key; $(id).textContent=key?t(key):'';
  }
  $('import').onclick=()=>{error('inputError');$('input').showModal();};
  $('file').onchange=async()=>{
    const file=$('file').files[0]; if(!file) return;
    $('load').disabled=$('paste').disabled=$('file').disabled=true; error('inputError','working');
    try {
      if (file.size>C.LIMIT) throw Error('size');
      $('paste').value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      error('inputError');
    } catch(e) {error('inputError',e.message==='size'?'size':'fileError');}
    finally {$('load').disabled=$('paste').disabled=$('file').disabled=false; $('file').value='';}
  };
  $('load').onclick=()=>{
    try {
      const text=$('paste').value, parsed=C.parse(text);
      guard(()=>{
        $('input').close(); $('paste').value='';
        load(parsed,'local','tips',text.trimStart().startsWith('['));
      });
    } catch(e) {error('inputError',['size','invalid'].includes(e.message)?e.message:'format');}
  };
  $('export').onclick=()=>{
    const file=new Blob([C.encode(queue.map(i=>rows[i]))],{type:'application/json'});
    const a=elem('a'); a.href=URL.createObjectURL(file); a.download='LXSlidePeony-watchlist.json';
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),30000); toast('saved');
  };
  function editLabels(){
    for(const k of C.fields) {
      const before=original[editing][k];
      $('l-'+k).textContent=t(k);
      $('b-'+k).textContent=t('before')+' · '+(before||'—');
      if(C[k] && k!=='url') $('b-'+k).textContent+=' → '+fmt(k,$('f-'+k).value);
    }
  }
  function edit(i){
    editing=i; error('editError'); $('fields').replaceChildren();
    for(const k of C.fields){
      const wrap=elem('div','field '+k), l=elem('label'), f=elem('input'), b=elem('small');
      l.id='l-'+k; f.id=l.htmlFor='f-'+k; b.id='b-'+k;
      f.setAttribute('aria-describedby',b.id);
      f.value=rows[i][k]; f.maxLength=k==='title'?240:k==='url'?2048:80;
      f.oninput=editLabels; wrap.append(l,f,b); $('fields').append(wrap);
    }
    const pos=queue.indexOf(i);
    $('positionBox').hidden=pos<0;
    $('position').value=String(pos+1); $('position').max=String(queue.length);
    editLabels(); $('edit').showModal();
  }
  $('original').onclick=()=>{for(const k of C.fields) $('f-'+k).value=original[editing][k];editLabels();};
  $('save').onclick=()=>{
    try {
      const next=C.clean([Object.fromEntries(C.fields.map(k=>[k,$('f-'+k).value]))]).rows[0];
      if(C.clean(rows.map((r,i)=>editing===i?next:r)).skipped) return error('editError','duplicate');
      const pos=queue.indexOf(editing), to=$('position').valueAsNumber-1;
      if (pos>=0 && (!Number.isInteger(to)||to<0||to>=queue.length)) return error('editError','range');
      rows[editing]=next;
      if(pos>=0 && pos!==to){
        const moved=queue.slice();
        moved.splice(pos,1); moved.splice(to,0,editing); change(moved);
      }
      dirty=true; $('edit').close();renderRows();renderQueue();toast('edited');
    } catch(e){error('editError',e.message==='size'?'size':'invalid');}
  };
  async function openOne(x) {
    const safe=C.url(x); if(!safe) return;
    try {
      if (extension) await chrome.tabs.create({url:safe});
      else {const a=elem('a');a.href=safe;a.rel='noopener noreferrer';a.target='_blank';a.click();}
    } catch {toast('blocked');}
  }
  async function locate(i) {
    try {
      const [hit]=await chrome.scripting.executeScript({
        target:{tabId,documentIds:[documentId]},func:collectCards,args:[original[i].url]
      });
      if(hit?.result!==true) throw Error();
      await chrome.tabs.update(tabId,{active:true});
    } catch {toast('stale');}
  }
  async function init(){
    if(!extension) sample();
    else {
      const target=location.hash.slice(1);
      window.history.replaceState(null,'',location.pathname);
      load({rows:[]},'web','busy');
      try {
        if(!/^\d+$/.test(target)) throw Error();
        tabId=Number(target);
        const [page]=await chrome.scripting.executeScript({target:{tabId},func:collectCards,args:[null]});
        const data=page.result;
        if(!data || data.restricted) throw Error();
        documentId=page.documentId;
        if(data.rows.length) {
          const items=C.clean(data.rows);
          items.skipped+=data.skipped; items.limited=data.limited;
          load(items,'web','webTips');
        } else load(data,'web','none');
      } catch {load({rows:[]},'offline','restricted');}
    }
    document.body.dataset.ready='';
  }
  init();
})();