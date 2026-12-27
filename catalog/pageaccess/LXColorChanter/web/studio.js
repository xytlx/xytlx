(() => {
  'use strict';
  const {extract,ui,reader,listing,el,icon,language}=LXCC;
  const sample=[
    'How can I filter tonight’s observations?','',
    '```js','// Keep the clearest observations',
    'const sky = [',
    '  { name: "Vega", score: 95 },',
    '  { name: "Sirius", score: 72 },',
    '  { name: "Rigel", score: 84 }',
    '];','',
    'function shortlist(stars, min = 80) {',
    '  return stars',
    '    .filter(star => star.score >= min)',
    '    .map(star => star.name);',
    '}','```','',
    '```python','# Sort the visible stars',
    'stars = [','    ("Vega", 95),','    ("Sirius", 72),','    ("Rigel", 84)',']','',
    'def visible(stars, minimum=80):',
    '    names = [name for name, score in stars',
    '             if score >= minimum]',
    '    return sorted(names)','```','',
    '```sql','-- Highest scores first','SELECT name, score','FROM observations',
    "WHERE session = 'night'","  AND score >= 80",'ORDER BY score DESC;','```'
  ].join('\n');
  const $=s=>document.querySelector(s),src=$('#source'),status=$('#status'),file=$('#file');
  const key='LXColorChanter.language';
  let lang,mode='example',info='busy',pending,work,revision=0;
  try{lang=localStorage.getItem(key);}catch{}
  const u=ui(lang,code=>{try{localStorage.setItem(key,code);}catch{view.notify('noPref');}});
  const {button,t,bind}=u;
  const setup=button('setup'),save=button('save','save',false,'primary'),demo=button('sample');
  const open=button('open'),clear=button('clear');
  $('.bar').append(setup,u.locales());
  bind($('h1'),'title');bind($('.intro p'),'intro');$('.intro').append(save);
  $('.inputHead h2').append(icon('source'),bind(el('span'),'source'));
  $('.inputHead').append(demo);
  $('.sourceTools').append(open,clear);
  bind(src,'source','aria-label');bind(src,'placeholder','placeholder');
  const local=el('span');local.append(icon('local'),bind(el('span'),'local'));
  $('footer').append(local,bind(el('span'),'privacy'));
  const guide=$('dialog'),dismiss=button('dismiss','close',true);
  bind($('#instruction'),'guide');
  ['open','step2','step3','step4'].forEach((id,i)=>{
    const li=el('li');li.append(icon(id),bind(el('span'),'step'+(i+1)));$('ol').append(li);
  });
  bind($('h3'),'help');bind($('dialog p'),'tips');
  guide.append(dismiss);setup.onclick=()=>guide.showModal();dismiss.onclick=()=>guide.close();
  const confirm=$('dialog:last-of-type'),cancel=button('cancel'),replace=button('replace','replace',false,'primary');
  bind($('#prompt'),'replaceTitle');bind($('dialog:last-of-type p'),'replaceHint');
  $('dialog:last-of-type div').append(cancel,replace);
  cancel.onclick=()=>confirm.close();
  replace.onclick=()=>{const action=pending;confirm.close();pending=null;action();};
  confirm.addEventListener('cancel',()=>{pending=null;});
  const view=reader(u,$('.studio'),{expand:on=>{
    for(const section of document.querySelectorAll('header,.intro,.input,footer'))section.inert=on;
  },jump:b=>{
    src.scrollLeft=0;
    src.scrollTop=Math.max(0,(b.begin||0)-1)*parseFloat(getComputedStyle(src).lineHeight);
  }});
  function report(id,fail=false){
    info=id;
    status.classList.toggle('error',fail);
    status.textContent=t(id,view.blocks.length);
    $('#kind').textContent=t(mode);
  }
  u.labels.add(()=>{
    document.documentElement.lang=u.lang;
    document.title='LXColorChanter · '+t('title');
    report(info,status.classList.contains('error'));
  });
  window.addEventListener('storage',e=>{if(e.key===key)u.sync(e.newValue);});
  function render(keep=false){
    try{
      const blocks=extract(src.value);
      view.set(blocks,'empty',keep);save.disabled=!blocks.length;
      report(blocks.length===0?'empty':blocks.length===1?'one':'many');
    }catch(e){
      const id=['limit','binary','fence'].includes(e.message)?e.message:'limit';
      view.set([],id);save.disabled=true;report(id,true);
    }
    $('.studio').removeAttribute('aria-busy');
  }
  function fill(text,kind){
    revision++;clearTimeout(work);
    src.value=text;src.scrollTop=src.scrollLeft=0;
    mode=kind;render();
  }
  function protect(action){
    if(src.value.length&&mode!=='example'){pending=action;confirm.showModal();cancel.focus();}
    else action();
  }
  src.addEventListener('input',()=>{
    ++revision;clearTimeout(work);save.disabled=true;mode='own';
    $('.studio').setAttribute('aria-busy','true');
    report('ready');work=setTimeout(()=>render(true),110);
  });
  demo.onclick=()=>protect(()=>fill(sample,'example'));
  clear.onclick=()=>protect(()=>{fill('','own');src.focus();});
  open.onclick=()=>file.click();
  file.onchange=async()=>{
    const selected=file.files[0];file.value='';
    if(!selected)return;
    if(selected.size>480000){report('large',true);return;}
    const job=++revision;
    clearTimeout(work);render(true);report('busy');
    try{
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer());
      if(job!==revision)return;
      if(!extract(text).length)throw Error('empty');
      const resume=()=>fill(text,'own');
      render(true);protect(resume);
    }catch(e){
      if(job===revision)report(['limit','fence','empty'].includes(e.message)?e.message:'binary',true);
    }
  };
  function exportHTML(){
    const main=el('main','reader'+(view.state.contrast?' high':''));
    main.append(el('h1','','LXColorChanter · '+t('output')));
    view.blocks.forEach((block,i)=>{
      main.append(el('h2','',t('part',i+1)+' · '+view.name(language(block))),listing(block,view.state));
    });
    // Only constant CSS and DOM-serialized text nodes, never interpolated source.
    return '<!doctype html><html lang="'+u.lang+'"><head><meta charset="utf-8">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'">'+
      '<title>LXColorChanter</title><style>'+LXStyle+
      'body{margin:0}main.reader{min-height:100vh;display:block;border-radius:0;padding:22px}h1{font-size:22px}h2{padding:20px 0 12px;color:var(--active)}pre.listing{overflow:auto;padding-block:16px;border-top:1px solid var(--line)}'+
      '</style></head><body>'+main.outerHTML+'</body></html>';
  }
  save.onclick=()=>{
    try{
      const blob=new Blob([exportHTML()],{type:'text/html;charset=utf-8'});
      const a=el('a');a.href=URL.createObjectURL(blob);a.download='LXColorChanter-preview.html';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);view.notify('saved');
    }catch{view.notify('failed');}
  };
  fill(sample,'example');u.sync(lang);
})();
