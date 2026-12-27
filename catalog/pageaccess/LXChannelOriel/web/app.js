(() => {
  'use strict';
  const C=OrielCore, U=OrielUI, $=id=>document.getElementById(id);
  const key='lxchanneloriel.ui', limit=2097152;
  let lang='en',t,f=C.defaults(),items=OrielSample(), sample=true;
  let override=new Map(), unsaved=false, problem='', busy=false, pending=null, notice='', epoch=0;
  const sheet=new CSSStyleSheet();
  sheet.replaceSync(U.css);
  document.adoptedStyleSheets=[sheet];
  const shown=(p,i)=>override.has(i)?override.get(i):C.keep(p,f);
  function initLanguage(code){
    lang=code==='zh-CN'?code:'en';
    t=U.translator(lang);
    document.documentElement.lang=lang;
    document.title='LXChannelOriel · '+t('reading');
    $('locale').innerHTML=U.languages(lang,t);
    document.querySelectorAll('[data-t]').forEach(el=>{
      const {icon,t:k}=el.dataset;
      el.innerHTML=(icon?U.icon(icon):'')+U.esc(t(k));
    });
    document.querySelectorAll('[data-close]').forEach(b=>{
      b.innerHTML=U.icon('close');b.setAttribute('aria-label',t('close'));
    });
    $('steps').innerHTML=['archive','toggle','folder','cursor'].map((k,i)=>
      `<li><span>${U.icon(k)}</span><div><b>0${i+1}</b> ${U.esc(t('step'+(i+1)))}</div></li>`).join('');
    $('raw').placeholder='<article lang="en">Hello</article>\n<article lang="zh-Hans">你好</article>\n<article>…</article>';
    render();
    feedback();
  }
  function render(){
    $('filters').innerHTML=U.filters(items,f,lang,t);
    $('total').textContent=t('total',items.length);
    $('source').textContent=t(sample?'demo':'own');
    $('source').className=sample?'sample':'';
    const n=items.filter(shown).length;
    $('totals').textContent=t('count',n)+'  ·  '+t('folded',items.length-n);
    $('export').disabled=!n;
    const status=unsaved?'unsaved':!n?'noPosts':notice;
    $('message').hidden=!status;
    $('message').textContent=status?t(status,n):'';
    $('list').innerHTML=items.map((p,i)=>{
      const open=shown(p,i), action=t(open?'fold':'open');
      const dataLang=p.kind==='single'?p.tags[0]:'';
      const title=p.author || t('index',i+1);
      const label=U.label(p,t);
      return `<article class="entry${open?'':' folded'}" data-kind="${p.kind}">
        <div class="body">
          <div class="meta"><strong>${U.esc(title)}</strong><span class="tag">${U.esc(label)}</span><span class="origin">${U.esc(U.source(p,t))}</span></div>
          ${open?`<p dir="auto" class="copy" lang="${dataLang}">${U.esc(p.text)}</p>`:''}
        </div>
        ${open && p.image?`<div class="print">${p.image}</div>`:''}
        <button data-row="${i}" aria-expanded="${open}" title="${action}" aria-label="${action} · ${U.esc(title)}">
          ${U.icon(open?'minus':'plus')}${open?'':action}</button>
      </article>`;
    }).join('');
  }
  function reset(){
    f=C.defaults();override.clear();notice='';render();
  }
  function feedback(){
    $('problem').hidden=!problem;
    $('problem').textContent=problem?t(problem):'';
    $('apply').disabled=$('choose').disabled=busy;
    $('raw').readOnly=busy;
    $('apply').textContent=t(busy?'busy':'apply');
  }
  function finish(){
    const next=pending;
    pending=null;
    if($('editor').open) $('editor').close();
    items=next.items;
    sample=next.sample;
    reset();
    $('feedTitle').scrollIntoView({block:'nearest'});
  }
  function replace(data,isSample=false){
    pending={items:data,sample:isSample};
    if(!sample) $('warning').showModal();
    else finish();
  }
  function parse(text){
    if(new Blob([text]).size>limit) throw Error('limit');
    if(!text.trimStart().startsWith('<')) return C.table(text);
    // Inert template fragments never enter the live document.
    const tpl=document.createElement('template');
    tpl.innerHTML=text;
    const nodes=C.roots(tpl.content);
    if(!nodes.length) {
      for(const el of tpl.content.children) {
        if(el.matches('ul,ol')) nodes.push(...el.querySelectorAll(':scope > li'));
        else if(el.matches('p,div,li,blockquote,section,span')) nodes.push(el);
      }
    }
    if(nodes.length>2000) throw Error('limit');
    const rows=nodes.map(el=>C.inspect(el,true)).filter(p=>p.text);
    if(!rows.length) throw Error('format');
    return rows;
  }
  $('locale').onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    const code=b.id==='zh'?'zh-CN':'en';
    try {localStorage.setItem(key,code);unsaved=false} catch {unsaved=true}
    initLanguage(code);
    $(b.id).focus({preventScroll:true});
  };
  window.addEventListener('storage',e=>{if(e.key===key) initLanguage(e.newValue)});
  $('filters').onclick=e=>{
    const b=e.target.closest('button');
    if(!b || !U.change(b,f))return;
    override.clear();notice='';
    render();
    for(const field of ['mode','value','kind']) if(field in b.dataset)
      $('filters').querySelector('[data-'+field+'="'+b.dataset[field]+'"]')?.focus({preventScroll:true});
  };
  $('list').onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    const i=Number(b.dataset.row);
    override.set(i,!shown(items[i],i));
    notice='';render();
    $('list').querySelector('[data-row="'+i+'"]').focus({preventScroll:true});
  };
  $('reset').onclick=reset;
  $('sample').onclick=()=>replace(OrielSample(),true);
  $('install').onclick=()=>$('guide').showModal();
  $('help').onclick=()=>$('info').showModal();
  $('import').onclick=()=>$('editor').showModal();
  document.querySelectorAll('[data-close],[data-cancel]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $('confirm').onclick=()=>{$('warning').close();finish()};
  $('warning').oncancel=()=>{pending=null};
  $('editor').addEventListener('close',()=>{epoch++;busy=false;problem='';feedback()});
  $('choose').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const file=e.target.files[0];
    if(!file) return;
    e.target.value='';
    const job=++epoch;
    busy=true;problem='';feedback();
    try{
      if(file.size>limit) throw Error('limit');
      const input=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(job===epoch) $('raw').value=input;
    } catch(err){if(job===epoch) problem=err.message==='limit'?'limit':'decode'}
    finally{if(job===epoch){busy=false;feedback()}}
  };
  $('raw').oninput=()=>{problem='';feedback()};
  $('apply').onclick=async()=>{
    const job=++epoch;
    busy=true;problem='';feedback();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(job!==epoch || !$('editor').open)return;
    try{replace(parse($('raw').value))}
    catch(err){problem=err.message==='limit'?'limit':'failed'}
    finally{busy=false;feedback()}
  };
  $('export').onclick=()=>{
    const output=C.draft(items.filter(shown));
    const a=document.createElement('a');
    a.download='LXChannelOriel.json';
    a.href=URL.createObjectURL(new Blob([output],{type:'application/json'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    notice='done';render();
  };
  document.querySelectorAll('[data-svg]').forEach(el=>el.innerHTML=U.icon(el.dataset.svg));
  try {lang=localStorage.getItem(key)} catch {}
  initLanguage(lang);
})();
