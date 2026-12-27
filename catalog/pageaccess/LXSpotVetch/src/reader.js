(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const icons={
    plugin:'M4 4h6V3a2 2 0 0 1 4 0v1h6v6h1a2 2 0 0 1 0 4h-1v6h-6v-1a2 2 0 0 0-4 0v1H4v-6h1a2 2 0 0 0 0-4H4Z',
    reset:'M3 4v6h6M3 10a9 9 0 1 1 .5 6',
    text:'M6 4h12a2 2 0 0 1 2 2v14H4V6a2 2 0 0 1 2-2M8 9h8M8 13h8M8 17h4',
    bookmark:'M6 3h12v18l-6-4-6 4Z',
    plus:'M4 12h16M12 4v16',
    picture:'M3 4h18v16H3ZM3 17l5-6 4 4 3-3 6 6M16 8h.1',
    up:'M12 20V4m-7 7 7-7 7 7',
    return:'M4 10h10a6 6 0 0 1 0 12h-4M4 10l6-6m-6 6 6 6',
    play:'M6 4v16l13-8Z', pause:'M8 5v14m8-14v14',stop:'M5 5h14v14H5Z',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    folder:'M2 5h8l2 3h10v12H2Z',window:'M2 4h20v16H2ZM2 9h20M6 6.5h.2',
    check:'M4 13l5 5L20 6'
  };
  const icon=key=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>';
  const api=window.SpotVetch,feed=$('feed'),key='LXSpotVetch.language';
  let language='en', volatile=false, sample=true, serial=0, control, state={mode:'off',count:0};
  try { language=api.language(localStorage.getItem(key)); } catch { volatile=true; }
  const t=(name,n)=>translations[language][name].replace('{n}',n);
  function label(el,value) {
    el.textContent=value;
    if (el.dataset.icon) el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
  }
  function fillRow(button) {
    const item=button.item;
    const arrival=item.type==='update';
    const pos=item.i;
    const heading=item.type==='line'?t('myLine',pos+1):arrival?t('u'+(pos%4+1)):t('a'+(pos+1));
    button.titleText=heading;
    const meta=button.querySelector('.section');
    meta.textContent=item.type==='line'?heading:arrival?t('incoming',pos+1):t('s'+(pos+1));
    if(item.type!=='line') button.querySelector('.head').textContent=heading;
    if(item.type==='example') button.querySelector('.summary').textContent=t('b'+(pos+1));
  }
  function row(type,i,text) {
    const button=document.createElement('button');
    button.className='entry';
    button.item={type,i};
    const isText=type==='line';
    const art=isText?'':landscape(i+(type==='update'?3:0)).replace('<svg ','<svg class="print" ');
    const time=type==='example'?'<time>'+String(9-Math.floor(i/4)).padStart(2,'0')+':'+[45,30,15,'00'][i%4]+'</time>':'';
    button.innerHTML=art+'<span class="copy"><span class="meta"><span class="section"></span>'+time+
      '<span class="stamp"></span></span>'+(isText?'<span class="user"></span>':'<span class="head"></span>')+
      (type==='example'?'<span class="summary"></span>':'')+'</span>';
    if(isText) button.querySelector('.user').textContent=text;
    if(type==='update') button.classList.add('new');
    fillRow(button);
    button.addEventListener('click',()=>choose(button));
    return button;
  }
  function picture(){
    let el=state.node?.previousElementSibling;
    while(el && !el.querySelector('.print')) el=el.previousElementSibling;
    return el;
  }
  function report(s) {
    state=s;
    const mode=s.mode;
    document.body.dataset.state=mode;
    $('source').textContent=t(sample?'sampleFeed':'mine');
    $('total').textContent=t(feed.childElementCount===1?'entry':'entries',feed.childElementCount);
    $('mode').textContent=t(mode);
    $('current').textContent=s.node?.titleText||'';
    $('saved').textContent=s.node?Math.round(s.saved)+' px':'—';
    $('count').textContent=String(s.count);
    $('tip').textContent=t(mode+'Help');
    $('pause').hidden=mode!=='held';
    $('resume').hidden=mode!=='paused';
    $('stop').hidden=mode==='off';
    $('jump').hidden=!s.first || mode==='visiting';
    $('back').hidden=mode!=='visiting';
    $('insert').disabled=mode==='off'||mode==='lost';
    const image=picture();
    $('grow').hidden=!image || mode==='visiting';
    label($('grow'),t(image?.classList.contains('large')?'shrink':'grow'));
    for(const el of feed.children) {
      const selected=el===s.node;
      el.setAttribute('aria-pressed',String(selected));
      const stamp=el.querySelector('.stamp');
      const name=selected?'here':el.classList.contains('new')?'fresh':null;
      const value=name?t(name):'';
      if (stamp.textContent!==value)
        stamp.innerHTML=name?icon(selected?'bookmark':'up')+value:'';
    }
  }
  function choose(el) {
    control?.stop();
    feed.querySelectorAll('.new').forEach(b=>b.classList.remove('new'));
    report({mode:'held',count:0,node:el,saved:0});
    control=api.watch(el,report,feed);
  }
  function load(lines) {
    control?.stop();
    serial=0;
    sample=!lines;
    feed.classList.toggle('local',!sample);
    feed.replaceChildren(...(sample?Array.from({length:9},(_,i)=>row('example',i)):lines.map((line,i)=>row('line',i,line))));
    feed.scrollTop=0;
    choose(feed.children[1] && feed.firstElementChild.offsetHeight<feed.clientHeight*.75?feed.children[1]:feed.firstElementChild);
  }
  function translate() {
    document.documentElement.lang=language;
    document.title='LXSpotVetch · '+t('title');
    $('en').setAttribute('aria-pressed',String(language==='en'));
    $('zh').setAttribute('aria-pressed',String(language==='zh-CN'));
    document.querySelectorAll('[data-t]').forEach(el=>label(el,t(el.dataset.t)));
    label($('privacy'),t(volatile?'volatile':'local'));
    for(const el of feed.children) fillRow(el);
    if(feed.children.length) report(state);
  }
  function switchTo(l) {
    const spot=state.mode==='held'?state.node:Array.from(feed.children).find(el=>el.getBoundingClientRect().bottom>feed.getBoundingClientRect().top);
    const old=spot?.getBoundingClientRect().top-feed.getBoundingClientRect().top;
    language=l;
    try { localStorage.setItem(key,l); } catch { volatile=true; }
    translate();
    if(spot) feed.scrollTop+=spot.getBoundingClientRect().top-feed.getBoundingClientRect().top-old;
  }
  $('en').onclick=()=>switchTo('en');
  $('zh').onclick=()=>switchTo('zh-CN');
  $('insert').onclick=()=>{feed.prepend(row('update',serial++)); report(state)};
  $('grow').onclick=()=>{picture()?.classList.toggle('large'); report(state)};
  let visited=[];
  $('jump').onclick=()=>{visited=Array.from(feed.querySelectorAll('.new')); control.jump(); $('back').focus({preventScroll:true})};
  $('back').onclick=()=>{
    visited.forEach(el=>el.classList.remove('new'));
    visited=[];
    control.back();
    $('insert').focus({preventScroll:true});
  };
  $('pause').onclick=()=>{control.pause();$('resume').focus({preventScroll:true})};
  $('resume').onclick=()=>{control.resume();$('pause').focus({preventScroll:true})};
  $('stop').onclick=()=>{
    control.stop();
    report({mode:'off',count:0});
    feed.focus({preventScroll:true});
  };
  $('paste').onclick=()=>{ $('error').textContent=''; $('writer').showModal(); };
  $('apply').onclick=()=>{
    let rows;
    try { rows=api.lines($('input').value); }
    catch(err) { $('error').textContent=t(err.message); $('input').focus(); return; }
    $('writer').close();
    load(rows);
  };
  $('sample').onclick=()=>{ if(sample) load(); else $('reset').showModal() };
  $('confirm').onclick=()=>{ $('reset').close(); load() };
  $('install').onclick=()=>$('guide').showModal();
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  translate();
  load();
})();
