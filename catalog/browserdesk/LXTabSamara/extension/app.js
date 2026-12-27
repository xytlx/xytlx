'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const ext = location.protocol === 'chrome-extension:';
  const key = 'LXTabSamara.lang';
  const iconPaths = {
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14M12 17v.1',
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
    review:'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14m5 12 6 6M7 10l2 2 4-4',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    edit:'M15 5l4 4m-16 12 5-1L21 7l-4-4L4 16Z',
    plus:'M12 5v14M5 12h14',
    reverse:'M8 4v16m-4-4 4 4 4-4M16 20V4m-4 4 4-4 4 4',
    undo:'M8 4 3 9l5 5M4 9h10a6 6 0 0 1 0 12h-3',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    open:'M14 3h7v7M21 3 10 14M19 14v6H4V5h6',
    skip:'M5 5l10 7-10 7ZM19 5v14',
    lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
    puzzle:'M3 4h6a3 3 0 1 1 6 0h5v6a3 3 0 1 1 0 6v5h-6a3 3 0 1 0-6 0H3v-6a3 3 0 1 0 0-6Z',
    up:'M6 15l6-6 6 6',down:'M6 9l6 6 6-6',
    folder:'M2 5h8l3 3h9v12H2Z',switch:'M7 6h10a6 6 0 1 1 0 12H7A6 6 0 1 1 7 6M17 10a2 2 0 1 1 0 4 2 2 0 1 1 0-4',
    link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2'
  };
  function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',iconPaths[name]);
    svg.append(path);
    return svg;
  }
  function el(tag,cls='',value='') {
    const node=document.createElement(tag);
    node.className=cls;
    node.textContent=value;
    return node;
  }
  function label(node,txt) {
    node.replaceChildren();
    if (node.dataset.icon) node.append(icon(node.dataset.icon));
    node.append(txt);
  }
  let lang='en';
  try { if (localStorage.getItem(key)==='zh-CN') lang='zh-CN'; } catch {}
  const t=(k,args={})=>words[lang][k].replace(/\{(\w+)\}/g,(_,name)=>args[name]);
  const examples=new WeakMap();
  let previous=null;
  const empty=()=>({pending:[],done:[]});
  let state=empty(), source=null, notice=null, retry=false, busy=false;
  const current=()=>[...state.pending,...state.done.map(d=>d.item)];
  const hasWork=()=>!!(current().length || source || previous || $('text').value || $('base').value);
  const shown=()=>Queue.filter(source.items,$('domain').value);
  const fresh=()=>shown().filter(i=>!source.added.has(i.url));
  const picked=()=>fresh().filter(i=>source.chosen.has(i.url));

  function report(k,args={},error=false) {
    notice=k ? {k,args,error} : null;
    $('status').textContent=k ? t(k,args) : '';
    $('status').classList.toggle('warning',error);
  }
  function fail(k) {report(k,{},true);}
  function lock(flag) {
    busy=flag;
    $('guide').disabled=flag;
    document.querySelector('main').inert=flag;
    document.querySelector('main').setAttribute('aria-busy',String(flag));
  }
  function draw() {
    const scroll=['choices','queue','progress'].map(id=>$(id).scrollTop);
    document.documentElement.lang=lang;
    document.querySelectorAll('[data-t]').forEach(node=>label(node,t(node.dataset.t)));
    $('en').setAttribute('aria-pressed',String(lang==='en'));
    $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
    $('mode').textContent=t(ext?'ext':'web');
    $('text').placeholder=t('placeholder');
    $('shelf').setAttribute('aria-label',t('read'));
    $('install').hidden=ext;
    $('sourceTitle').textContent=t(source?.type||'source');
    $('editor').hidden=!!source;
    $('resume').hidden=!previous || !!source;
    $('selection').hidden=$('back').hidden=!source;
    $('example').hidden=!!source || !current().length;
    $('choices').replaceChildren();
    if(source) drawChoices();
    else {
      $('domain').replaceChildren();
      $('stats').textContent=$('count').textContent='';
    }
    drawQueue();
    if(notice) report(notice.k,notice.args,notice.error);
    ['choices','queue','progress'].forEach((id,i)=>$(id).scrollTop=scroll[i]);
  }
  function drawChoices() {
    const domain=$('domain').value;
    const hosts=[...new Set(source.items.map(i=>new URL(i.url).hostname))].sort();
    $('domain').replaceChildren(new Option(t('domains'),''),...hosts.map(h=>new Option(h,h)));
    if (hosts.includes(domain)) $('domain').value=domain;
    $('stats').textContent=t('stats',{d:source.duplicates,i:source.invalid}).replace(/^1 duplicates/,'1 duplicate');
    for(const item of shown()) {
      const row=el('label','choice');
      const box=el('input');
      box.type='checkbox';
      box.disabled=source.added.has(item.url);
      box.checked=box.disabled || source.chosen.has(item.url);
      if(box.disabled) box.title=t('inQueue');
      box.onchange=()=>{
        if(box.checked) source.chosen.add(item.url);
        else source.chosen.delete(item.url);
        updateCount();
      };
      row.append(box,description(item));
      $('choices').append(row);
    }
    updateCount();
  }
  function updateCount() {
    const n=picked().length;
    const total=fresh().length;
    $('count').textContent=total?t('count',{n}):t('inList',{n:shown().length});
    $('all').disabled=!total;
    $('all').checked=!!total && n===total;
    $('all').indeterminate=n>0 && n<total;
    $('add').disabled=!n;
    label($('add'),total?t('add',{n}):t('allAdded'));
  }
  function description(item) {
    const wrap=el('span','desc');
    const title=el('b','caption',examples.has(item)?t(examples.get(item)):item.title||new URL(item.url).hostname);
    title.dir='auto';
    const addr=el('span','address',item.url);
    addr.dir='ltr';
    wrap.title=item.url;
    wrap.append(title,addr);
    return wrap;
  }
  function drawQueue() {
    const {pending,done}=state;
    const ready=pending.length>0, finished=!ready && !!done.length;
    const opened=done.filter(d=>d.kind==='opened').length;
    $('summary').replaceChildren();
    for(const [k,num] of [['waiting',pending.length],['opened',opened],['skipped',done.length-opened]]) {
      const span=el('span');
      span.append(el('b','',String(num)),' '+t(k));
      $('summary').append(span);
    }
    $('clear').disabled=!hasWork();
    $('export').disabled=!current().length;
    $('reverse').disabled=pending.length<2;
    $('undo').disabled=!done.length;
    $('blank').hidden=ready;
    $('blank').classList.toggle('finished',finished);
    $('blankTitle').textContent=t(finished?'complete':source?'pick':'empty');
    $('blankHint').textContent=t(finished?'finished':source?'pickHint':'emptyHint');
    $('sample').hidden=!!source || finished;
    $('reading').hidden=!ready;
    $('lead').replaceChildren();
    $('queue').replaceChildren();
    const num=i=>String(i+done.length+1).padStart(2,'0');
    if(ready) {
      const top=el('div','order');
      top.append(el('span','number',num(0)),t('now'));
      $('lead').append(top,description(pending[0]));
      $('lead').querySelector('.address').tabIndex=0;
      label($('next'),t(retry?'retry':'open'));
      pending.slice(1).forEach((item,j)=>{
        const i=j+1,row=el('div','entry');
        row.append(el('span','number',num(i)),description(item));
        for(const [dir,offset] of [['up',-1],['down',1]]) {
          const btn=el('button','quiet '+dir);
          btn.title=t(dir)+' · '+num(i);
          btn.setAttribute('aria-label',btn.title);
          btn.append(icon(dir));
          btn.disabled=!pending[i+offset];
          btn.onclick=()=>{
            Queue.move(state,i,offset);
            changed();
            const target=$('queue').children[i+offset-1]?.querySelector('.'+dir);
            (target && !target.disabled?target:$('next')).focus();
          };
          row.append(btn);
        }
        $('queue').append(row);
      });
    }
    $('history').hidden=!done.length;
    $('historyLabel').textContent=t('history',{n:done.length});
    $('progress').replaceChildren();
    for(const {kind,item} of [...done].reverse()) {
      const row=el('div','entry');
      row.append(el('span','kind',t(kind).replace(/^条/,'')),description(item));
      $('progress').append(row);
    }
  }
  function changed() {
    retry=false;
    report(null);
    drawQueue();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $('lead').animate([{transform:'perspective(500px) rotateX(-18deg)',opacity:.6},{transform:'none',opacity:1}],{duration:270,easing:'ease-out'});
    }
  }
  function setLang(next,save) {
    lang=next==='zh-CN'?'zh-CN':'en';
    if(save) try {localStorage.setItem(key,lang);} catch {}
    draw();
  }
  $('en').onclick=()=>setLang('en',true);
  $('zh').onclick=()=>setLang('zh-CN',true);
  window.addEventListener('storage',e=>{if(e.key===key) setLang(e.newValue,false);});

  function stage(rows,base,type,preselect=true) {
    const data=Queue.review(rows,base,current());
    if(!data.items.length) {fail(data.duplicates && !data.invalid?'duplicate':'invalid');return;}
    if(type==='demo') {
      data.items.forEach(item=>examples.set(item,'sample'+rows.findIndex(row=>Queue.safe(row.url,base)===item.url)));
    }
    previous=null;
    source={...data,type,chosen:new Set(preselect?data.items.map(i=>i.url):[]),added:new Set()};
    $('domain').value='';
    report(type==='demo'?'sampleNote':null);
    draw();
    $('choices').scrollTop=0;
    $('domain').focus();
  }
  function review() {
    const base=$('base').value.trim();
    if(base && !Queue.safe(base)) return fail('badbase');
    try {stage(Queue.lines($('text').value),base,'reviewed');}
    catch {fail('limit');}
  }
  $('review').onclick=review;
  $('text').oninput=$('base').oninput=()=>{$('clear').disabled=!hasWork();report(null);};
  $('back').onclick=()=>{
    previous={source,domain:$('domain').value,scroll:$('choices').scrollTop};
    source=null;report(null);draw();$('text').focus();
  };
  $('resume').onclick=()=>{
    const saved=previous;
    source=saved.source; previous=null;
    report(null);draw();
    $('domain').value=saved.domain;draw();
    $('choices').scrollTop=saved.scroll;
    $('domain').focus();
  };
  $('domain').onchange=draw;
  $('all').onchange=()=>{
    for(const i of fresh()) {
      if($('all').checked) source.chosen.add(i.url);
      else source.chosen.delete(i.url);
    }
    draw();
  };
  $('add').onclick=()=>{
    const items=picked();
    if(current().length+items.length>Queue.MAX) return fail('limit');
    for(const i of items) {source.added.add(i.url);source.chosen.delete(i.url);}
    state.pending.push(...items);
    report('added',{n:items.length});
    draw();
    $('choices').scrollTop=0;
    $('next').focus({preventScroll:true});
  };
  $('sample').onclick=$('example').onclick=()=>{
    const links=[
      ['HTML','The structure of a web page'],
      ['https://web.dev/learn/css/','A closer look at stylesheets'],
      ['CSS/CSS_grid_layout','Laying out a grid'],
      ['https://web.dev/learn/accessibility/','Designing for every reader'],
      ['https://developer.chrome.com/docs/devtools/','Inside the browser toolbox'],
      ['https://web.dev/learn/performance/','Loading only what you need']
    ];
    // An inert local document exercises the same anchor reader as the extension.
    const demo=document.implementation.createHTMLDocument('LXTabSamara');
    for(const [url,title] of [...links,links[0],['mailto:example@example.org','Mail']]) {
      const link=demo.createElement('a');
      link.setAttribute('href',url);
      link.textContent=title;
      demo.body.append(link);
    }
    const {rows}=readAnchors(demo);
    stage(rows,'https://developer.mozilla.org/en-US/docs/Web/','demo');
  };
  $('reverse').onclick=()=>{state.pending.reverse();changed();};
  $('undo').onclick=()=>{Queue.undo(state);changed();};
  $('skip').onclick=()=>{Queue.advance(state,'skipped');changed();};
  $('next').onclick=async e=>{
    if(busy || e.detail>1 || !state.pending.length) return;
    const url=Queue.safe(state.pending[0].url);
    if(!url) return fail('invalid');
    lock(true);report('turn');
    try {
      if(ext) await chrome.tabs.create({url});
      else {
        // Detach the new blank tab before sending it to the chosen destination.
        const tab=window.open('about:blank','_blank');
        if(!tab) throw Error('blocked');
        tab.opener=null;
        tab.location.replace(url);
      }
      Queue.advance(state,'opened');
      changed();
    } catch {
      retry=true;
      fail(ext?'blockedExt':'blocked');
      drawQueue();
    } finally {lock(false);}
  };

  function reset() {
    state=empty();source=null;previous=null;retry=false;
    $('text').value=$('base').value=$('file').value='';
    $('history').open=false;
    $('all').checked=$('all').indeterminate=false;
    report(null);
    draw();
  }

  let pendingConfirmation=null;
  function dialog(title,steps,confirm,callback) {
    if($('modal').open) return;
    $('dialogTitle').textContent=t(title);
    $('dialogBody').replaceChildren();
    const symbols=['folder','switch','puzzle','link'];
    steps.forEach((step,i)=>{
      const line=el('p','step');
      if(steps.length>1) {
        const badge=el('span','badge',String(i+1));
        if(title==='install') badge.append(icon(symbols[i]));
        line.append(badge);
      }
      line.append(el('span','',t(step)));
      $('dialogBody').append(line);
    });
    $('cancel').textContent=t(confirm?'cancel':'ok');
    $('confirm').hidden=!confirm;
    if(confirm) $('confirm').textContent=t(confirm);
    pendingConfirmation=confirm ? callback : null;
    $('modal').showModal();
  }

  // Native close events are queued and can arrive during a later dialog.
  // Consume this action once, in the click that accepted it.
  function finishDialog(accepted) {
    const modal=$('modal');
    if(!modal.open) return;
    const action=accepted ? pendingConfirmation : null;
    pendingConfirmation=null;
    modal.close();
    action?.();
  }
  $('confirm').onclick=()=>finishDialog(true);
  $('cancel').onclick=()=>finishDialog(false);
  $('modal').oncancel=()=>{pendingConfirmation=null;};
  $('guide').onclick=()=>dialog('guide',['how1','how2','how3','how4']);
  $('install').onclick=()=>dialog('install',['step1','step2','step3','step4']);
  $('clear').onclick=()=>dialog('confirm',['confirmText'],'clear',()=>{
    reset();report('cleared');$('text').focus();
  });
  $('export').onclick=()=>{
    try {
      const a=el('a');
      a.download='LXTabSamara.json';
      a.href=URL.createObjectURL(new Blob([Queue.pack(state)],{type:'application/json'}));
      a.click();
      URL.revokeObjectURL(a.href);
      report('saved');
    } catch {fail('saveError');}
  };
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];
    $('file').value='';
    if(!file) return;
    lock(true);report('busy');
    try {
      if(file.size>4_000_000 || !/\.(txt|json)$/i.test(file.name)) throw Error('file');
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      const json=/\.json$/i.test(file.name);
      const restored=json?Queue.unpack(text):null;
      if(!json && (!text.trim() || !Queue.lines(text).length)) throw Error('input');
      const load=()=>{
        reset();
        if(json) {state=restored;report('loaded');draw();}
        else {$('text').value=text;$('clear').disabled=false;review();}
      };
      report(null);
      if(hasWork()) dialog('replace',['replaceText'],'replaceOK',load);
      else load();
    } catch {fail('badfile');}
    finally {lock(false);}
  };

  async function start() {
    draw();
    if(ext && location.hash) {
      const tabId=Number(location.hash.slice(1));
      history.replaceState(null,'',location.pathname);
      lock(true);report('busy');
      try {
        const [{result}]=await chrome.scripting.executeScript({target:{tabId},func:readAnchors});
        if(!result) fail('denied');
        else if(result.overflow) fail('limit');
        else if(!result.rows.length) fail('none');
        else stage(result.rows,result.base,result.selected?'highlight':'page',result.selected);
      } catch(e) {fail(e.message==='limit'?'limit':'denied');}
      finally {lock(false);}
    }
    document.body.dataset.ready='true';
  }
  start();
})();
