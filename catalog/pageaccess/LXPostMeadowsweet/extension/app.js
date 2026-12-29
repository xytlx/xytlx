'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const web = document.body.classList.contains('web');
  const fields = Object.keys(Meadow.query());
  const create = (tag, text, className) => {
    const el=document.createElement(tag);
    if (text!==undefined) el.textContent=text;
    if (className) el.className=className;
    return el;
  };
  let volatile=false;
  function read(key){
    try {return localStorage.getItem('meadow.'+key)}
    catch {volatile=true;return null}
  }
  function store(key,value){
    try {localStorage.setItem('meadow.'+key,value)}
    catch {volatile=true}
    $('memory').textContent=volatile?t('memory'):'';
  }
  let lang=read('lang')==='zh-CN'?'zh-CN':'en';
  const t = key => messages[lang][key];
  let saved=[];
  try{
    const data=JSON.parse(read('saved')||'[]');
    if(Array.isArray(data)) saved=data.slice(0,30).map(Meadow.query);
  }catch{volatile=true}
  let posts=web?discussion:[], matches=[], limit=40, current=0, source=web?'sample':'page';
  let tabId, documentId, noticeKey='', busy=false, scanned=false;
  const query=()=>Meadow.query(Object.fromEntries(fields.map(k=>[k,k==='images'?$(k).checked:$(k).value])));
  function preview(q){
    const {yes,no}=Meadow.terms(q);
    const literal=s=>/[\s,，"]/.test(s)?JSON.stringify(s):s;
    return [...yes.map(literal),...no.map(w=>'-'+literal(w)),
      q.author && t('author')+' = '+literal(q.author),q.from && '≥ '+q.from,
      q.to && '≤ '+q.to,q.images&&t('images')].filter(Boolean).join('  ·  ')||t('all');
  }
  function notice(key=''){
    noticeKey=key;
    document.body.dataset.notice=key;
    $('notice').textContent=key?t(key):'';
  }
  function translate(root=document){
    root.querySelectorAll('[data-i]').forEach(el=>el.textContent=t(el.dataset.i));
    root.querySelectorAll('[data-label]').forEach(el=>{
      el.setAttribute('aria-label',t(el.dataset.label));
      if(el.tagName==='BUTTON') el.title=t(el.dataset.label);
    });
    root.querySelectorAll('[data-hint]').forEach(el=>el.placeholder=t(el.dataset.hint));
  }
  function setLanguage(value){
    lang=value;
    document.documentElement.lang=lang;
    document.title=t('title')+' · LXPostMeadowsweet';
    translate();
    $('en').setAttribute('aria-pressed',String(lang==='en'));
    $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
    $('memory').textContent=volatile?t('memory'):'';
    notice(noticeKey);
    render();
  }
  function highlight(parent,text,terms){
    const shown=text.slice(0,850);
    if(!terms.length) parent.textContent=shown;
    else{
      const patterns=terms.map(x=>x.replace(/[.*+?^$()|[\]\\]/g,'\\$&'));
      const exp=new RegExp(patterns.join('|'),'giu');
      let offset=0;
      for(const m of shown.matchAll(exp)){
        parent.append(shown.slice(offset,m.index),create('mark',m[0]));
        offset=m.index+m[0].length;
      }
      parent.append(shown.slice(offset));
    }
    if(text.length>shown.length)parent.append('… ',create('small',t('truncated')));
  }
  function picture(art){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
    const bounds=['','397 0 318 198','208 64 256 158','492 96 183 114','110 0 338 210'];
    svg.setAttribute('viewBox',bounds[art]);
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('preserveAspectRatio','xMidYMid slice');
    use.setAttribute('href','#bay');
    svg.append(use);
    svg.setAttribute('class','photo art'+art);
    return svg;
  }
  function row(p,i,terms){
    const node=$('post').content.firstElementChild.cloneNode(true);
    translate(node);
    const av=node.querySelector('.avatar');
    av.textContent=p.author.replace(/^@/,'').split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase()||'#';
    av.dataset.tint=String(Array.from(p.author).reduce((v,c)=>v+c.codePointAt(0),0)%5);
    node.querySelector('b').textContent=p.author||t('unknown');
    const stamp=node.querySelector('time');
    if(Meadow.date(p.date)){
      stamp.dateTime=p.date;
      stamp.textContent=new Intl.DateTimeFormat(lang,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(p.date));
    }else stamp.textContent=t('undated');
    node.querySelector('.tag').hidden=!p.image;
    highlight(node.querySelector('p'),p.text,terms);
    const btn=node.querySelector('.view');
    if(p.art)node.insertBefore(picture(p.art),btn);
    btn.setAttribute('aria-label',t(web?'open':'jump')+' · '+(i+1));
    btn.title=t(web?'open':'jump');
    btn.onclick=()=>web?showOriginal(i):access(p);
    return node;
  }
  function render(){
    const q=query(), list=$('results');
    $('source').textContent=t(source);
    $('clear').hidden=!q.words;
    $('preview').textContent=preview(q);
    $('badge').hidden=!saved.length;
    $('badge').textContent=saved.length;
    $('error').textContent='';
    let error;
    try{matches=Meadow.search(posts,q)}
    catch(e){matches=[];error=e.message;$('error').textContent='⚠ '+t(error)}
    const order=$('order').value;
    if(order!=='source')matches.sort((a,b)=>{
      if(!a.date||!b.date) return Number(!a.date)-Number(!b.date);
      return (order==='oldest'?1:-1)*a.date.localeCompare(b.date);
    });
    $('count').textContent=t('count').replace('{matched}',matches.length).replace('{total}',posts.length);
    list.replaceChildren();
    $('more').hidden=matches.length<=limit;
    $('save').disabled=Boolean(error)||!Object.values(q).some(v=>typeof v==='string'?v.trim():v);
    if(!web)$('scan').querySelector('span').textContent=t(scanned?'again':'scan');
    if(error)return;
    if(!matches.length){
      const empty=create('div',undefined,'blank');
      if(posts.length){
        const undo=create('button',t('reset'),'outline');
        undo.onclick=()=>{apply({});$('words').focus()};
        empty.append(create('h3',t('nothing')),create('p',t('broaden')),undo);
      }else empty.append(create('p',t(scanned?'noPosts':'scanHint')));
      list.append(empty);
      return;
    }
    const {yes}=Meadow.terms(q);
    const fragment=document.createDocumentFragment();
    matches.slice(0,limit).forEach((p,i)=>fragment.append(row(p,i,yes)));
    list.append(fragment);
  }
  function refresh(){
    limit=40;
    notice();
    render();
  }
  function apply(data){
    const q=Meadow.query(data);
    for(const k of fields) if(k==='images') $(k).checked=q[k]; else $(k).value=q[k];
    refresh();
  }
  function changeSaved(){
    store('saved',JSON.stringify(saved));
    render();
  }
  function library(){
    const list=$('entries');list.replaceChildren();
    if(!saved.length)list.append(create('p',t('none')));
    saved.forEach((q,i)=>{
      const line=create('div',undefined,'entry');
      const choose=create('button',t('apply'),'apply outline');
      const drop=create('button',t('remove'),'remove quiet');
      choose.onclick=()=>{$('library').close();apply(q);$('words').focus()};
      drop.onclick=()=>{
        saved.splice(i,1);changeSaved();library();notice('removed');
        ($('entries').querySelector('.remove')||$('library').querySelector('.close')).focus();
      };
      line.append(create('span',preview(q)),choose,drop);
      list.append(line);
    });
    if(!$('library').open)$('library').showModal();
  }
  function showOriginal(i){
    current=i;
    const p=matches[i];
    $('original').textContent=p.raw;
    $('art').replaceChildren();
    if(p.art)$('art').append(picture(p.art));
    $('pos').textContent=(i+1)+' / '+matches.length;
    $('prev').disabled=i===0;
    $('next').disabled=i===matches.length-1;
    if(!$('reader').open)$('reader').showModal();
    $('reader').scrollTop=0;
  }
  function lock(state){
    busy=state;
    document.body.setAttribute('aria-busy',String(state));
    $(web?'import':'scan').disabled=state;
  }
  async function access(post){
    if(busy)return;
    lock(true);
    notice(post?'':'scanning');
    try {
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      if(post&&tab.id!==tabId){notice('stale');return}
      const target=post?{tabId,documentIds:[documentId]}:{tabId:tab.id};
      const [injection]=await chrome.scripting.executeScript({target,func:inspectPosts,args:[post||null]});
      const result=injection.result;
      if(result.issue){
        if(!post){posts=[];scanned=false;render()}
        notice(result.issue);return;
      }
      if(post){notice(result.jumped?'jumped':'stale');return}
      tabId=tab.id;documentId=injection.documentId;posts=result.posts;
      scanned=true;refresh();
    }catch{
      if(!post){posts=[];scanned=false;render()}
      notice(post?'stale':'restricted');
    }finally{lock(false)}
  }
  function desktop(){
    const editor=$('editor');
    $('paste').onclick=()=>{
      $('problem').textContent='';
      editor.showModal();$('input').focus();
    };
    $('import').onclick=async()=>{
      if(busy)return;
      lock(true);
      const draft=$('input').value;
      $('input').readOnly=true;
      $('paste').disabled=true;
      $('problem').textContent=t('busy');
      await new Promise(done=>setTimeout(done,35));
      try{
        if(!editor.open)return;
        const parsed=Meadow.parse(draft);
        posts=parsed;source='pasted';$('order').value='source';apply({});
        editor.close();$('words').focus();
      }catch(e){$('problem').textContent='⚠ '+t(e.message);$('input').focus()}
      finally{
        $('input').readOnly=false;
        $('paste').disabled=false;
        lock(false);
      }
    };
    $('prev').onclick=()=>showOriginal(current-1);
    $('next').onclick=()=>showOriginal(current+1);
    const palette=$('palette');
    const controls=['words','paste','author','from','to','phrase','exclude','images','order','reset','save','saved','help','en','zh'];
    function options(){
      const list=$('options');
      list.replaceChildren();
      for(const key of controls){
        const label=key==='en'||key==='zh'?$(key).textContent:t(key);
        if(!label.toLowerCase().includes($('command').value.toLowerCase())||$(key).disabled)continue;
        const action=create('button',label,'quiet');
        action.onclick=()=>{palette.close();$(key).focus()};
        list.append(action);
      }
      if(!list.childElementCount)list.append(create('p',t('noAction')));
    }
    $('actions').onclick=()=>{$('command').value='';options();palette.showModal();$('command').focus()};
    document.addEventListener('keydown',e=>{
      if(e.altKey&&(e.code==='Slash'||e.key==='/')&&!document.querySelector('dialog[open]')){
        e.preventDefault();$('actions').click();
      }
    });
    $('command').oninput=options;
    $('command').onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing)$('options').querySelector('button')?.click();
    };
  }
  for(const k of fields)$(k).addEventListener('input',refresh);
  $('order').onchange=refresh;
  $('clear').onclick=()=>{$('words').value='';refresh();$('words').focus()};
  $('reset').onclick=()=>apply({});
  $('more').onclick=()=>{
    const first=limit;limit+=40;render();
    $('results').children[first]?.querySelector('.view').focus();
  };
  $('save').onclick=()=>{
    const q=query();
    if(saved.some(x=>JSON.stringify(x)===JSON.stringify(q))){notice('duplicate');return}
    if(saved.length>=30){notice('full');return}
    saved.unshift(q);changeSaved();notice(volatile?'':'okay');
  };
  $('saved').onclick=library;
  $('help').onclick=()=>$('tips').showModal();
  document.querySelectorAll('.close').forEach(el=>el.onclick=()=>el.closest('dialog').close());
  for(const id of ['en','zh'])$(id).onclick=()=>{
    setLanguage(id==='zh'?'zh-CN':'en');store('lang',lang);
  };
  if(web)desktop();
  else $('scan').onclick=()=>access(null);
  setLanguage(lang);
  document.body.dataset.ready='yes';
})();
