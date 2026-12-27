(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const key='LXAltBracken.lang', core=globalThis.AltBracken;
  let lang='en', data=[], sample=true, filter='allImages', opened=new Set(), problem='', busy=false;
  try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
  const t=(k,args={})=>AltWords[lang][k].replace(/\{(\w+)\}/g,(_,v)=>args[v]);
  const shapes={
    add:'M12 5v14M5 12h14',box:'M4 4h6a3 3 0 1 1 5 0h5v7a3 3 0 1 0 0 5v4H4v-5a3 3 0 1 0 0-6Z',
    lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
    info:'M12 3a9 9 0 1 0 .01 0M12 11v5M12 7v.6',
    fold:'M3 6h18M6 12h12M9 18h6',reload:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
    allImages:'M3 4h18v16H3ZM4 17l5-6 4 4 3-3 5 6M15 8h1',
    text:'M12 3a9 9 0 1 0 .01 0M8 12l3 3 5-6',empty:'M12 3a9 9 0 1 0 .01 0M8 12h8',
    missing:'M12 3l10 17H2ZM12 9v4M12 16v.5',unknown:'M12 3a9 9 0 1 0 .01 0M9 10a3 3 0 1 1 4 3l-1 1M12 17v.1',
    decor:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
    folder:'M3 5h6l3 3h9v12H3Z',toggle:'M7 6h10a6 6 0 1 1 0 12H7A6 6 0 0 1 7 6M16 9a3 3 0 1 0 .01 0',
    tap:'M5 4l15 7-6 2 4 6-3 2-4-6-4 4Z'
  };
  function node(tag,cls='',text=''){
    const e=document.createElement(tag);
    e.className=cls;e.textContent=text;return e;
  }
  function icon(k){
    const i=node('i');
    i.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+shapes[k]+'"/></svg>';
    return i;
  }
  document.querySelectorAll('[data-i]').forEach(i=>i.replaceWith(icon(i.dataset.i)));
  const samples=[
    {alt:'Morning light falls across a still lake, with dark pines on the near shore.'},
    {},
    {'aria-label':'A red-roofed cabin by the water','aria-description':'A flock of birds passes above the treetops at sunset.'},
    {alt:''},{'aria-labelledby':'unavailable'},{alt:'',role:'presentation'}
  ];
  function reset(entries,example){
    sample=example;data=entries;filter='allImages';opened.clear();$('mode').value='off';draw();
  }
  function useSample(){reset(core.list(samples),true)}
  function updateLanguage(next,save){
    lang=next==='zh-CN'?'zh-CN':'en';
    if(save)try{localStorage.setItem(key,lang)}catch{}
    document.documentElement.lang=lang;
    document.title='LXAltBracken · '+t('title');
    $('zh').setAttribute('aria-pressed',String(lang==='zh-CN'));
    $('en').setAttribute('aria-pressed',String(lang==='en'));
    $('mode').setAttribute('aria-label',t('filter'));
    document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));
    report(problem);draw();
  }
  function report(code){problem=code;$('problem').textContent=code?t(code):''}
  function item(row,n,entry,num){
    const {kind,notes,alt}=row;
    const e=node('div','item '+kind);e.dataset.kind=kind;e.tabIndex=-1;
    const media=node('div','media');
    if(sample)media.innerHTML=landscape(n-1);
    else media.append(icon('allImages'));
    const copy=node('div','copy'), head=node('div','line');
    const idx=node('span','number',t('image',{n:String(n).padStart(2,'0')}));
    const badge=node('span','badge',t(kind));badge.prepend(icon(kind));
    head.append(idx,badge);
    copy.append(head);
    if(!sample)copy.append(node('div','group',entry.name||t('entry',{n:num})));
    const caption=node('p','caption',alt?.trim()?alt:kind==='text'?notes[0][1]:t('body'+kind));
    caption.dir='auto';copy.append(caption);
    if(kind==='text'&&!alt?.trim())copy.append(node('span','src',notes[0][0]+' · '+t(alt===null?'missingAlt':'blankAlt')));
    for(const [k,v] of notes){
      if(!alt?.trim()&&kind==='text'&&k===notes[0][0])continue;
      const info=node('div','aux');info.dir='auto';info.append(node('span','src',k),document.createTextNode(' '+v));
      copy.append(info);
    }
    if(row.unresolved)copy.append(node('div','aux',t('broken')));
    const more=node('details'), label=node('summary','',t('advice'));
    more.dataset.num=n;
    more.append(label,node('p','',t('tip'+kind)));
    if(kind!=='text'||alt?.trim())more.append(node('p','raw',alt===null?t('missingAlt'):'alt = '+JSON.stringify(alt)));
    copy.append(more);e.append(media,copy);return e;
  }
  function draw(){
    const openNotes=new Set([...$('feed').querySelectorAll('details[open]')].map(d=>d.dataset.num));
    const all=data.flatMap(x=>x.items);
    $('feedtitle').textContent=sample?t('sample'):t('results');
    $('index').replaceChildren();
    for(const k of ['allImages','text','missing','empty','unknown','decor']){
      const count=k==='allImages'?all.length:all.filter(x=>x.kind===k).length;
      const button=node('button',k);
      button.dataset.filter=k;button.setAttribute('aria-pressed',String(k===filter));
      button.append(icon(k),node('span','',t(k)),node('b','',String(count)));
      button.onclick=()=>{
        filter=k;draw();document.querySelector('[data-filter="'+k+'"]').focus({preventScroll:true});
      };
      $('index').append(button);
    }
    const feed=$('feed'), frag=document.createDocumentFragment();
    let n=0,folded=0;
    data.forEach((entry,i)=>{
      const rows=entry.items.map(r=>({row:r,n:++n})).filter(x=>filter==='allImages'||filter===x.row.kind);
      if(!rows.length)return;
      const wrap=node('article');
      if(!opened.has(i)&&core.fold(entry.items,$('mode').value)){
        folded++;
        const label=node('div','placeholder');
        const show=node('button','reveal',t('show'));
        show.onclick=()=>{opened.add(i);draw();$('row'+rows[0].n).focus()};
        label.append(icon('fold'),node('span','',t('hidden',{n:i+1,g:entry.items.filter(x=>x.gap).length})),show);
        wrap.append(label);
      }else for(const x of rows){
        const el=item(x.row,x.n,entry,i+1);el.id='row'+x.n;
        if(openNotes.has(String(x.n)))el.querySelector('details').open=true;
        wrap.append(el);
      }
      frag.append(wrap);
    });
    if(!frag.childNodes.length)frag.append(node('p','no',t(all.length?'retry':'emptyFeed')));
    feed.replaceChildren(frag);
    $('count').textContent=t('summary',{n:all.length,g:all.filter(r=>r.gap).length})+
      '  /  '+(folded?t('folded',{n:folded}):t('byline',{n:data.length}));
  }
  function setBusy(on){
    busy=on;
    for(const id of ['load','dismiss','scan','draft'])$(id).disabled=on;
    $('scan').textContent=t(on?'pending':'scan');
    $('editor').setAttribute('aria-busy',String(on));
  }
  $('editor').oncancel=e=>{if(busy)e.preventDefault()};
  $('import').onclick=()=>{$('editor').showModal();$('draft').focus()};
  $('guide').onclick=()=>$('help').showModal();
  $('dismiss').onclick=()=>$('editor').close();
  $('done').onclick=()=>$('help').close();
  $('mode').onchange=()=>{opened.clear();draw()};
  $('sample').onclick=useSample;
  $('load').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const f=$('file').files[0];$('file').value='';
    if(!f)return;
    if(f.size>1000000)return report('tooBig');
    if(!/\.(html?|txt|json)$/i.test(f.name))return report('failedFile');
    if($('draft').value&&!confirm(t('replace')))return;
    setBusy(true);
    try{
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      $('draft').value=text;report('');
    }catch{report('failedFile')}finally{setBusy(false);$('draft').focus()}
  };
  $('scan').onclick=async()=>{
    const src=$('draft').value.trim();
    if(!src)return report('noscan');
    if(new Blob([src]).size>1000000)return report('tooBig');
    setBusy(true);report('');
    await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    try{
      let entries;
      if(src.startsWith('<')){
        const holder=document.createElement('template');
        holder.innerHTML=src; // inert, never attached, never cloned into the document
        entries=core.collect(holder.content,'article,[role="article"]');
      }else entries=core.list(JSON.parse(src));
      reset(entries,false);$('editor').close();
    }catch(e){report(e.message==='limit'?'limit':'invalid')}
    finally{setBusy(false);if(problem)$('draft').focus()}
  };
  $('zh').onclick=()=>updateLanguage('zh-CN',true);
  $('en').onclick=()=>updateLanguage('en',true);
  window.addEventListener('storage',e=>{if(e.key===key)updateLanguage(e.newValue,false)});
  updateLanguage(lang,false);useSample();
})();
