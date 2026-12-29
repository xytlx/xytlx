function viewer(panel, local, initial, saveLanguage, end, signal) {
  const core = galleryCore();
  let lang = core.language(initial);
  const t = (key, n) => strings[lang][key].replace('{n}', n ?? '');
  const q = sel => panel.querySelector(sel);
  const el = (tag, parent, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.append(e);
    return e;
  };
  const on = (node, event, handler, opts = {}) => node.addEventListener(event, handler, {...opts,signal});
  const svg = (path, parent) => {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns,'svg');
    const p = document.createElementNS(ns,'path');
    s.setAttribute('viewBox','0 0 24 24');
    s.setAttribute('aria-hidden','true');
    p.setAttribute('d',path); s.append(p); parent.append(s);
  };
  const paths = {
    choose:'M3 7h7l2 2h9v11H3z M3 7V4h7l2 2h7v3',
    save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    lang:'M3 7h11M8 4v3m3 0c0 6-5 10-8 11m2-8 5 5m2 5 5-13 5 13m-8-4h6',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3h.01',
    clear:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    sheet:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    detail:'M3 4h18v16H3z M3 17l6-6 4 4 2-2 6 6 M15 9h.1',
    actions:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    close:'M5 5l14 14M5 19 19 5', previous:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
    local:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v1',
    jump:'M10 5 3 12l7 7M3 12h13a5 5 0 0 0 5-5V4',
    again:'M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5M9 9h6v6H9z'
  };
  function label(node, key) { node.dataset.text=key; node.textContent=t(key); return node; }
  function button(parent,id,icon=id,only=false,key=id) {
    const b=el('button',parent,only?'square':'');
    b.id=id; b.type='button'; b.dataset.label=key;
    if(paths[icon]) svg(paths[icon],b);
    if(!only) label(el('span',b),key);
    return b;
  }
  function brand(where) {
    const mark=el('span',where,'brand');
    const icon=new DOMParser().parseFromString(logo,'image/svg+xml').documentElement;
    icon.setAttribute('aria-hidden','true'); mark.append(document.importNode(icon,true));
    el('strong',mark,'','LXGalleryPhlox');
  }
  const work=el(local?'main':'dialog',panel);
  work.id='work';
  if(!local) work.setAttribute('aria-label','LXGalleryPhlox');
  const top=el('header',work), bar=el('div',top,'line wrap');
  brand(bar);
  el('span',bar,'space');
  const utility=el('div',bar,'line tools');
  if(local) {
    const search=button(utility,'actions','actions',true);
    el('kbd',search,'','Alt /');
    button(utility,'help','help',true);
  }
  const langBtn=button(utility,'lang');
  const buttons=el('div',bar,'line buttons');
  if(local) {
    button(buttons,'choose').className='primary';
    button(buttons,'save').disabled=true;
  } else {
    button(buttons,'again');
    button(buttons,'jump').className='primary';
    button(buttons,'close','close',true);
  }
  const body=el('div',work,'body wrap');
  const caption=el('div',body,'line caption');
  const left=el('div',caption,'summary');
  const title=el('h1',left);
  const info=el('div',left,'line info');
  const src=el('span',info), amount=el('span',info);
  const options=el('div',caption,'line layout');
  const cols=el('label',options,'line cols');
  label(el('span',cols),'columns');
  const select=el('select',cols); select.id='columns';
  for (let n=1;n<=6;n++) select.add(new Option(String(n),String(n)));
  select.value='4';
  const group=el('div',options,'line switch');
  const gridBtn=button(group,'sheet'), viewBtn=button(group,'detail');
  if(local) button(options,'clear','clear',true);
  const notice=el('div',body,'line');notice.id='notice';notice.hidden=true;
  const message=el('span',notice);message.setAttribute('role','status');
  const dismiss=button(notice,'hideMessage','close',true,'dismiss');
  const empty=el('section',body);empty.id='empty';empty.hidden=true;
  if(local){
    svg(paths.detail,empty);label(el('h2',empty),'empty');label(el('p',empty),'formats');
    button(empty,'demo','again');
  }
  const grid=el('div',body); grid.id='grid';
  const large=el('div',body);large.id='large';large.hidden=true;
  const prev=button(large,'previous','previous',true);
  const stage=el('div',large,'stage');
  const next=button(large,'next','next',true);
  const foot=el('footer',work), bottom=el('div',foot,'line wrap');
  const position=el('span',bottom);position.id='position';position.setAttribute('aria-live','polite');
  const shortcuts=el('div',bottom,'line shortcuts');
  for (const [key,name] of [['← ↑ ↓ →','move'],['Enter','open'],['Esc',local?'back':'exit']]) {
    const bit=el('span',shortcuts,'line');
    el('kbd',bit,'',key);label(el('span',bit),name);
  }
  el('span',bottom,'space');
  const privateNote=el('div',bottom,'line privacy');
  svg(paths.local,privateNote);label(el('span',privateNote),local?'local':'snapshot');
  let items=[], index=0, detail=false, source=local?'source':'page', alertKey='', alertValue;
  const pad=n=>String(n).padStart(2,'0');
  let frames=[];
  function notify(key='',value) {
    alertKey=key;alertValue=value;
    notice.hidden=!key;message.textContent=key?t(key,value):'';
  }
  dismiss.onclick=()=>notify();
  function paint(parent,item,limit) {
    const c=el('canvas',parent);
    const scale=Math.min(1,limit/Math.max(item.w,item.h));
    c.width=Math.max(1,Math.round(item.w*scale));c.height=Math.max(1,Math.round(item.h*scale));
    c.setAttribute('aria-hidden','true');
    try {
      if (item.key && item.image.currentSrc!==item.key) throw Error();
      c.getContext('2d').drawImage(item.image,0,0,c.width,c.height);
    } catch {
      c.remove();label(el('span',parent),'loadFailed');
    }
  }
  function nameOf(item,i) {return item.name || t('file',i+1)}
  function updateLabels() {
    panel.lang=lang;
    if(local) document.documentElement.lang=lang;
    for(const e of panel.querySelectorAll('[data-text]')) e.textContent=t(e.dataset.text);
    for(const e of panel.querySelectorAll('[data-label]')) {
      const name=t(e.dataset.label);e.title=name;e.setAttribute('aria-label',name);
    }
    langBtn.lang=lang==='en'?'zh-CN':'en';
    if(q('#query')) q('#query').placeholder=t('actions');
    notify(alertKey,alertValue);
    for (let i=0;i<frames.length;i++) {
      const frame=frames[i], name=nameOf(items[i],i);
      frame.querySelector('.name').textContent=name;
      frame.title=name;
    }
    display(false);
  }
  function display(focus) {
    const item=items[index];
    amount.textContent=t(items.length===1?'single':'count',items.length);
    src.textContent=t(source);
    title.textContent=detail?nameOf(item,index):t('heading');
    title.title=title.textContent;
    if(detail) amount.textContent=item.w+' × '+item.h+' px';
    position.textContent=pad(item?index+1:0)+' / '+pad(items.length);
    select.disabled=!item || detail;
    gridBtn.setAttribute('aria-pressed',String(!detail));
    viewBtn.setAttribute('aria-pressed',String(detail));viewBtn.disabled=!item;
    large.hidden=!detail;grid.hidden=!item;empty.hidden=!!item;
    if(local) { q('#clear').disabled=!item;q('#save').disabled=!item; }
    body.classList.toggle('detail',detail);
    stage.replaceChildren();
    if(detail) {
      paint(stage,item,2400);
      prev.disabled=index===0;next.disabled=index===items.length-1;
    }
    frames.forEach((b,i)=>{
      b.tabIndex=i===index?0:-1;
      b.setAttribute('aria-current',String(i===index));
    });
    if (focus && item) {
      frames[index].focus({preventScroll:true});
      frames[index].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  }
  function show(i,full,focus=true) {
    if(!items[i]) return;
    index=i;detail=full;
    display(focus);
  }
  function columns() {
    if (!body.clientWidth) return +select.value;
    const max=body.clientWidth<640?2:body.clientWidth<900?3:body.clientWidth<1160?4:6;
    const n=Math.min(+select.value,max);
    grid.style.setProperty('--cols',n);
    for(const opt of select.options) opt.disabled=+opt.value>max;
    if (+select.value>max) select.value=String(n);
    return n;
  }
  function fill(list,kind,focus=false) {
    items=list;source=kind;index=0;detail=false;grid.replaceChildren();notify();
    frames=list.map((item,i)=>{
      const b=el('button',grid,'frame');b.type='button';b.dataset.index=i;
      const thumb=el('span',b,'thumb');
      paint(thumb,item,620);
      const line=el('span',b,'meta line');
      el('span',line,'num',pad(i+1));
      const name=nameOf(item,i);
      const caption=el('span',line,'name',name);caption.dir='auto';b.title=name;
      el('span',line,'size',item.w+' × '+item.h);
      b.onclick=()=>show(i,true);
      b.onfocus=()=>{if (index!==i) show(i,detail,false)};
      return b;
    });
    columns();display(focus);
  }
  function setLanguage(value) {lang=core.language(value);updateLabels()}
  langBtn.onclick=async()=>{
    setLanguage(lang==='en'?'zh-CN':'en');
    try {await saveLanguage(lang)} catch {notify('blocked')}
  };
  gridBtn.onclick=()=>show(index,false);viewBtn.onclick=()=>show(index,true);
  prev.onclick=()=>show(index-1,true);next.onclick=()=>show(index+1,true);
  select.onchange=columns;
  on(window,'resize',()=>{if (work.offsetWidth) columns()});
  on(panel,'keydown',event=>{
    if(event.altKey||event.metaKey||event.ctrlKey||event.target.closest('#guide,#finder')||(!local&&!work.open)) return;
    const key=event.key;
    if(key==='Escape') {
      if(detail) show(index,false);
      else if(!local) end();
      else if(alertKey) notify();
      else return;
    } else if(event.target.closest('.frame') && ['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(key)) {
      show(core.move(key,index,items.length,detail?1:columns()),detail);
    } else if(event.target.closest('.frame') && key==='Enter') {
      show(index,!detail);
    } else return;
    event.preventDefault();event.stopPropagation();
  });
  updateLabels();
  return {q,el,button,label,on,t,work,brand,fill,notify,updateLabels,setLanguage,
    get selected(){return items[index]},get items(){return items},get lang(){return lang}};
}
