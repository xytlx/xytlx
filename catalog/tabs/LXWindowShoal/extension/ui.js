'use strict';
(() => {
  const $ = id=>document.getElementById(id);
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if(cls) el.className=cls;
    if(text!==undefined) el.textContent=text;
    return el;
  };
  const graphic = (name,cls) => {
    const el=node('i',cls);
    el.innerHTML=Art.icon(name);
    return el;
  };
  const key='LXWindowShoal.language';
  let lang='en';
  try { lang=Shoal.language(localStorage.getItem(key)); } catch {}
  let items=[], rows=[], win=0, index=0, busy=false, warning='', args={};
  const query=$('query');
  const practice=Source.practice;
  const pad=n=>String(n).padStart(2,'0');
  const t=(name,data={})=>words[lang][name].replace(/\{(\w+)\}/g,(_,k)=>data[k]);
  const title=(el,txt)=>{el.title=txt;el.setAttribute('aria-label',txt);};
  const focus=()=>query.focus({preventScroll:true});
  const notice=(code='',params={})=>{
    warning=code;
    args=params;
    $('notice').textContent=code?t(code,params):'';
    $('noticeBar').hidden=!code;
  };
  const audio=s=>s.muted?'muted':s.audible?'playing':'silent';
  const time=s=>{
    if(s.current) return t('current');
    if(!s.seen) return '—';
    const n=Math.max(0,Math.floor((Date.now()-s.seen)/60000));
    return n<1?t('now'):n<60?t('mins',{n}):n<1440?t('hours',{n:Math.floor(n/60)}):t('days',{n:Math.floor(n/1440)});
  };
  document.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=Art.icon(el.dataset.icon);});
  function labels() {
    document.documentElement.lang=lang;
    for(const id of ['en','zh']) $(id).setAttribute('aria-pressed',String(id===lang.slice(0,2)));
    for(const id of ['heading','preview','where','audio','fixed','move','confirm','cancel','done','guideTitle','keys','cancelled','unchanged','resume'])
      $(id).textContent=t(id);
    for(const id of ['clear','dismiss','refresh','sort','filter','windows']) title($(id),t(id));
    query.placeholder=t('query');
    query.setAttribute('aria-label',t('query'));
    $('results').setAttribute('aria-label',t('heading'));
    $('mode').textContent=t(practice?'practice':'live');
    $('guide').lastElementChild.textContent=t(practice?'install':'help');
    $('shortcut').textContent=t('start')+'   Alt + Shift + K';
    $('switch').firstElementChild.textContent=t('switch');
    for(const opt of document.querySelectorAll('option')) opt.textContent=t(opt.value);
    $('privacy').textContent=t('privacy');
    $('steps').replaceChildren();
    if(practice) {
      $('steps').append(node('p','',t('practiceNote')));
      for(const [name,icon] of [['extract','folder'],['extensions','sliders'],['load','load']]) {
        const item=node('div','step');
        item.append(graphic(icon),node('span','',t(name)));
        $('steps').append(item);
      }
    }
    notice(warning,args);
  }
  function languages(value,save) {
    lang=Shoal.language(value);
    if(save) try { localStorage.setItem(key,lang); } catch {}
    labels();
    render(true);
  }
  function rail() {
    const nav=$('windows'), old=nav.scrollTop;
    const map=new Map(items.map(t=>[t.win,t.number]));
    const buttons=document.createDocumentFragment();
    for(const [id,n] of [[0,0],...[...map.entries()].sort((a,b)=>a[1]-b[1])]) {
      const button=node('button');
      button.dataset.win=id;
      button.setAttribute('aria-pressed',String(win===id));
      title(button,id?t('win',{n:pad(n)}):t('all'));
      button.append(graphic(id?'windows':'grid'),node('span','',id?pad(n):t('all')));
      button.addEventListener('click',()=>{
        win=id;
        notice();
        render();
        focus();
      });
      buttons.append(button);
    }
    nav.replaceChildren(buttons);
    nav.scrollTop=old;
  }
  function row(tab,i) {
    const el=node('div','row'+(tab.current?' current':''));
    el.id='tab-'+tab.id;
    el.setAttribute('role','option');
    el.setAttribute('aria-selected','false');
    el.setAttribute('aria-label',[tab.title,tab.host,t('win',{n:tab.number}),t(audio(tab)),t(tab.pinned?'pinned':'loose'),time(tab)].join(', '));
    const logo=node('div','symbol');
    logo.innerHTML=Art.symbol(tab,practice);
    const text=node('div','names');
    const name=node('div','rowTitle',tab.title);
    name.dir='auto';
    text.append(name,node('div','domain',tab.host));
    const badges=node('div','badges');
    if(tab.muted||tab.audible) {
      const ico=graphic(tab.muted?'mute':'sound',audio(tab));
      ico.title=t(audio(tab));
      badges.append(ico);
    }
    if(tab.pinned) {
      const pin=graphic('pin','pinned');
      pin.title=t('pinned');
      badges.append(pin);
    }
    const stamp=node('span','time',time(tab));
    stamp.title=t('time')+' · '+time(tab);
    el.append(logo,text,badges,node('span','number','W'+pad(tab.number)),stamp);
    el.addEventListener('click',()=>{if(!busy){choose(i);focus();}});
    return el;
  }
  function choose(next,scroll=true) {
    const old=$('results').children[index];
    if(old) old.setAttribute('aria-selected','false');
    index=next;
    const tab=rows[index];
    $('switch').disabled=!tab||busy;
    $('details').hidden=!tab;
    $('placeholder').hidden=!!tab;
    $('position').textContent=tab ? pad(index+1)+' / '+pad(rows.length) : '—';
    if(!tab) {
      query.removeAttribute('aria-activedescendant');
      $('title').textContent=$('host').textContent='';
      return;
    }
    const el=$('results').children[index];
    el.setAttribute('aria-selected','true');
    query.setAttribute('aria-activedescendant',el.id);
    if(scroll) {
      const box=$('results');
      const top=el.offsetTop;
      if(top<box.scrollTop) box.scrollTop=top;
      else if(top+el.offsetHeight>box.scrollTop+box.clientHeight) box.scrollTop=top+el.offsetHeight-box.clientHeight;
    }
    $('title').textContent=tab.title;
    $('title').title=tab.title;
    $('host').textContent=tab.host;
    $('host').title=tab.host;
    $('symbol').innerHTML=Art.symbol(tab,practice);
    $('scene').innerHTML=Art.scene(tab,items);
    $('address').textContent=t('address',{w:pad(tab.number),i:pad(tab.index+1)});
    $('sound').textContent=t(audio(tab));
    $('pin').textContent=t(tab.pinned?'pinned':'loose');
  }
  function render(keep=false) {
    const id=keep?rows[index]?.id:null;
    const box=$('results'), old=box.scrollTop;
    if(!items.some(t=>t.win===win)) win=0;
    rail();
    rows=Shoal.find(items,{win,query:query.value,filter:$('filter').value,order:$('sort').value});
    $('clear').hidden=!query.value;
    $('slash').hidden=!!query.value;
    $('count').textContent=t('count',{n:rows.length,total:items.length});
    box.replaceChildren(...rows.map(row));
    box.hidden=!rows.length;
    $('empty').hidden=!!rows.length;
    $('empty').querySelector('strong').textContent=t(items.length?'none':'noWeb');
    $('empty').querySelector('span').textContent=t(items.length?'hint':'openWeb');
    $('reset').textContent=t(items.length?'reset':'retry');
    box.scrollTop=keep?old:0;
    choose(rows.length?Math.max(0,rows.findIndex(r=>r.id===id)):-1,!keep);
  }
  function lock(state) {
    busy=state;
    $('toolbar').inert=state;
    $('work').inert=state;
    $('work').setAttribute('aria-busy',String(state));
    $('switch').disabled=state||!rows.length;
  }
  async function load(message='',params={}) {
    lock(true);
    notice('loading');
    try {
      const result=await Source.load();
      items=result.items;
      notice(message||result.warning,params);
    } catch { items=[];notice('failed'); }
    lock(false);
    render();
    focus();
    document.body.dataset.ready='yes';
  }
  function clearAll() {
    query.value='';
    win=0;
    $('filter').value='any';
    $('sort').value='recent';
  }
  async function commit() {
    const tab=rows[index];
    if(!tab||busy) return;
    lock(true);
    const message=await Source.jump(tab);
    if(!message) return;
    if(message==='switched') clearAll();
    await load(message,{title:tab.title,w:pad(tab.number)});
  }
  function cycle(delta) { if(rows.length) choose(Shoal.step(index,delta,rows.length)); }
  function resume() { if($('paused').open) $('paused').close();focus(); }
  function cancel() {
    if(busy) return;
    if(!practice) { Source.cancel();return; }
    clearAll();notice();render();$('paused').showModal();
  }
  for(const id of ['en','zh']) $(id).onclick=event=>{
    languages(id==='zh'?'zh-CN':'en',true);
    if(event.detail) focus();
  };
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null) languages(e.newValue,false);});
  $('guide').onclick=()=>$('help').showModal();
  $('done').onclick=()=>$('help').close();
  $('help').onclose=focus;
  $('resume').onclick=resume;
  $('paused').onclose=focus;
  $('clear').onclick=()=>{query.value='';notice();render();focus();};
  $('dismiss').onclick=()=>{notice();focus();};
  $('refresh').onclick=()=>load();
  $('reset').onclick=()=>{clearAll();if(!items.length) load();else {notice();render();focus();}};
  $('switch').onclick=commit;
  $('sort').onchange=$('filter').onchange=()=>{notice();render();focus();};
  query.oninput=()=>{notice();render();};
  document.addEventListener('keydown',event=>{
    if(event.isComposing||event.keyCode===229||$('help').open||busy) return;
    const k=event.key;
    if(practice && event.altKey && event.shiftKey && event.code==='KeyK') {
      event.preventDefault();resume();return;
    }
    if($('paused').open||event.ctrlKey||event.metaKey||event.altKey) return;
    if(k==='Escape') { event.preventDefault();cancel();return; }
    if(event.target.tagName==='SELECT'||event.target===$('title')) return;
    if(k==='/' && event.target!==query) { event.preventDefault();focus();return; }
    if(k==='ArrowDown'||k==='ArrowUp'){
      event.preventDefault();focus();cycle(k==='ArrowDown'?1:-1);
    } else if (k==='Enter' && event.target===query) {
      event.preventDefault();
      if(!event.repeat) commit();
    }
  });
  labels();
  load();
})();
