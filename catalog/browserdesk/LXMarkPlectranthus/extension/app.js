'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const extension=location.protocol==='chrome-extension:';
  const grid=$('grid'), search=$('search'), sort=$('sort'), folder=$('folder');
  const key='lxmark.lang';
  let lang='en', folders=[], at=0, selected, shown=[], source='', dirty=false, expanded=false;
  let notice=null, folderError='', busy=false, pendingFolder=null;
  const active=()=>folders[at];
  const t=(k,vars={})=>Messages[lang][k].replace(/\{(\w+)\}/g,(_,v)=>vars[v]);
  const text=(id,s)=>{$(id).textContent=s};
  const pressed=(b,state)=>b.setAttribute('aria-pressed',String(state));
  const name=f=>f.label?t(f.label)+(f.suffix||''):f.name||t('root');
  const toggle=(id,visible)=>{$(id).hidden=!visible};
  const mark=(b,s)=>{b.title=s;b.setAttribute('aria-label',s)};
  const bind=(id,fn)=>$(id).addEventListener('click',fn);
  function status(code,values={},error=false){
    notice=code?{code,values,error}:null;
    renderNotice();
  }
  function renderNotice(){
    toggle('notice',!!notice);
    if(!notice)return;
    const {code,values,error}=notice;
    $('notice').dataset.error=String(error);
    text('notice',(error?'ⓘ  ':'')+t(code,values)+(values.skipped?' '+t('skipped',{n:values.skipped}):''));
  }
  function sample(){
    const links=[
      ['Design systems','https://design-system.service.gov.uk/'],
      ['Color studio','https://oklch.com/'],
      ['World atlas','https://www.openstreetmap.org/'],
      ['Flight tracker','https://globe.adsbexchange.com/'],
      ['Plant index','https://powo.science.kew.org/'],
      ['Audio lab','https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API'],
      ['Open books','https://www.gutenberg.org/'],
      ['Field guide','https://www.nps.gov/'],
      ['Code notes','https://developer.mozilla.org/en-US/docs/Web/JavaScript'],
      ['Botanical library','https://www.biodiversitylibrary.org/'],
      ['Night sky','https://stellarium-web.org/'],
      ['Reading list','https://openlibrary.org/'],
      ['3D graphics','https://www.khronos.org/webgl/'],
      ['Weather desk','https://www.weather.gov/'],
      ['Energy data','https://www.eia.gov/'],
      ['Solar system','https://science.nasa.gov/solar-system/'],
      ['Grid layouts','https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout'],
      ['Field guide','https://www.nps.gov/yose/'],
      ['Data library','https://data.worldbank.org/'],
      ['Photo archive','https://images.nasa.gov/'],
      ['Minerals','https://www.usgs.gov/centers/national-minerals-information-center'],
      ['Chart handbook','https://www.data-to-viz.com/'],
      ['Ocean observatory','https://oceanservice.noaa.gov/'],
      ['Chemistry','https://pubchem.ncbi.nlm.nih.gov/']
    ];
    const create=(label,rows)=>({label,items:Shelf.number(rows.map(([title,url],i)=>Shelf.link({title,url},i)))});
    replace([create('desk',links),create('reading',links.slice(6,14))],'');
  }
  function replace(next,id){
    folders=next;source=id;dirty=false;
    for(const f of next)for(const i of f.items)i.original={color:i.color,symbol:i.symbol};
    switchFolder(Math.max(0,next.findIndex(f=>f.items.length)));
    if(!source)status(null);
    else status('loaded',{n:next.reduce((a,f)=>a+f.items.length,0),skipped:next.reduce((a,f)=>a+(f.skipped||0),0)});
  }
  function switchFolder(index){
    at=index;selected=null;search.value='';grid.scrollTop=0;sort.value=active().order||'source';
    refreshFolders();render();
  }
  function refreshFolders(){
    const options=folders.map((f,i)=>new Option(name(f),String(i)));
    for(const sub of active().subs||[]) options.push(new Option('↳ '+t('subfolder')+' · '+sub.title+' (#'+sub.id+')','sub'+sub.id));
    folder.replaceChildren(...options);folder.value=String(at);folder.title=name(active());
    const caption=source==='browser'?name(active()):source||t('sample');
    text('source',caption);$('source').title=caption;
    toggle('demo',!!source);
    text('privacy',t(source?'privacy':'sampleTip'));
  }
  folder.onchange=()=>{
    if(folder.value.startsWith('sub')){
      const child=active().subs.find(s=>'sub'+s.id===folder.value);
      folder.value=String(at);
      choose(child);return;
    }
    switchFolder(Number(folder.value));
  };
  function select(i,focus=false){
    const old=grid.querySelector('[aria-pressed=true]');
    if(old){pressed(old,false);old.tabIndex=-1}
    selected=i;
    const index=shown.indexOf(i);
    if(index>=0){
      const button=grid.children[index];
      pressed(button,true);button.tabIndex=0;
      if(focus)button.focus();
    }
    inspector();
  }
  function render(){
    const f=active();
    shown=Shelf.view(f.items,sort.value,search.value);
    const list=document.createDocumentFragment();
    for(const i of shown){
      const b=document.createElement('button');
      b.className='tile c'+i.color;b.tabIndex=-1;pressed(b,false);
      b.innerHTML=Art.glyph(i.symbol);
      let title=i.title+' — '+i.url;
      if(i.total>1){
        const badge=document.createElement('span');badge.className='ordinal';badge.textContent=i.ordinal;
        b.append(badge);title+=' · '+t('same',{n:i.ordinal,total:i.total});
      }
      mark(b,title);
      b.onfocus=()=>select(i);
      b.onclick=()=>select(i);
      b.ondblclick=()=>{$('open').click()};
      list.append(b);
    }
    grid.replaceChildren(list);
    if(!shown.includes(selected))selected=shown[0];
    select(selected);
    const n=shown.length,total=f.items.length;
    text('count',t(n!==total?'match':n===1?'single':'count',{n,total}));
    $('export').disabled=!total;
    toggle('empty',!n);toggle('clear',!!search.value);grid.hidden=!n;
    $('empty').querySelector('p').textContent=t(total?'none':'empty');
  }
  function inspector(){
    const i=selected, index=shown.indexOf(i);
    toggle('info',!!i);toggle('noInfo',!i);
    text('index',i?(index+1)+' / '+shown.length:'');
    if(!i){$('open').removeAttribute('href');return}
    $('preview').className='c'+i.color;
    $('preview').innerHTML=Art.glyph(i.symbol);
    text('title',i.title);text('address',i.url);$('open').href=i.url;
    toggle('duplicate',i.total>1);text('duplicate',t('same',{n:i.ordinal,total:i.total}));
    $('earlier').disabled=index<=0 || !!search.value;
    $('later').disabled=index===shown.length-1 || !!search.value;
    $('more').setAttribute('aria-expanded',String(expanded));
    text('more',t(expanded?'less':'all'));
    for(const kind of ['colors','symbols']){
      const names=t(kind).split(','), color=kind==='colors';
      const current=color?i.color:i.symbol;
      const buttons=names.map((s,n)=>{
        const b=document.createElement('button');
        mark(b,s);pressed(b,current===n);
        if(color){
          b.className='swatch c'+n;
          if(current===n)b.innerHTML=Art.icon('check');
        }else{
          b.innerHTML=Art.glyph(n);
          b.hidden=!expanded && (n>=12 ? current!==n : n===11&&current>=12);
        }
        b.onclick=()=>{
          i[color?'color':'symbol']=n;dirty=true;
          render();$(kind).children[n].focus({preventScroll:true});
        };
        return b;
      });
      $(kind).replaceChildren(...buttons);
    }
  }
  function move(delta){
    const index=shown.indexOf(selected);
    if(!selected||search.value||!shown[index+delta])return;
    [shown[index],shown[index+delta]]=[shown[index+delta],shown[index]];
    active().items=shown.slice();sort.value=active().order='manual';dirty=true;
    render();grid.children[index+delta].scrollIntoView({block:'nearest'});
  }
  bind('earlier',()=>move(-1));bind('later',()=>move(1));
  bind('compact',()=>pressed($('compact'),grid.classList.toggle('compact')));
  bind('more',()=>{expanded=!expanded;inspector()});
  bind('reset',()=>{Object.assign(selected,selected.original);dirty=true;render()});
  sort.onchange=()=>{active().order=sort.value;dirty=true;render();grid.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})};
  search.oninput=()=>{grid.scrollTop=0;render()};
  function resetSearch(){search.value='';render();search.focus()}
  bind('clear',resetSearch);
  function translate(value,save){
    lang=value==='zh-CN'?'zh-CN':'en';
    document.documentElement.lang=lang;
    document.title=t('heading')+' · LXMarkPlectranthus';
    for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t);
    for(const el of document.querySelectorAll('[data-label]'))mark(el,t(el.dataset.label));
    pressed($('en'),lang==='en');pressed($('zh'),lang==='zh-CN');
    search.placeholder=t('search');
    if(folders.length){refreshFolders();render();renderNotice()}
    if(folderError)text('folderError',t(folderError));
    if(save)try{localStorage.setItem(key,lang)}catch{status('storage')}
  }
  bind('en',()=>translate('en',true));bind('zh',()=>translate('zh-CN',true));
  window.addEventListener('storage',e=>{if(e.key===key)translate(e.newValue,false)});
  function canReplace(){
    return !(dirty&&source) || window.confirm(t('replace'));
  }
  bind('demo',()=>{if(canReplace())sample()});
  bind('import',()=>$('file').click());
  $('file').onchange=async e=>{
    const file=e.target.files[0];if(!file||busy)return;
    e.target.value='';
    busy=true;$('import').disabled=true;$('choose').disabled=true;
    status('busy');
    try{
      if(file.size>Shelf.MAX)throw Error('size');
      const html=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      const next=Shelf.parse(html);
      if(canReplace())replace(next,file.name);else status(null);
    }catch(e){status(e.message==='size'?'large':'badFile',{},true)}
    finally{busy=false;$('import').disabled=false;$('choose').disabled=false}
  };
  function choose(child){
    pendingFolder=child||null;
    $('folderId').value=child?.id||'';
    folderError='';text('folderError','');$('reader').showModal();$('folderId').focus();
  }
  async function read(id){
    if(busy)return;
    if(!id){folderError='badId';text('folderError',t(folderError));return}
    if(!canReplace())return;
    const permission={permissions:['bookmarks']};
    let granted=false;
    busy=true;$('bar').disabled=$('read').disabled=true;
    folderError='busy';text('folderError',t(folderError));
    try{
      granted=await chrome.permissions.request(permission);
      if(!granted)throw Error('declined');
      const rows=await chrome.bookmarks.getChildren(id);
      if(rows.length>Shelf.LIMIT)throw Error('size');
      const f={items:[],subs:[],skipped:0};
      if(pendingFolder?.id===id)f.name=pendingFolder.title;
      else if(id==='1')f.label='barName';
      else {f.label='shelf';f.suffix=' #'+id}
      for(const node of rows){
        if(node.url===undefined){f.subs.push({title:node.title,id:node.id});continue}
        const i=Shelf.link({title:node.title,url:node.url},f.items.length);
        if(i)f.items.push(i);else f.skipped++;
      }
      Shelf.number(f.items);
      $('reader').close();replace([f],'browser');
    }catch(e){
      folderError=e.message==='declined'?'declined':e.message==='size'?'large':'failed';
      text('folderError',t(folderError));
    }finally{
      if(granted){
        try{await chrome.permissions.remove(permission);
          if(await chrome.permissions.contains(permission))status('permission',{},true);
        }catch{status('permission',{},true)}
      }
      busy=false;$('bar').disabled=$('read').disabled=false;
    }
  }
  if(extension){
    toggle('choose',true);toggle('extensionTip',true);$('import').classList.remove('primary');
    bind('choose',()=>choose());bind('read',()=>read(Shelf.folderId($('folderId').value)));
    bind('bar',()=>read('1'));
    $('reader').oncancel=e=>{if(busy)e.preventDefault()};
    $('folderId').onkeydown=e=>{if(e.key==='Enter')$('read').click()};
  }

  const escape=s=>s.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function portable(items){
    const title=escape(name(active()));
    const cards=items.map(i=>{
      const tooltip=escape(i.title+' — '+i.url+(i.total>1?' · '+t('same',{n:i.ordinal,total:i.total}):''));
      return '<dt><a href="'+escape(i.url)+'" data-color="'+i.color+'" data-symbol="'+i.symbol+'" title="'+tooltip+'" aria-label="'+tooltip+'" rel="noopener noreferrer" target="_blank">'+Art.glyph(i.symbol)+'<span dir="auto">'+escape(i.title)+'</span></a></dt>';
    });
    return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'"><meta name="referrer" content="no-referrer"><title>'+title+'</title><style>'+
      'body{background:#0b1324;color:white;font:16px/1.5 system-ui;margin:6% auto;max-width:80%;overflow-wrap:anywhere}h3{font-size:32px;margin:0}p{color:#b5c9e4}dl{display:flex;gap:22px;flex-wrap:wrap;margin:40px 0}a{position:relative;color:white;display:grid;place-items:center;border-radius:15px;width:64px;height:64px}svg{width:36px}a:hover,a:focus{outline:3px solid #69e6f7;outline-offset:4px}span{position:absolute;width:1px;height:1px;overflow:hidden}a:hover:after,a:focus:after{content:attr(title);position:fixed;left:0;right:0;bottom:0;background:#172944;padding:16px;text-align:center;pointer-events:none;max-height:30vh;overflow:hidden;z-index:1}'+
      ['#2473e6','#7850ea','#018590','#5055d8','#008563','#9836cb'].map((c,n)=>'a[data-color="'+n+'"]{background:'+c+'}').join('')+
      '</style><body><h3>'+title+'</h3><dl>'+cards.join('\n')+'</dl><p>'+t('portable')+'</p></body></html>';
  }
  bind('export',()=>{
    try{
      const entries=Shelf.view(active().items,sort.value,'');
      const blob=new Blob([portable(entries)],{type:'text/html;charset=utf-8'});
      if(blob.size>Shelf.MAX)throw Error('size');
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download='Bookmark-shelf.html';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      status('download',{n:entries.length});
      if(folders.length===1)dirty=false;
    }catch{status('saveFail',{},true)}
  });
  bind('help',()=>$('guide').showModal());
  for(const b of document.querySelectorAll('.close'))b.onclick=()=>{
    if(!busy||b.closest('dialog')!==$('reader'))b.closest('dialog').close();
  };
  const palette=$('commands'), input=palette.querySelector('input');
  let result=0;
  function results(){
    result=0;
    const choices=['choose','import','export','demo','folder','search','sort','compact','open','reset','more','earlier','later','help','en','zh'];
    const list=[];
    for(const id of choices){
      const el=$(id);
      if(!el.getClientRects().length||el.disabled)continue;
      const label=el.getAttribute('aria-label')||el.textContent;
      if(!label.toLowerCase().includes(input.value.trim().toLowerCase()))continue;
      const b=document.createElement('button');
      b.textContent=label;b.setAttribute('aria-current',String(!list.length));
      b.onclick=()=>{palette.close();el.focus()};
      list.push(b);
    }
    $('results').replaceChildren(...list);
    if(!list.length)text('results',t('none'));
  }
  function find(){
    input.value='';results();palette.showModal();input.focus();
  }
  bind('find',find);
  input.oninput=results;
  input.onkeydown=e=>{
    const rows=$('results').children;
    if(!rows.length)return;
    if(e.key==='Enter'){e.preventDefault();rows[result].click()}
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();rows[result].setAttribute('aria-current','false');
      result=(result+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length;
      rows[result].setAttribute('aria-current','true');rows[result].scrollIntoView({block:'nearest'});
    }
  };
  palette.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();palette.close()}});
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
    if(e.altKey&&(e.code==='Slash'||e.key==='/')){e.preventDefault();find();return}
    if(e.altKey)return;
    if(e.key==='/'&&e.target!==search){e.preventDefault();search.focus();search.select();return}
    if(e.key==='Escape'&&search.value){e.preventDefault();resetSearch();return}
    if(!selected)return;
    if(e.target===search){
      if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();select(shown[0],true)}
      return;
    }
    if(!grid.contains(e.target))return;
    if(e.key==='Enter'){e.preventDefault();if(!e.repeat)$('open').click();return}
    const cols=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols,Home:-shown.length,End:shown.length}[e.key];
    if(offset!==undefined){
      e.preventDefault();
      const n=Math.min(shown.length-1,Math.max(0,shown.indexOf(selected)+offset));
      select(shown[n],true);
    }
  });
  for(const el of document.querySelectorAll('[data-i]'))el.innerHTML=Art.icon(el.dataset.i);
  $('wave').innerHTML=Art.wave();
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  translate(saved,false);sample();
})();
