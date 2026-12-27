'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const api=topicTools();
  const popup=document.body.classList.contains('popup');
  const pref='LXTagFennelflower.language';
  const icons={
    install:'M5 4h5a2 2 0 1 1 4 0h5v5a2 2 0 1 1 0 4v6h-5a2 2 0 0 0-4 0H5v-6a2 2 0 0 0 0-4Z',
    help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2.25Q12 12 12 14M12 17h.1',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    plus:'M12 4v16M4 12h16', save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7', refresh:'M4 4v6h6M4 10a8 8 0 0 1 15-2M20 20v-6h-6M20 14a8 8 0 0 1-15 2',
    trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    list:'M3 5h2M9 5h12M3 12h2M9 12h12M3 19h2M9 19h12',
    pointer:'M5 3l15 10-7 1-4 6Z', lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    file:'M3 5h7l2 3h9v11H3z', close:'M6 6l12 12M18 6 6 18',
    read:'M5 19 19 5M6 5h13v13', locate:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v6M12 16v6M2 12h6M16 12h6',
    checkbox:'M4 12l5 5 11-11', back:'M15 5l-7 7 7 7', next:'M9 5l7 7-7 7'
  };
  function icon(name){
    const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'), p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    p.setAttribute('d',icons[name]);svg.append(p);return svg;
  }
  const el=(tag,text='',cls='')=>{
    const n=document.createElement(tag); if(cls)n.className=cls;
    n.textContent=text; return n;
  };
  const btn=(label,action,cls)=>{
    const b=el('button',label,cls); b.onclick=action;return b;
  };
  function name(b,label){b.setAttribute('aria-label',label);b.title=label}
  const press=(b,on)=>b.setAttribute('aria-pressed',String(on));
  const valid=l=>l==='zh-CN'?l:'en';
  let lang='en', blocked=false;
  try{lang=valid(localStorage.getItem(pref))}catch{blocked=true}
  const t=(k,args={})=>messages[lang][k].replace(/\{(\w+)\}/g,(_,field)=>args[field]);
  let data=api.index([]), source=popup?'page':'sample', personal='', chosen=[], mode='all';
  let ranking=false, status='', statusArgs={}, editingError='', hitPage=0, tagPage=0, pairPage=0, busy=false;
  const label=k=>'#'+data.names.get(k).label;
  const tags=()=>$('search').value.trim().replace(/^[#＃]/,'');
  function signal(k='',args={}){
    status=k;statusArgs=args;
    $('notice').dataset.status=k;$('notice').textContent=k?t(k,args):'';
  }
  function updateLanguage(next,save=false){
    lang=valid(next);
    if(save)try{localStorage.setItem(pref,lang);blocked=false}catch{blocked=true}
    document.documentElement.lang=lang;
    document.title=t('title')+' · LXTagFennelflower';
    for(const node of document.querySelectorAll('[data-i],[data-icon]')){
      node.textContent=node.dataset.i?t(node.dataset.i):'';
      if(node.dataset.icon) node.prepend(icon(node.dataset.icon));
    }
    for(const b of ['en','zh','editEn','editZh'])press($(b),$(b).lang===lang);
    $('storage').textContent=blocked?t('persist'):'';
    $('search').placeholder=t('search');name($('search'),t('search'));name($('reset'),t('reset'));
    $('error').textContent=editingError?t(editingError):'';
    signal(status,statusArgs);
    render();
  }
  for(const [id,language] of [['en','en'],['zh','zh-CN']]){
    $(id).onclick=()=>updateLanguage(language,true);
    const b=btn($(id).textContent,$(id).onclick);
    b.lang=language;b.id=id==='en'?'editEn':'editZh';$('editLang').append(b);
  }
  window.addEventListener('storage',e=>{if(e.key===pref)updateLanguage(e.newValue)});
  function changeFilter(keys,nextMode=mode){
    chosen=keys;mode=nextMode;hitPage=0;
    if(status==='located')signal();
    render();
  }
  function toggle(k){changeFilter(chosen.includes(k)?chosen.filter(x=>x!==k):chosen.concat(k))}
  function paginate(parent,items,page,limit,go,add){
    parent.replaceChildren();
    for(const item of items.slice(page*limit,(page+1)*limit))add(item);
    const pages=Math.ceil(items.length/limit);
    if(pages<=1)return;
    const bar=el('div','','pagination');
    for(const dir of [-1,1]){
      const key=dir===-1?'back':'next';
      const b=btn('',()=>{go(page+dir);parent.scrollTop=0;parent.querySelector('button')?.focus()});
      b.append(icon(key));name(b,t(key));b.disabled=page+dir<0 || page+dir>=pages;
      bar.append(b);
      if(dir===-1)bar.append(el('span',t('part',{i:page+1,n:pages})));
    }
    parent.append(bar);
  }
  function drawTags(){
    const q=api.keyOf(tags()), list=data.tags.filter(item=>item.key.includes(q));
    $('topicCount').textContent=data.tags.length;
    paginate($('tags'),list,tagPage,40,p=>{tagPage=p;drawTags()},item=>{
      const b=btn('',()=>toggle(item.key),'topic');
      b.dataset.key=item.key;
      const box=el('span','','box');
      if(chosen.includes(item.key))box.append(icon('checkbox'));
      b.append(box,el('span',label(item.key),'topicName'),el('strong',item.n));
      press(b,chosen.includes(item.key));name(b,t('freq',{a:label(item.key),n:item.n}));
      $('tags').append(b);
    });
    if(!list.length)$('tags').append(el('p',t('noSearch')));
  }
  function selected(a,b){
    return mode==='all' && chosen.length===(a===b?1:2) && chosen.includes(a) && chosen.includes(b);
  }
  function pick(a,b){
    const keys=a===b?[a]:[a,b];
    changeFilter(selected(a,b)?[]:keys,'all');
  }
  function drawGrid(){
    const list=data.tags.slice(0,popup?6:7);
    const grid=$('matrix');grid.replaceChildren();
    if(!list.length)return;
    $('range').textContent=t('range',{n:list.length});
    const table=el('table');
    table.setAttribute('aria-label',t('matrix'));
    const header=table.createTHead().insertRow();
    header.append(el('td'));
    const letter=i=>String.fromCharCode(65+i);
    list.forEach(({key},i)=>{
      const th=el('th',letter(i));th.scope='col';name(th,label(key));header.append(th);
    });
    const body=table.createTBody();
    const max=data.pairs[0]?.n||1;
    list.forEach(({key:a},i)=>{
      const tr=body.insertRow(), th=el('th');th.scope='row';
      const row=btn('',()=>toggle(a),'rowLabel');row.dataset.row=a;
      row.append(el('b',letter(i)),el('span',label(a)));name(row,label(a));press(row,chosen.includes(a));
      th.append(row);tr.append(th);
      for(const {key:b} of list){
        const n=api.count(data,a,b);
        const cell=btn(String(n),()=>pick(a,b),'cell');
        if(a!==b)cell.dataset.b=b;
        cell.dataset.pos=i+'-'+list.findIndex(x=>x.key===b);
        cell.dataset.tone=a===b?'self':String(Math.ceil(n*4/max));
        cell.disabled=n===0;
        name(cell,t(a===b?'freq':'pairLabel',{a:label(a),b:label(b),n}));
        press(cell,selected(a,b));tr.insertCell().append(cell);
      }
    });
    grid.append(table);
  }
  function drawPairs(){
    paginate($('pairs'),data.pairs,pairPage,30,p=>{pairPage=p;drawPairs()},({a,b,n})=>{
      const row=btn('',()=>pick(a,b),'pair');
      row.dataset.pair=a+':'+b;
      const bar=el('meter');
      bar.max=data.pairs[0].n;bar.value=n;bar.setAttribute('aria-hidden','true');
      row.append(el('span',label(a)+'  +  '+label(b)),bar,el('strong',n));
      press(row,selected(a,b)); name(row,t('pairLabel',{a:label(a),b:label(b),n}));
      $('pairs').append(row);
    });
    if(!data.pairs.length)$('pairs').append(el('p',t('noPairs')));
  }
  function drawHits(){
    const posts=api.match(data,chosen,mode);
    $('hitCount').textContent=posts.length;
    $('countLive').textContent=t('summary',{n:posts.length});
    press($('all'),mode==='all');press($('any'),mode==='any');
    $('chosen').replaceChildren();
    $('chosen').hidden=!chosen.length;
    for(const key of chosen){
      const b=btn(label(key),()=>toggle(key),'chip');
      b.append(icon('close'));b.dataset.chip=key;press(b,true);$('chosen').append(b);
    }
    $('reset').disabled=!chosen.length&&!tags()&&mode==='all';
    paginate($('hits'),posts,hitPage,25,p=>{hitPage=p;drawHits()},post=>{
      const entry=el('article','','post'), head=el('div','','spread');
      const pos=t('post',{n:String(post.id).padStart(2,'0')});
      const open=btn('',()=>show(post),'open');
      open.append(icon(popup?'locate':'read')); name(open,t(popup?'locate':'read')+' · '+pos);
      head.append(el('strong',pos),open);
      // Keep source text intact. Show its trailing tag run as controls only.
      const words=post.excerpt.slice(0,350).trim().split(/\s+/u);
      while(words.length && /^[#＃]/u.test(words.at(-1)) && post.keys.includes(api.keyOf(words.at(-1).slice(1))))words.pop();
      const line=el('p',words.join(' '));line.dir='auto';line.hidden=!words.length;
      const links=el('div','','postTopics');
      for(const k of post.keys){
        const b=btn(label(k),()=>toggle(k));b.dataset.topic=post.id+':'+k;
        press(b,chosen.includes(k));links.append(b);
      }
      entry.append(head,line,links);$('hits').append(entry);
    });
    if(!posts.length)$('hits').append(el('p',t('noHits')));
  }
  function render(){
    const focused=document.activeElement, key=['key','pos','row','pair','topic','chip'].find(k=>focused?.dataset[k]);
    const parts=['hits','tags','pairs','chosen'];
    const scroll=parts.map(id=>$(id).scrollTop);
    $('source').textContent=t(source);
    $('meta').textContent=t('meta',{n:data.total,t:data.tags.length,p:data.pairs.length});
    $('save').disabled=!data.posts.length||busy;
    $('wipe').disabled=!data.posts.length||busy;
    $('refresh').disabled=busy;
    $('work').hidden=!data.posts.length;
    $('grid').hidden=ranking;$('pairs').hidden=!ranking;
    press($('gridTab'),!ranking);press($('pairTab'),ranking);
    drawTags();drawGrid();drawPairs();drawHits();
    if(key){
      const node=Array.from(document.querySelectorAll('[data-'+key+']')).find(x=>x.dataset[key]===focused.dataset[key]);
      (node||$('search')).focus({preventScroll:true});
    }
    parts.forEach((id,i)=>{$(id).scrollTop=scroll[i]});
  }
  function setSource(next,kind,raw=''){
    data=next;source=kind;personal=raw;chosen=[];mode='all';ranking=false;
    $('search').value='';tagPage=hitPage=pairPage=0;
    signal();render();
    for(const id of ['hits','tags','pairs'])$(id).scrollTop=0;
  }
  function info(title,...nodes){
    $('infoTitle').textContent=title;$('bodyText').replaceChildren(...nodes);$('info').showModal();
  }
  async function show(post){
    if(!popup){
      const text=el('p',post.excerpt,'full');text.dir='auto';
      info(t('post',{n:post.id}),text);return;
    }
    try{
      const result=await scanPage(post.ref);
      signal(result?.ok?'located':'stale',{n:post.id});
    }catch{signal('stale')}
  }
  $('help').onclick=()=>info(t('help'),...[...(popup?['scope']:['intro']),'matrixInfo','rules','syntax','privacy'].map(k=>el('p',t(k))));
  $('guide').onclick=()=>{
    const steps=el('ol');
    ['unpack','manage','load','invoke'].forEach((step,i)=>{
      const item=el('li');item.append(icon(['file','grid','plus','pointer'][i]),el('span',t(step)));steps.append(item);
    });
    info(t('guide'),steps,el('p',t('scope')));
  };
  $('close').onclick=()=>$('info').close();
  $('search').oninput=()=>{tagPage=0;drawTags();$('tags').scrollTop=0;$('reset').disabled=false};
  $('reset').onclick=()=>{$('search').value='';tagPage=0;changeFilter([],'all');$('search').focus()};
  $('gridTab').onclick=()=>{ranking=false;render()};
  $('pairTab').onclick=()=>{ranking=true;render()};
  for(const k of ['any','all'])$(k).onclick=()=>changeFilter(chosen,k);
  $('wipe').onclick=()=>{
    if(personal&&!confirm(t('discard')))return;
    setSource(api.index([]),popup?'page':'personal');
    signal(popup?'cleared':'empty');
  };
  $('save').onclick=()=>{
    const file=new Blob([JSON.stringify(api.stats(data),null,2)+'\n'],{type:'application/json'});
    const link=el('a');link.href=URL.createObjectURL(file);link.download='hashtag-counts.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000);
  };
  function error(k=''){editingError=k;$('error').textContent=k?t(k):''}
  $('sample').onclick=()=>{
    if(!personal||confirm(t('replace')))setSource(api.index(examples),'sample');
  };
  $('import').onclick=()=>{
    $('raw').value=personal;error();$('editor').showModal();$('raw').focus();
  };
  $('editor').onclose=()=>{$('raw').value='';$('file').value='';error()};
  $('cancel').onclick=()=>$('editor').close();
  $('choose').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];$('file').value='';
    if(!file)return;
    if(file.size>2000000){error('unreadable');return}
    const before=$('raw').value;
    try{
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(text.includes('\0'))throw Error();
      if(!$('editor').open||$('raw').value!==before)return;
      if(before&&!confirm(t('replace')))return;
      $('raw').value=text; error();
    }catch{error('unreadable')}
  };
  $('apply').onclick=()=>{
    const raw=$('raw').value;
    try{
      const next=api.index(api.lines(raw));
      if(!next.posts.length){error('noTags');return}
      if(personal && personal!==raw && !confirm(t('replace')))return;
      setSource(next,'personal',raw);$('editor').close();
    }catch{error('limit')}
  };
  async function scan(){
    if(busy)return;
    busy=true;delete document.body.dataset.ready;
    setSource(api.index([]),'page');signal('busy');
    try{
      const result=await scanPage();
      if(!result||result.error){signal(result?.error||'denied');return}
      setSource(api.index(result.rows),result.selection?'selection':'page');
      if(!data.posts.length)signal('missing');
    }catch(e){signal(e.message==='limit'?'limit':'denied')}
    finally{busy=false;render();document.body.dataset.ready='true'}
  }
  $('refresh').onclick=scan;
  updateLanguage(lang);
  if(popup)scan();else $('sample').click();
})();
