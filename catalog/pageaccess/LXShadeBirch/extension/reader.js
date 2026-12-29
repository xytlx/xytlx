(async () => {
  'use strict';
  if(!/^https?:$/.test(location.protocol) || !document.body) {
    await chrome.runtime.sendMessage({type:'unsupported'});
    return;
  }
  if (globalThis.birchDesk) return globalThis.birchDesk();
  const mark = '.link-preview,.link-card,.preview-card,.status-card,.external-card,[data-link-preview],[data-testid="externalEmbed"]';
  const exclude = 'nav,button,form,textarea,input,select,summary,details,dialog,audio,video,iframe,object,embed,canvas,[contenteditable],[role="navigation"],[role="button"],[role="menu"],[role="menuitem"],[aria-hidden="true"],[hidden],[inert],.avatar,[data-avatar],[download]';
  const structural='main,article,section,header,footer,aside,figure,[role="article"],[role="main"],[role="feed"]';
  const cards = new Map();
  const hosts = new Set();
  let all=false, compact=false, t, lang, timer, stopped=false;
  const create=(tag,content,attrs={})=>{
    const el=document.createElement(tag);
    if(content) el.textContent=content;
    for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    return el;
  };
  function surface(key,style) {
    const el=create('div',null,{['data-lx-'+key]:''});
    el.style.cssText='all:initial!important;display:block!important;direction:ltr!important;'+style;
    return el.attachShadow({mode:'open'});
  }
  function inspect(el,prev){
    if (!['DIV','A','SPAN'].includes(el.tagName) || el.matches(structural) ||
        el.closest(exclude) || el.parentElement?.closest('a,'+mark) ||
        el.querySelector([mark,exclude,structural,'[tabindex]:not(a),[role="link"]:not(a)'].join(','))) return;
    const anchors=el.matches('a[href]')?[el]:el.querySelectorAll('a[href]');
    if(anchors.length!==1 || !el.querySelector('img,picture,.status-card__image,[data-preview-image]'))return;
    const a=anchors[0];
    const heading=el.querySelector('[data-preview-title],.status-card__title,.link-preview__title,.preview-title,h2,h3,h4,strong,[role="heading"]');
    if(!heading || el.querySelectorAll('img').length>1 || heading.closest(exclude) || el.textContent.length>1400 || el.querySelectorAll('p').length>2)return;
    const raw=a.getAttribute('href');
    const item=LXBirch.ref(raw?.startsWith('//')?location.protocol+raw:raw,heading.textContent);
    if(!item || item.host===location.hostname)return;
    if(!prev?.row) {
      const box=el.getBoundingClientRect();
      if(box.height<100 || box.width<160 || getComputedStyle(el).visibility!=='visible')return;
      item.height=Math.round(box.height);
    } else item.height=prev.height;
    return item;
  }

  const base='font:15px/1.45 "Segoe UI",system-ui,sans-serif;color:#273235;';
  const common='*{box-sizing:border-box}button,select{font:inherit;color:inherit;background:white;border:1px solid #a1abaa;border-radius:5px;cursor:pointer;padding:6px 10px;min-height:34px}button:hover,select:hover{background:#e2e9f8}button:focus-visible,a:focus-visible,select:focus-visible{outline:3px solid #1674ab;outline-offset:2px}button:disabled{cursor:default;opacity:.58}';
  const root=surface('panel','position:fixed!important;top:24px!important;right:24px!important;z-index:2147483647!important;width:min(368px,calc(100vw - 48px))!important;');
  const $=id=>root.getElementById(id);
  const panel=create('section',null,{role:'region'});
  root.append(create('style',common+
    'section{'+base+'width:100%;max-height:calc(100vh - 48px);overflow:auto;background:#fcfcfe;box-shadow:0 16px 46px #16273136;border:1px solid #a3a6a9;border-radius:10px}'+
    'header,.line{display:flex;justify-content:space-between;align-items:center;gap:6px}header{background:#263335;color:white;padding:12px 16px;border-bottom:3px solid #769be6;font-size:16px}header b{margin-right:auto}header button{background:transparent;border:1px solid #97a5a5;padding:3px 8px;color:white}header button:hover{background:#415458}'+
    '#body{padding:18px}h2{margin:0 0 9px;font: bold 26px Georgia,serif}.stats{color:#244ea0;font-weight:600}select{width:100%;margin-top:14px}#fold,#restore{width:100%;font-weight:600}#fold{margin-top:8px;background:#2356be;color:white;border-color:#2356be}#fold:hover{background:#6022a7}#list{max-height:31vh;overflow:auto;margin:10px 0}'+
    '.card{border-bottom:1px solid #d4d6d8;padding:9px 2px;gap:10px}.card button{font-size:14px;flex:none}.card div{min-width:0;overflow-wrap:anywhere;font-weight:600}.card small{display:block;color:#526365;font-weight:400}p{font-size:13px;color:#495658;margin:9px 0}#notice:empty{display:none}#en,#zh{font-size:13px}button[aria-pressed=true]{background:#283739;color:white}#save{font-size:13px;color:#526062}#languages{margin-top:14px;justify-content:start}'),panel);
  function btn(id,txt,fn){
    const button=create('button',txt,{id,type:'button'});
    button.onclick=e=>{if(e.isTrusted)fn()};
    return button;
  }
  const top=create('header'), body=create('div',null,{id:'body'});
  top.append(create('b','LXShadeBirch'),btn('move','⇄',()=>{
    const st=root.host.style, right=!!st.right;
    st.removeProperty(right?'right':'left');st.setProperty(right?'left':'right','24px','important');
  }),btn('min','−',()=>minimize(!compact)));
  function minimize(state){
    compact=state; body.hidden=state;
    $('min').textContent=state?'+':'−';
    $('min').setAttribute('aria-label',state?t.larger:t.smaller);
    $('min').setAttribute('aria-expanded',!state);
    $('min').title=state?t.larger:t.smaller;
  }
  const stats=create('div',null,{class:'line stats',role:'status'});
  stats.append(create('span','',{id:'total'}),create('span','',{id:'folded'}));
  const languages=create('div',null,{id:'languages',class:'line'});
  languages.append(create('button','English',{id:'en',lang:'en'}),create('button','简体中文',{id:'zh',lang:'zh-CN'}));
  body.append(create('h2','',{'data-text':'name'}),stats,create('div','',{id:'save'}),
    create('select','',{id:'site'}),btn('fold','',fold),create('div','',{id:'list'}),
    btn('restore','',restore),languages,create('p','',{'data-text':'privacy'}),create('p','',{'data-text':'hint'}),
    create('p','',{id:'notice',role:'status'}));
  panel.append(top,body);
  $('site').onchange=render;
  function reveal(el,item) {
    if(!item.row)return;
    item.row.host.remove();item.row=null;
    if(el.style.display==='none' && el.style.getPropertyPriority('display')==='important'){
      if(el.getAttribute('style')===item.mask) {
        if(item.was===null)el.removeAttribute('style');else el.setAttribute('style',item.was);
      } else if(item.display) el.style.setProperty('display',item.display,item.priority);
      else el.style.removeProperty('display');
    }
  }
  function rowText(item) {
    const a=item.row.querySelector('a'), button=item.row.querySelector('button');
    a.href=item.url;
    a.replaceChildren(create('b',item.title,{dir:'auto'}),create('span',item.host));
    button.textContent=t.expand;
    button.setAttribute('aria-label',t.expand+' · '+item.title);
    item.row.host.lang=lang;
  }
  function hide(el,item){
    if(item.row)return;
    const row=item.row=surface('row','width:100%!important;min-width:0!important;');
    const line=create('div'), a=create('a','',{rel:'noopener noreferrer',target:'_blank'});
    const expand=btn('expand','',()=>{
      reveal(el,item);render();
      el.querySelector('a[href]')?.focus({preventScroll:true});
      if(el.matches('a'))el.focus({preventScroll:true});
    });
    line.append(a,expand);
    row.append(create('style',common+'div{'+base+'display:flex;align-items:center;gap:12px;padding:7px 13px;margin:5px 0;background:#fcfdfe;border:1px solid #c6c8cb;border-top:2px solid #3f71d3}a{color:#263638;display:flex;align-items:baseline;gap:14px;flex:1;min-width:0;flex-wrap:wrap;text-decoration:none;overflow-wrap:anywhere}a:hover b{text-decoration:underline}span{font-size:13px;color:#31497a}button{font-size:14px;color:#1a4bac;border-color:#8ea3cf}'),line);
    rowText(item);
    item.was=el.getAttribute('style');item.display=el.style.display;item.priority=el.style.getPropertyPriority('display');
    el.before(row.host);el.style.setProperty('display','none','important');item.mask=el.getAttribute('style');
  }
  function fold(){
    const host=$('site').value;
    if(host)hosts.add(host);else all=true;
    for(const [el,item] of cards)if(!host||host===item.host)hide(el,item);
    render();
  }
  function render(){
    const site=$('site'), selected=site.value, list=$('list');
    const prev=list.scrollTop, focus=root.activeElement;
    const values=[...cards.values()];
    site.replaceChildren(...['',...new Set(values.map(i=>i.host))].map(v=>create('option',v||t.sites,{value:v})));
    site.value=selected;if(site.selectedIndex<0)site.value='';
    const folded=values.filter(i=>i.row);
    $('total').textContent=t.total.replace('{n}',values.length);
    $('folded').textContent=t.compact.replace('{n}',folded.length);
    const delta=folded.reduce((s,i)=>s+i.height-i.row.host.offsetHeight,0);
    $('save').textContent=delta>0?t.saving.replace('{n}',delta):'';
    $('fold').disabled=!cards.size;
    list.replaceChildren();
    if(!cards.size) list.append(create('p',t.empty));
    let idx=0;
    for(const [el,item] of cards){
      if(site.value && site.value!==item.host)continue;
      const line=create('div','',{class:'line card'}), title=create('div',item.title,{dir:'auto'});
      title.append(create('small',item.host));
      const label=item.row?t.expand:t.collapse;
      const button=btn('card'+idx++,label,()=>{
        if(item.row)reveal(el,item);else hide(el,item);
        render();
      });
      button.setAttribute('aria-label',label+' · '+item.title);line.append(title,button);list.append(line);
    }
    if(focus?.id.startsWith('card'))$(focus.id)?.focus({preventScroll:true});
    list.scrollTop=prev;
  }
  function scan(){
    if(stopped)return;
    if(!root.host.isConnected){restore();return}
    let changed=false;
    const found=new Set(document.querySelectorAll(mark));
    for(const [el,item] of cards) if(!found.has(el)){reveal(el,item);cards.delete(el);changed=true}
    for(const el of found){
      const prev=cards.get(el), fresh=inspect(el,prev);
      if(!fresh){
        if(prev){reveal(el,prev);cards.delete(el);changed=true}
        continue;
      }
      if(prev?.row && (prev.row.host.nextSibling!==el || el.style.display!=='none')) {
        reveal(el,prev);cards.delete(el);changed=true;continue;
      }
      if(prev && fresh.url===prev.url && fresh.title===prev.title)continue;
      const same=prev && fresh.url===prev.url;
      if(prev && !same)reveal(el,prev);
      const item=same?Object.assign(prev,fresh):fresh;
      cards.set(el,item);changed=true;
      if(item.row)rowText(item);
      else if(!same && (all||hosts.has(item.host)))hide(el,item);
    }
    if(changed)render();
  }
  const schedule=()=>{if(!timer)timer=setTimeout(()=>{timer=0;scan()},100)};
  const observer=new MutationObserver(records=>{
    if(!root.host.isConnected) return restore();
    for(const record of records) {
      const el=record.target.nodeType===1?record.target:record.target.parentElement;
      if(el===root.host || el?.hasAttribute('data-lx-row'))continue;
      if(record.type==='childList'||el?.closest(mark)||cards.has(el)||el?.querySelector(mark)){
        schedule();
        break;
      }
    }
  });
  function restore(){
    stopped=true; observer.disconnect();clearTimeout(timer);
    window.removeEventListener('resize',schedule);document.removeEventListener('load',schedule,true);
    for(const [el,item] of cards)reveal(el,item);
    cards.clear();root.host.remove();unsubscribe();delete globalThis.birchDesk;
  }
  globalThis.birchDesk=()=>{if(t){minimize(false);scan();$('min').focus()}};
  const unsubscribe=await birchLanguage(root,(messages,language)=>{
    t=messages;lang=language;
    panel.setAttribute('aria-label',t.name);
    $('fold').textContent=t.fold;$('restore').textContent=t.all;
    $('site').setAttribute('aria-label',t.site);
    $('move').title=t.move;$('move').setAttribute('aria-label',t.move);
    minimize(compact);
    for(const item of cards.values())if(item.row)rowText(item);
    render();
  });
  document.body.append(root.host);scan();
  $('site').focus({preventScroll:true});
  observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,
    attributeFilter:['href','class','style','tabindex','download','data-avatar','hidden','aria-hidden','role','data-link-preview','contenteditable','inert','data-testid','data-preview-title']});
  document.addEventListener('load',schedule,true);window.addEventListener('resize',schedule);
})();
