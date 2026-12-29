'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const main=document.querySelector('main');
  const source=$('source');
  const sample=[
    '# The first ferry',
    'At 6:15 the ferry crossed the inlet. Off came 3 bicycles and a sleepy dog.',
    '1,284 likes | 36 reactions',
    '',
    '# A map in the sand',
    'The tide left 12 tiny pools between the rocks. By noon they had joined into one.',
    '856 likes',
    '',
    '# Light on the headland',
    'Two flashes every 15 seconds. We counted 8 pairs before the fog rolled back in.',
    '2.4K likes | 92 hearts'
  ].join('\n');
  let language='en',isSample=true,reading=false,masked=false,issue='',data,replaceWith='',timer;
  const revealed=new Set();
  try{if(localStorage.getItem('lxqc.lang')==='zh-CN')language='zh-CN';}catch{}
  function tr(key,args={}) {
    return QuietWords[language][key].replace(/\{(\w+)\}/g,(_,k)=>args[k]);
  }
  function node(tag,text,cls){
    const n=document.createElement(tag);
    if(text!==undefined)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  }
  function glyph(label){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',/reaction|反应/i.test(label)?
      'M22 12a10 10 0 11-20 0 10 10 0 0120 0 M8 14q4 6 8 0M9 9h.1M15 9h.1':
      'M12 21 3 12C-2 5 7-1 12 6c5-7 14-1 9 6z');
    svg.append(path);
    return svg;
  }
  function metric(m,i) {
    const el=node(masked?'button':'span',undefined,'metric');
    el.append(glyph(m.label));
    const concealed=masked&&!revealed.has(i);
    if(masked){
      el.dataset.hidden=String(concealed);
      el.dataset.index=i;
      el.title=tr(concealed?'showOne':'hideOne');
      el.setAttribute('aria-label',el.title+' · '+m.label+(concealed?'':' '+m.value));
      el.onclick=()=>{
        if(concealed)revealed.add(i);else revealed.delete(i);
        const replacement=metric(m,i);
        el.replaceWith(replacement);
        replacement.focus({preventScroll:true});
        status();
      };
    }
    el.append(concealed?node('strong','•••'):node('span',m.value),node('span',m.label));
    return el;
  }
  function status(){
    const n=data.posts.length,total=data.total,rest=total-revealed.size;
    $('stats').textContent=tr(n===1?'onePost':'posts',{n});
    $('status').textContent=issue?tr('bad'):masked?(rest?tr('hidden',{n:rest,total}):tr('peekAll')):tr(total===1?'single':'shown',{n:total});
  }
  function layout(){
    main.classList.toggle('reader',reading);
    $('editor').hidden=reading;
    $('compare').setAttribute('aria-pressed',String(!reading));
    $('focus').setAttribute('aria-pressed',String(reading));
  }
  function render(){
    layout();
    status();
    main.classList.toggle('masked',masked);
    $('origin').textContent=tr(isSample?'sampleTag':'userTag');
    $('mask').disabled=!data.total;
    $('mask').querySelector('span').textContent=tr(masked?'restore':'hide');
    $('mask').querySelector('path').setAttribute('d',masked?
      'M3 11a9 9 0 119 10q-6 0-8-5m-1-5V4m0 7h7':
      'M3 3l18 18 M10 5Q17 3 22 12l-3 4 M6 6q-3 2-4 6 5 9 15 6 M10 10a3 3 0 004 4');
    $('share').disabled=!QuietInput.excerpt(data).trim();
    $('empty').disabled=!source.value;
    $('message').textContent=issue?tr(issue):!data.posts.length?tr('blank'):!data.total?tr('none'):masked?tr('readTip'):'';
    $('message').className=issue?'error':'';
    $('feed').replaceChildren();
    let count=0;
    data.posts.forEach((p,i)=>{
      const article=node('article');
      const id=node('span',String(i+1).padStart(2,'0'),'num');
      id.setAttribute('aria-hidden','true');
      const content=node('div');
      if(p.title)content.append(node('h2',p.title));
      if(p.text)content.append(node('p',p.text));
      if(p.metrics.length){
        const tags=node('div',undefined,'tags');
        for(const m of p.metrics)tags.append(metric(m,count++));
        content.append(tags);
      }
      article.append(id,content);
      $('feed').append(article);
    });
    main.setAttribute('aria-busy','false');
  }
  function parse(){
    clearTimeout(timer);
    timer=undefined;
    issue='';
    try{data=QuietInput.parse(source.value);}
    catch(e){
      issue=['invalid','large','field','syntax'].includes(e.message)?e.message:'invalid';
      data={posts:[],total:0};
    }
    render();
  }
  function translate(){
    document.documentElement.lang=language;
    document.title='LXQuietCress · '+tr('title');
    document.querySelectorAll('[data-t]').forEach(e=>e.textContent=tr(e.dataset.t));
    document.querySelectorAll('[data-close]').forEach(e=>e.setAttribute('aria-label',tr('close')));
    $('result').setAttribute('aria-label',tr('preview'));
    source.placeholder=tr('placeholder');
    $('query').placeholder=tr('search');
    $('en').setAttribute('aria-pressed',String(language==='en'));
    $('zh').setAttribute('aria-pressed',String(language==='zh-CN'));
    if(timer)parse();else render();
  }
  for(const [id,value] of [['en','en'],['zh','zh-CN']]){
    $(id).onclick=()=>{
      language=value;
      try{localStorage.setItem('lxqc.lang',value);}catch{}
      translate();
    };
  }
  window.addEventListener('storage',e=>{
    if(e.key==='lxqc.lang'){language=e.newValue==='zh-CN'?'zh-CN':'en';translate();}
  });
  function edited(){
    isSample=false;
    masked=false;
    revealed.clear();
    clearTimeout(timer);
    main.setAttribute('aria-busy','true');
    $('share').disabled=$('mask').disabled=true;
    $('status').textContent=tr('busy');
    $('feed').replaceChildren();
    timer=setTimeout(parse,90);
  }
  source.addEventListener('input',edited);
  function apply(){
    source.value=replaceWith;
    isSample=!!replaceWith;
    masked=false;
    revealed.clear();
    parse();
    source.focus();
  }
  function request(value){
    replaceWith=value;
    if(!isSample && source.value.length)$('confirmBox').showModal();
    else apply();
  }
  $('empty').onclick=()=>request('');
  $('sample').onclick=()=>request(sample);
  $('cancel').onclick=()=>$('confirmBox').close();
  $('confirm').onclick=()=>{$('confirmBox').close();apply();};
  $('compare').onclick=()=>{reading=false;layout();};
  $('focus').onclick=()=>{reading=true;layout();};
  $('mask').onclick=()=>{
    masked=!masked;
    if(masked)reading=true;
    revealed.clear();
    render();
  };
  $('help').onclick=$('guide').onclick=()=>$('manual').showModal();
  document.querySelectorAll('[data-close]').forEach(e=>e.onclick=()=>e.closest('dialog').close());
  $('share').onclick=()=>{
    $('excerpt').value=QuietInput.excerpt(data);
    $('delivery').textContent='';
    $('exportBox').showModal();
  };
  $('copy').onclick=async()=>{
    try{
      await navigator.clipboard.writeText($('excerpt').value);
      $('delivery').textContent=tr('copied');
    }catch{
      $('excerpt').focus();
      $('excerpt').select();
      $('delivery').textContent=tr('manualCopy');
    }
  };
  $('save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([$('excerpt').value],{type:'text/plain;charset=utf-8'}));
    const link=node('a');
    link.href=url;
    link.download='LXQuietCress.txt';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    $('delivery').textContent=tr('saved');
  };
  let selection=0,entries=[];
  function choose(index){
    if(!entries.length)return;
    const el=entries[index];
    $('palette').close();
    el.focus();
  }
  function results(){
    const q=$('query').value.trim().toLowerCase();
    const label=e=>e===source?tr('inputAction'):e.textContent.trim();
    entries=Array.from(document.querySelectorAll('[data-command]')).filter(el=>el.getClientRects().length&&!el.disabled&&label(el).toLowerCase().includes(q));
    $('choices').replaceChildren();
    if(!entries.length)$('choices').textContent=tr('noActions');
    entries.forEach((e,i)=>{
      const b=node('button',label(e));
      b.setAttribute('aria-current',String(i===selection));
      b.onclick=()=>choose(i);
      $('choices').append(b);
    });
  }
  $('find').onclick=()=>{
    selection=0;
    $('query').value='';
    results();
    $('palette').showModal();
    $('query').focus();
  };
  $('query').oninput=()=>{selection=0;results();};
  $('query').onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();choose(selection);}
    if(entries.length&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();
      selection=(selection+(e.key==='ArrowUp'?-1:1)+entries.length)%entries.length;
      results();
    }
  };
  document.addEventListener('keydown',e=>{
    if(e.altKey && e.code==='Slash' && !document.querySelector('dialog[open]')){
      e.preventDefault();
      $('find').click();
    }
  });
  source.value=sample;
  parse();
  translate();
})();
