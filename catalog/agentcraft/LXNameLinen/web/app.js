(() => {
  const $=id=>document.getElementById(id);
  const key='LXNameLinen.language';
  let lang='en';
  try {if(localStorage.getItem(key)==='zh-CN') lang='zh-CN';} catch {}
  let draft, counters, words='', demo=true, editing=false, busy=false;
  let current=0, keep=new Set(), notice='', timer, toast='', confirmAction, revision=0;
  const t=(k,data={})=>messages[lang][k].replace(/\{(\w+)\}/g,(_,x)=>String(data[x]));
  const text=(id,v)=>{$(id).textContent=v;};
  const show=(id,v)=>{$(id).hidden=!v;};
  const visible=(id,v)=>{document.querySelector(id).hidden=!v;};
  const readTerms=()=> $('terms').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  function flash(k) {
    clearTimeout(timer);
    toast=k;
    text('status',k?t(k):'');
    if(k) timer=setTimeout(()=>flash(''),2600);
  }
  function error(k='') {
    notice=k;
    show('error',!!k);
    text('error',k?t(k):'');
  }
  function language(value) {
    lang=value;
    try {localStorage.setItem(key,value);} catch {flash('limited');}
    localize();
  }
  function localize() {
    document.documentElement.lang=lang;
    document.title='LXNameLinen · '+t('title');
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
    document.querySelectorAll('[data-ph]').forEach(e=>e.placeholder=t(e.dataset.ph));
    document.querySelectorAll('[data-label]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.label)));
    text('status',toast?t(toast):'');
    error(notice);
    update();
  }
  function update() {
    text('title',t(editing?'enter':'title'));
    text('intro',t(editing?'editIntro':'intro'));
    show('fiction',demo);
    for(const id of ['original','masked','stats','totals','copy','edit']) show(id,!editing);
    for(const id of ['limits','import']) show(id,editing);
    show('back',editing && !!draft);
    visible('.editor',editing); visible('.prepare',editing);
    const n=draft?.items.length || 0;
    show('inspector',!editing && n);
    $('restore').disabled=editing || n===keep.size;
    $('copy').disabled=editing || n===keep.size;
    const k=editing?0:keep.size;
    text('safety',t(k?'kept':'safety',{n:k}));
    $('safety').classList.toggle('warn',k>0);
    if(editing || !draft) return;
    const {counts}=Linen.render(draft);
    for(const type of Object.keys(counts)) text(type+'Count',t(type+'Count',{n:draft.items.filter(m=>m.type===type).length}));
    const u=new Set(draft.items.filter((m,i)=>!keep.has(i)).map(m=>m.alias)).size;
    text('result',t(!n?'noHits':n===k?'none':k?'keptCount':'summary',{n:n-k,u,k}));
    visible('#totals svg',!!u && !k);
    if(n) select(current,false);
  }
  function draw() {
    for(const id of ['original','masked']) {
      const block=$(id), fragment=document.createDocumentFragment();
      let cursor=0;
      draft.items.forEach((item,i)=>{
        fragment.append(draft.text.slice(cursor,item.at));
        const btn=document.createElement('button');
        btn.className='hit';
        btn.dataset.index=i;
        btn.textContent=id==='original'||keep.has(i)?item.value:item.alias;
        btn.classList.toggle('kept',keep.has(i));
        fragment.append(btn);
        cursor=item.end;
      });
      fragment.append(draft.text.slice(cursor));
      block.replaceChildren(fragment);
    }
    update();
  }
  function select(i,move=true) {
    const n=draft.items.length;
    current=(i+n)%n;
    const m=draft.items[current];
    text('position',t('position',{i:current+1,n}));
    text('category',t(m.type));
    text('value',m.value);
    text('alias',m.alias);
    $('alias').style.textDecoration=keep.has(current)?'line-through':'';
    $('toggle').querySelector('span').textContent=t(keep.has(current)?'mask':'keep');
    $('prev').disabled=$('next').disabled=n<2;
    for(const id of ['original','masked']){
      const block=$(id);
      const before=block.querySelector('.current');
      if(before) {before.classList.remove('current');before.removeAttribute('aria-current');}
      const hit=block.querySelector('[data-index="'+current+'"]');
      hit.classList.add('current');
      hit.setAttribute('aria-current','true');
      if(move) {
        const box=block.getBoundingClientRect(), r=hit.getBoundingClientRect();
        if(r.top<box.top+8 || r.bottom>box.bottom-8) block.scrollTop+=(r.top-box.top)-box.height/2;
      }
    }
  }
  function clearReply() {
    $('reply').value='';
    text('restored','');text('replyError','');
    $('manual').value='';
  }
  function start(data,isDemo=false) {
    const next=Linen.scan(data,counters);
    draft=next; draft.demo=isDemo;
    counters=next.next;
    words=data.terms.join('\n');
    current=0; keep=new Set(); demo=isDemo; editing=false; revision++;
    clearReply(); error(); flash('');
    $('input').value='';$('terms').value='';
    draw();
    $('original').scrollTop=$('masked').scrollTop=0;
  }
  function example() {
    if(demo && draft && !editing && draft.text===t('example') && !keep.size && !$('reply').value) {
      select(0); return;
    }
    start({text:t('example'),terms:[t('exampleName')]},true);
  }
  function empty() {
    draft=undefined; words=''; keep.clear(); current=0; revision++;
    clearReply();
    for(const id of ['value','alias','original','masked']) text(id,'');
    edit();
  }
  function count() {
    text('size',$('input').value.length.toLocaleString(lang)+' / 50,000');
  }
  function edit() {
    editing=true; demo=!!draft?.demo;
    $('input').value=draft?.text || '';
    $('terms').value=words;
    count(); error(); flash('');update();
    $('input').focus();
  }
  function busyState(value) {
    busy=value;
    for(const id of ['new','sample','review','import','back','input','terms']) $(id).disabled=value;
    document.querySelector('.desk').setAttribute('aria-busy',value);
  }
  function review() {
    if(busy) return;
    busyState(true);flash('scanning');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      try {
        const data={text:$('input').value,terms:readTerms()};
        if(draft && draft.text===data.text && words===data.terms.join('\n')) cancelEdit();
        else start(data);
        $('original').focus({preventScroll:true});
      } catch(e) {
        error(e.message==='terms'?'badTerms':e.message);
      } finally {busyState(false);flash('');}
    }));
  }
  function cancelEdit() {
    $('input').value=''; $('terms').value='';
    editing=false; demo=draft.demo;
    error(); update(); $('edit').focus();
  }
  function modal(panel,title) {
    flash('');
    for(const id of ['guide','question','fallback','replyArea']) show(id,panel===id);
    text('dialogTitle',t(title));
    $('dialog').showModal();
  }
  function ask(title,desc,label,action) {
    confirmAction=action;
    text('detail',t(desc,{n:keep.size}));
    text('confirm',t(label));
    modal('question',title);
    $('cancel').focus();
  }
  function protect(action) {
    if((draft && !demo) || $('input').value || $('terms').value || $('reply').value)
      ask('discard','lose','continue',action);
    else action();
  }
  async function copy() {
    if(editing || !draft || keep.size===draft.items.length) return;
    const result=Linen.render(draft,keep).text;
    const rev=revision;
    try {
      await navigator.clipboard.writeText(result);
      if(revision===rev && !editing) flash('copied');
    } catch {
      if(revision!==rev || editing || $('dialog').open) return;
      $('manual').value=result;
      modal('fallback','copy');
      $('manual').focus();$('manual').select();
    }
  }
  async function load(file) {
    busyState(true);flash('reading');error();
    try {
      if(!/\.txt$/i.test(file.name) || file.size>200000) throw Error();
      const value=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(!value.trim() || value.length>50000 || value.includes('\0')) throw Error();
      $('input').value=value; $('terms').value=''; demo=false; show('fiction',false);
      count();
    } catch {error('fileError');}
    finally {busyState(false);flash('');$('input').focus();}
  }
  $('file').onchange=()=>{
    const file=$('file').files[0]; $('file').value='';
    if(!file) return;
    if($('input').value || $('terms').value) ask('replace','replaceInfo','continue',()=>load(file));
    else load(file);
  };
  $('import').onclick=()=>$('file').click();
  $('input').oninput=()=>{demo=false;show('fiction',false);count();error();};
  $('terms').oninput=()=>{demo=false;show('fiction',false);error();};
  $('en').onclick=()=>language('en');
  $('zh').onclick=()=>language('zh-CN');
  $('new').onclick=()=>protect(empty);
  $('sample').onclick=()=>protect(example);
  $('edit').onclick=edit;
  $('review').onclick=()=>{
    if($('reply').value && (draft.text!==$('input').value || words!==readTerms().join('\n')))
      ask('discard','lose','continue',review);
    else review();
  };
  $('back').onclick=()=>{
    if($('input').value!==draft.text || $('terms').value!==words)
      ask('back','replaceInfo','continue',cancelEdit);
    else cancelEdit();
  };
  $('next').onclick=()=>select(current+1);
  $('prev').onclick=()=>select(current-1);
  for(const id of ['original','masked']) $(id).onclick=e=>{
    const b=e.target.closest('.hit');
    if(b) select(Number(b.dataset.index));
  };
  $('toggle').onclick=()=>{
    if(keep.has(current)) keep.delete(current); else keep.add(current);
    revision++; flash('');
    text('restored',''); text('replyError','');
    draw();select(current);
  };
  $('copy').onclick=()=>keep.size?ask('confirmCopy','visible','copyAnyway',copy):copy();
  $('help').onclick=()=>modal('guide','guide');
  $('restore').onclick=()=>{modal('replyArea','restore');$('reply').focus();};
  $('reply').oninput=()=>{text('restored','');text('replyError','');};
  $('reveal').onclick=()=>{
    text('restored','');text('replyError','');
    try {
      const raw=$('reply').value;
      const out=Linen.restore(draft,raw,keep);
      if(raw===out) text('replyError',t('noMatch')); else text('restored',out);
    } catch(e) {text('replyError',t(e.message));}
  };
  $('close').onclick=$('cancel').onclick=()=>{$('dialog').close();confirmAction=null;};
  $('dialog').oncancel=()=>{confirmAction=null;};
  $('dialog').onclose=()=>{if(!$('dialog').open) $('manual').value='';};
  $('confirm').onclick=()=>{
    const action=confirmAction;
    $('dialog').close();confirmAction=null;action?.();
  };
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
  localize();
  example();
})();
