(() => {
  'use strict';
  const {Pages,locale,lines}=LXPageCore;
  const $=id=>document.getElementById(id);
  const icons={
    search:'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    edit:'M13 4H5a2 2 0 0 0-2 2v14h14a2 2 0 0 0 2-2v-7 M16 5l3 3 M21 6l-3-3L9 12l-1 4 4-1Z',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17h.01',
    mark:'M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5Z',
    next:'M4 12h16 M14 5l7 7-7 7',prev:'M4 12h16 M10 5l-7 7 7 7',
    save:'M12 3v12 M6 9l6 6 6-6 M3 15v5h18v-5',pause:'M9 5v14 M15 5v14',
    book:'M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14'
  };
  function glyph(name){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    svg.classList.add('glyph');
    path.setAttribute('d',icons[name]);svg.append(path);return svg;
  }
  function node(tag,cls,text){
    const e=document.createElement(tag);
    if(cls)e.className=cls;
    if(text!==undefined)e.textContent=text;
    return e;
  }
  let lang='en',sessionOnly=false;
  try{lang=locale(localStorage.getItem('lxpc.lang'));}catch{sessionOnly=true;}
  let sample=true, pages=new Pages(sampleNotes,5),notice='',busy=false;
  const marks=new Set();
  const t=(key,params={})=>messages[lang][key].replace(/\{(\w+)\}/g,(_,k)=>params[k]);
  const data=i=>sample ? pages.items[i].slice(lang==='en'?0:2,lang==='en'?2:4) : [pages.items[i]];
  const fullLine=i=>data(i).join(' — ');
  const formatted=i=>String(i).padStart(2,'0');
  function markLabel(button,i){
    const selected=marks.has(i);
    button.setAttribute('aria-pressed',selected);
    button.title=t(selected?'unmark':'mark',{n:i+1});
    button.setAttribute('aria-label',button.title);
    $('count').textContent=marks.size;
  }
  function drawIndex(){
    const index=$('index');
    index.replaceChildren();index.setAttribute('aria-label',t('index'));
    $('pageCount').textContent=t(pages.total===1?'one':'pages',{n:pages.total});
    const first=Math.max(1,Math.min(pages.total-4,pages.page-2));
    for(let i=first;i<=Math.min(pages.total,first+4);i++){
      const tab=node('button','tab');
      tab.append(node('span','',t('open',{n:formatted(i)})),
        node('span','numbers',((i-1)*pages.size+1)+'–'+Math.min(i*pages.size,pages.items.length)));
      if(i===pages.page){tab.setAttribute('aria-current','page');tab.append(glyph('book'));}
      tab.onclick=()=>{navigate(i);$('index').querySelector('[aria-current]').focus({preventScroll:true});};
      index.append(tab);
    }
  }
  function render(){
    $('title').textContent=t(sample?'title':'ownTitle');
    $('source').textContent=t(sample?'sampleTag':'yours');
    $('range').textContent=t('range',{a:pages.start+1,b:pages.end,n:pages.items.length});
    $('jump').value=pages.page;$('size').value=pages.size;
    $('total').textContent='/ '+pages.total;
    $('prev').disabled=pages.page===1;
    $('next').disabled=pages.page===pages.total;
    $('stop').replaceChildren(glyph('pause'),t($('next').disabled?'end':'stop',{n:pages.page}));
    $('notice').textContent=notice?t(notice,{n:pages.total}):'';
    drawIndex();
    const list=$('items');list.start=pages.start+1;list.replaceChildren();
    for(let i=pages.start;i<pages.end;i++){
      const entry=node('li'),copy=node('div','copy'),button=node('button','bookmark');
      const [title,note]=data(i);
      if(sample)copy.append(node('h2','',title),node('p','',note));
      else copy.append(node('p','line',title));
      const number=node('span','number',formatted(i+1));
      number.setAttribute('aria-hidden','true');
      button.append(glyph('mark'));
      markLabel(button,i);
      button.onclick=()=>{if(marks.has(i))marks.delete(i);else marks.add(i);markLabel(button,i);};
      entry.append(number,copy,button);list.append(entry);
    }
  }
  function localize(){
    document.documentElement.lang=lang;
    document.title='LXPageCormorant · '+t(sample?'title':'ownTitle');
    for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);
    for(const el of document.querySelectorAll('[data-icon]')){
      el.querySelector('.glyph')?.remove();el.prepend(glyph(el.dataset.icon));
    }
    $('en').setAttribute('aria-pressed',lang==='en');
    $('zh').setAttribute('aria-pressed',lang==='zh-CN');
    $('storage').textContent=sessionOnly?t('memory'):'';
    render();
  }
  function switchLanguage(value,write=true){
    const jump=$('jump').value;
    lang=locale(value);
    if(write)try{localStorage.setItem('lxpc.lang',lang);}catch{sessionOnly=true;}
    localize();$('jump').value=jump;
    if($('editor').open)draftCount();
    if($('saved').open)showMarks();
    if($('finder').open)search();
  }
  $('en').onclick=()=>switchLanguage('en');
  $('zh').onclick=()=>switchLanguage('zh-CN');
  window.addEventListener('storage',e=>{if(e.key==='lxpc.lang')switchLanguage(e.newValue,false);});
  function navigate(value){
    if(!pages.go(value)){
      notice='wrong';$('notice').textContent=t('wrong',{n:pages.total});$('jump').select();return;
    }
    notice='';render();window.scrollTo(0,0);
  }
  $('prev').onclick=()=>navigate(pages.page-1);
  $('next').onclick=()=>navigate(pages.page+1);
  $('go').onclick=()=>navigate($('jump').value);
  $('jump').onkeydown=e=>{if(e.key==='Enter')navigate(e.target.value);};
  $('size').onchange=e=>{pages.resize(e.target.value);navigate(pages.page);};
  function draftCount(){
    const value=$('draft').value;
    let count=0;
    try{count=lines(value).length;}catch(error){if(error.message==='limit')count=null;}
    $('draftCount').textContent=t('draftCount',{n:count??'—'});
    $('editError').textContent=count===null?t('limit'):'';
  }
  $('draft').oninput=draftCount;
  $('paste').onclick=()=>{draftCount();$('editor').showModal();};
  $('cancel').onclick=()=>$('editor').close();
  function replaceList(rows,useSample){
    if(useSample!==sample || (!sample && (rows.length!==pages.items.length ||
      rows.some((line,i)=>line!==pages.items[i])))){
      marks.clear();sample=useSample;
      pages=new Pages(rows,pages.size);
    }
    $('editor').close();notice='';localize();window.scrollTo(0,0);
  }
  $('sample').onclick=()=>replaceList(sampleNotes,true);
  $('load').onclick=async()=>{
    if(busy)return;
    busy=true;
    $('load').disabled=true;$('editor').setAttribute('aria-busy','true');
    $('load').textContent=t('busy');
    try{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(!$('editor').open)return;
      replaceList(lines($('draft').value),false);
    }catch(error){
      $('editError').textContent=t(error.message==='empty'?'empty':'limit');$('draft').focus();
    }finally{
      $('load').disabled=false;$('load').textContent=t('load');$('editor').removeAttribute('aria-busy');busy=false;
    }
  };
  function save(rows,name){
    const url=URL.createObjectURL(new Blob([rows.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}));
    const link=node('a');link.download=name+'.txt';link.href=url;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    notice='saved';$('notice').textContent=t(notice);
  }
  $('save').onclick=()=>save(pages.visible.map((_,i)=>fullLine(i+pages.start)),(lang==='en'?'Page-':'第')+pages.page+(lang==='en'?'':'页'));
  const ordered=()=>[...marks].sort((a,b)=>a-b);
  function showMarks(){
    $('savedHint').textContent=t(marks.size?'savedHint':'noMarks');
    $('saveMarks').disabled=!marks.size;
    $('savedList').replaceChildren();
    for(const i of ordered()){
      const jump=node('button','',formatted(i+1)+'   '+fullLine(i));
      jump.onclick=()=>{
        $('saved').close();navigate(Math.floor(i/pages.size)+1);
        $('items').children[i-pages.start].querySelector('button').focus();
      };
      $('savedList').append(jump);
    }
  }
  $('marks').onclick=()=>{showMarks();$('saved').showModal();};
  $('returnMarks').onclick=()=>$('saved').close();
  $('saveMarks').onclick=()=>save(ordered().map(fullLine),lang==='en'?'Bookmarks':'书签');
  $('help').onclick=()=>$('guide').showModal();
  $('done').onclick=()=>$('guide').close();
  function search(){
    const value=$('query').value.toLowerCase().trim();
    $('matches').replaceChildren();
    for(const [id,key] of [['paste','paste'],['next','next'],['prev','prev'],['size','size'],['jump','page'],['save','save'],['marks','marks'],['help','help'],['en'],['zh']]){
      if($(id).disabled)continue;
      const name=key?t(key):$(id).textContent;
      if(!name.toLowerCase().includes(value))continue;
      const button=node('button','',name);
      button.onclick=()=>{$('finder').close();$(id).focus();};
      $('matches').append(button);
    }
    if(!$('matches').childElementCount)$('matches').textContent=t('noResults');
  }
  $('find').onclick=()=>{$('query').value='';search();$('finder').showModal();};
  $('back').onclick=()=>$('finder').close();
  $('query').oninput=search;
  $('query').onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();$('matches').querySelector('button')?.click();}
    if(e.key==='Escape'){e.preventDefault();$('finder').close();}
  };
  window.addEventListener('keydown',e=>{
    if(e.altKey && (e.code==='Slash'||e.key==='/') && !document.querySelector('dialog[open]')){
      e.preventDefault();$('find').click();
    }
  });
  localize();
})();
