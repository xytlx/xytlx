'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const make=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!==undefined)n.textContent=text;
    return n;
  };
  const paths={
    book:'M3 5q4-2 9 1 5-3 9-1v15q-4-2-9 0-5-2-9 0ZM12 6v14',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
    upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
    download:'M12 3v13m-5-5 5 5 5-5M4 15v5h16v-5',
    plus:'M5 12h14M12 5v14', x:'M6 6l12 12M18 6 6 18',
    check:'m4 12 5 5L20 6',down:'m6 9 6 6 6-6',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
    sort:'M4 6h11M4 11h8m-8 5h5M18 8v12m-4-4 4 4 4-4',
    layers:'m3 8 9-5 9 5-9 5Zm0 4 9 5 9-5M3 16l9 5 9-5',
    file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4',
    plug:'m13 7 4-4m0 8 4-4M9 6l9 9m-8-8-4 4q-3 3 1 6t6 0l4-4M7 17l-4 4',
    refresh:'M4 10a8 8 0 1 1 1 7M4 5v6h6',copy:'M8 8h12v13H8ZM4 16V3h12',
    all:'M4 4h6v6H4Zm10 0h6v6h-6ZM4 14h6v6H4Zm10 0h6v6h-6Z',
    split:'M5 6h4l6 12h5m-4-4 4 4-4 4M5 18h4l6-12h5m-4-4 4 4-4 4'
  };
  function icon(key){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','ico');svg.setAttribute('aria-hidden','true');
    p.setAttribute('d',paths[key]);svg.append(p);return svg;
  }
  const label=(node,text)=>{node.setAttribute('aria-label',text);node.title=text;};
  const key='LXToolGannet.lang';
  let lang='en';
  try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN';}catch{}
  const tr=k=>(words[k]||messages[k])[Number(lang==='zh-CN')];
  let sharedOnly=false,idx=Gannet.index(demo),mode='demo',source,offset=0,alpha=true,files=[],failure,loading=false,timer;
  const picked=new Map(),opened=new Set(),size=12;
  const idOf=x=>JSON.stringify([x.source,x.name]);
  const example=JSON.stringify({source:'Desk',tools:[{name:'find',description:'Find a record',inputSchema:{type:'object'}}]},null,2);
  function say(key){
    clearTimeout(timer);$('notice').textContent=tr(key);
    timer=setTimeout(()=>$('notice').textContent='',3500);
  }
  function language(next,save=false){
    const y=scrollY;
    lang=next;
    if(save)try{localStorage.setItem(key,lang);}catch{}
    document.documentElement.lang=lang;document.title='LXToolGannet · '+tr('title');
    $('en').setAttribute('aria-pressed',lang==='en');$('zh').setAttribute('aria-pressed',lang==='zh-CN');
    document.querySelectorAll('[data-t]').forEach(n=>n.textContent=tr(n.dataset.t));
    document.querySelectorAll('[data-ico]').forEach(n=>n.replaceChildren(icon(n.dataset.ico),...(n.dataset.t?[tr(n.dataset.t)]:[])));
    label($('query'),tr('query'));$('query').placeholder=tr('query');
    for(const n of document.querySelectorAll('button.close[data-ico]'))label(n,tr('close'));
    for(const k of ['prev','next'])label($(k),tr(k));
    $('notice').textContent='';$('example').textContent=example;
    updateDialog();render();window.scrollTo(0,y);
  }
  function sourceButton(name,count){
    const b=make('button','source');
    b.setAttribute('aria-pressed',name===source);
    b.append(name?make('span','tick'):icon('all'),make('span','sourceName',name||tr('every')),make('span','number',count));
    b.onclick=()=>{
      source=name;offset=0;render();
      [...$('sources').children].find(n=>n.getAttribute('aria-pressed')==='true')?.focus({preventScroll:true});
    };
    return b;
  }
  function render(){
    $('mode').textContent=tr(mode);$('sourceN').textContent=idx.sources.length;
    $('sources').replaceChildren(sourceButton(undefined,idx.count),...idx.sources.map(x=>sourceButton(x.source,x.count)));
    $('stats').replaceChildren(...[['linked',idx.pageCount],['shared',idx.shared]].map(([k,n])=>{
      const row=make(k==='shared'?'button':'div');
      if(k==='shared'){
        row.id='shared';row.disabled=!n;row.setAttribute('aria-pressed',sharedOnly);
        row.onclick=()=>{sharedOnly=!sharedOnly;source=undefined;offset=0;render();$('shared').focus({preventScroll:true});};
      }
      row.append(make('span','',tr(k)),make('b','',n));return row;
    }));
    results();tray();
  }
  function tray(){
    $('selectedN').textContent=picked.size;
    $('empty').hidden=!!picked.size;$('clear').hidden=!picked.size;
    $('export').disabled=!picked.size;$('all').disabled=!idx.count;
    const fragment=document.createDocumentFragment();
    for(const [k,item] of picked){
      const li=make('li'),info=make('div'),b=make('button','flat');
      info.append(make('code','',item.name),make('span','',item.source));
      b.append(icon('x'));label(b,tr('remove')+' '+item.source+' / '+item.name);
      b.onclick=()=>{picked.delete(k);tray();($('chosen').querySelector('button')||$('query')).focus({preventScroll:true});};
      li.append(info,b);fragment.append(li);
    }
    $('chosen').replaceChildren(fragment);
    for(const b of document.querySelectorAll('.pick')){
      const active=picked.has(b.dataset.key);
      b.setAttribute('aria-pressed',active);b.replaceChildren(icon(active?'check':'plus'));
      label(b,tr(active?'remove':'add')+' '+JSON.parse(b.dataset.key).join(' / '));
    }
  }
  async function copy(pre){
    try{await navigator.clipboard.writeText(pre.textContent);say('copied');}
    catch{
      const range=document.createRange();range.selectNodeContents(pre);
      getSelection().removeAllRanges();getSelection().addRange(range);say('manual');
    }
  }
  function entry(item){
    const {source,name,description,shared}=item,tool=idx.get(source,name),key=idOf(item);
    const row=make('div','entry'),d=make('details'),summary=make('summary'),line=make('div','line');
    const title=make('div','name'),params=Object.keys(tool.inputSchema.properties||{});
    const sig='('+params.slice(0,3).join(', ')+(params.length>3?', …':'')+')';
    title.append(make('code','',name),make('code','args',sig));
    const origin=make('span','origin',source);
    if(shared){origin.prepend(icon('split'));origin.title=tr('sharedHint');origin.append(make('span','sr',tr('sharedHint')));}
    line.append(title,origin);
    const info=make('div','info');info.append(line);
    if(description)info.append(make('p','description',description));
    summary.append(icon('down'),info);d.append(summary);
    function detail(){
      if(d.children.length>1)return;
      const bar=make('div','defbar'),btn=make('button','flat'),pre=make('pre','definition',JSON.stringify(tool,null,2));
      pre.tabIndex=0;btn.append(icon('copy'),tr('copy'));btn.onclick=()=>copy(pre);
      bar.append(make('strong','',tr('schema')),btn);d.append(bar,pre);
    }
    if(opened.has(key)){d.open=true;detail();}
    d.ontoggle=()=>{if(!d.isConnected)return;if(d.open){opened.add(key);detail();}else opened.delete(key);};
    const b=make('button','pick');b.dataset.key=key;
    b.onclick=()=>{if(picked.has(key))picked.delete(key);else picked.set(key,{source,name});tray();};
    row.append(d,b);return row;
  }
  function results(){
    const query=$('query').value;
    const out=idx.search({source,query,limit:size,offset},alpha,sharedOnly);
    $('resultLabel').replaceChildren(tr(query||source||sharedOnly?'found':'count'),make('span','total',out.total));
    $('sort').replaceChildren(icon('sort'),tr(alpha?'alpha':'sort'));
    $('list').replaceChildren(...out.items.map(entry));
    $('noHits').hidden=out.total!==0;
    $('noHits').querySelector('p').textContent=tr(idx.count?'noHits':'empty');
    $('reset').hidden=!idx.count;
    $('pager').hidden=out.total<=size;$('prev').disabled=!offset;$('next').disabled=out.nextOffset===null;
    $('pages').textContent=(offset/size+1)+' / '+Math.ceil(out.total/size);
  }
  function reset(){
    sharedOnly=false;source=undefined;offset=0;$('query').value='';render();
  }
  function load(newIdx,newMode,append){
    idx=newIdx;mode=newMode;
    if(!append){picked.clear();opened.clear();}
    reset();say('done');
  }
  function updateDialog(){
    $('fileN').textContent=tr('fileN')+' · '+files.length;$('remove').hidden=!files.length;
    label($('remove'),tr('removeFiles'));$('problem').hidden=!failure;
    $('problem').textContent=failure?tr(failure.code)+(failure.where?'  '+failure.where:''):'';
    $('apply').textContent=tr(loading?'working':'load');
  }
  async function apply(){
    if(loading)return;
    const text=$('paste').value, fallback=$('fallback').value||undefined,append=$('append').checked;
    const batch=files.slice();
    if(append&&mode==='demo'&&!confirm(tr('sampleMix')))return;
    loading=true;failure=null;
    const controls=$('loader').querySelectorAll('button,input,textarea');
    controls.forEach(n=>n.disabled=true);updateDialog();
    try{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      Gannet.check(batch.length||text.trim(),'required');
      Gannet.check(batch.length<=1024 && batch.reduce((n,f)=>n+f.size,Gannet.bytes(text))<=Gannet.MAX,'SIZE');
      const pages=append?idx.export().pages:[];
      function add(raw){pages.push(...Gannet.pages(Gannet.parse(raw),fallback));}
      for(const file of batch){
        Gannet.check(/\.json$/i.test(file.name),'FILE');
        let raw;
        try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}catch{Gannet.check(false,'JSON');}
        add(raw);
      }
      if(text.trim())add(text);
      const next=Gannet.index({pages});
      if(!append&&(mode!=='demo'||picked.size)&&!confirm(tr('confirm')))return;
      const includesDemo=(append&&mode!=='local')||text===example;
      load(next,includesDemo?'mixed':'local',append);
      $('loader').close();files=[];$('paste').value='';$('fallback').value='';$('append').checked=false;
    }catch(e){failure=e.code&&Object.hasOwn({...messages,...words},e.code)?e:{code:'FORMAT'};}
    finally{loading=false;controls.forEach(n=>n.disabled=false);updateDialog();if(failure)$('paste').focus();}
  }
  function download(selected){
    const json=JSON.stringify(idx.export(selected?[...picked.values()]:undefined));
    const href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    const link=make('a');link.href=href;link.download=selected?'selection.json':'catalog.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(href),30000);say('output');
  }
  $('en').onclick=()=>language('en',true);$('zh').onclick=()=>language('zh-CN',true);
  $('query').oninput=()=>{offset=0;results();tray();};
  $('sort').onclick=()=>{alpha=!alpha;offset=0;results();tray();};
  $('reset').onclick=()=>{reset();$('query').focus();};
  $('clear').onclick=()=>{picked.clear();tray();$('query').focus();};
  for(const [id,delta] of [['next',size],['prev',-size]])$(id).onclick=()=>{
    offset+=delta;results();tray();$('sort').focus();
  };
  $('sample').onclick=()=>{if((mode==='demo'&&!picked.size)||confirm(tr('confirm')))load(Gannet.index(demo),'demo',false);};
  $('export').onclick=()=>download(true);$('all').onclick=()=>download(false);
  $('help').onclick=$('connect').onclick=()=>$('guide').showModal();
  $('import').onclick=()=>{$('loader').showModal();};
  $('loader').oncancel=e=>{if(loading)e.preventDefault();};
  for(const n of document.querySelectorAll('.close'))n.onclick=()=>n.closest('dialog').close();
  $('choose').onclick=()=>$('files').click();
  $('files').onchange=()=>{files=Array.from($('files').files);$('files').value='';updateDialog();};
  $('remove').onclick=()=>{files=[];updateDialog();};
  $('insert').onclick=()=>{if(!$('paste').value||confirm(tr('discard')))$('paste').value=example;};
  $('apply').onclick=apply;
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!document.querySelector('dialog[open]')&&e.target!==$('query')){
      e.preventDefault();$('query').focus();
    }
  });
  language(lang);
})();
