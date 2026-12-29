async function startPage(){
  const slot=Symbol.for('LXGalleryPhlox.session');
  if(globalThis[slot]) { globalThis[slot]();return }
  const original={x:scrollX,y:scrollY,focus:document.activeElement};
  const stop=new AbortController();
  const host=document.createElement('lx-gallery-phlox');
  const root=host.attachShadow({mode:'open'});
  const sheet=new CSSStyleSheet();
  sheet.replaceSync(styleText);
  root.adoptedStyleSheets=[sheet];
  const panel=document.createElement('div');panel.id='panel';root.append(panel);
  let observer,frame=0,storageListener;
  function exit(target){
    if(stop.signal.aborted)return;
    stop.abort();cancelAnimationFrame(frame);
    observer?.disconnect();
    try { if(storageListener) chrome.storage.onChanged.removeListener(storageListener) } catch {}
    root.querySelector('dialog[open]')?.close();
    host.remove();delete globalThis[slot];
    if(original.focus?.isConnected) original.focus.focus?.({preventScroll:true});
    if(target?.isConnected)target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    else window.scrollTo({left:original.x,top:original.y,behavior:'instant'});
  }
  globalThis[slot]=exit;
  try {
    let pref;
    try {pref=(await chrome.storage.local.get('lang')).lang}catch {}
    if(stop.signal.aborted)return;
    const ui=viewer(panel,false,pref,value=>chrome.storage.local.set({lang:value}),exit,stop.signal);
    const {q,on,work,el,fill,button,label,notify,t}=ui;
    const picker=el('div',panel);picker.id='picker';
    const outline=el('div',picker);outline.id='outline';
    const rack=el('div',picker,'line');rack.id='tools';
    const instructions=el('div',rack,'pickText');
    const lead=label(el('strong',instructions),'pick');
    label(el('small',instructions),'pageTip');
    const controls=el('div',rack,'line controls');
    const minus=button(controls,'narrower'),plus=button(controls,'wider');
    const scan=button(controls,'scan','sheet');scan.className='primary';
    const lang=q('#lang'),close=q('#close'),utility=lang.parentElement,actions=close.parentElement;
    const notice=q('#notice'),body=notice.parentElement;
    const core=galleryCore();
    const active=()=>!stop.signal.aborted;
    const fit=el('span',outline);
    let chain=[],level=-1,busy=false;
    const selected=()=>chain[level];
    function updateOutline(){
      const current=selected();
      const valid=!!current?.isConnected;
      minus.disabled=!valid||level===0||busy;plus.disabled=!valid||level===chain.length-1||busy;
      scan.disabled=!valid||busy;outline.hidden=!valid;
      label(lead,valid?'adjust':'pick');
      if(!valid)return;
      const r=current.getBoundingClientRect();
      Object.assign(outline.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px'});
      fit.textContent=t('region')+' · '+current.tagName.toLowerCase();
      fit.style.top=Math.max(0,Math.min(r.height-27,-r.top+4))+'px';
    }
    function schedule(){
      if(frame||work.open)return;
      frame=requestAnimationFrame(()=>{frame=0;updateOutline()});
    }
    function aim(node){
      if(!node||busy)return;
      notify();
      chain=[];
      for(let p=node;p&&p!==document.documentElement;p=p.parentElement){
        if(p===host)break;
        const b=p.getBoundingClientRect();
        if(b.width>=12&&b.height>=12)chain.push(p);
      }
      const topic=chain.findIndex(el=>el.matches('article,[role="article"],section,[role="region"],main'));
      const parent=chain.findIndex(el=>el.matches('div,ul,ol,figure,table,body'));
      level=topic>=0?topic:Math.max(0,parent);
      updateOutline();
      (scan.disabled ? close : scan).focus({preventScroll:true});
    }
    function under(x,y){
      picker.hidden=true;
      const node=document.elementFromPoint(x,y);
      picker.hidden=false;
      return node;
    }
    function choose(){
      if(work.open)work.close();
      fill([],'page');chain=[];level=-1;
      rack.append(lang,close);picker.append(notice);
      picker.hidden=false;updateOutline();
      close.focus({preventScroll:true});
    }
    function displayed(img){
      if(!img.isConnected||!img.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))return false;
      const rect=img.getBoundingClientRect();
      let {top,bottom,left,right}=rect;
      if(rect.width<24||rect.height<24||right+scrollX<=0||bottom+scrollY<=0)return false;
      for(let p=img;p;p=p.parentElement){
        if(p.hidden||p.inert||p.getAttribute('aria-hidden')?.toLowerCase()==='true')return false;
        const css=getComputedStyle(p);
        if(css.visibility!=='visible'||Number(css.opacity)<.02||css.clipPath!=='none'||css.clip!=='auto'||css.contentVisibility==='hidden')return false;
        if(css.filter.includes('opacity(0)'))return false;
        if(p===img||p===document.documentElement||p===document.body)continue;
        if(css.overflowX!=='visible'||css.overflowY!=='visible'){
          const b=p.getBoundingClientRect();
          if(css.overflowX!=='visible'){left=Math.max(left,b.left);right=Math.min(right,b.right)}
          if(css.overflowY!=='visible'){top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom)}
        }
      }
      return right-left>=24 && bottom-top>=24;
    }
    async function collect(){
      const region=selected();
      if(!region?.isConnected||busy)return;
      busy=true;updateOutline();notify('reading');close.focus({preventScroll:true});
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if(!active())return;
      try {
        const images=region.matches('img')?[region]:region.querySelectorAll('img');
        const {items,more}=core.collect(images,displayed);
        if(!items.length){notify('emptyPage');return}
        const records=items.map(image=>({image,key:image.currentSrc,w:image.naturalWidth,h:image.naturalHeight,
          name:image.alt.trim().slice(0,300)}));
        picker.hidden=true;
        utility.append(lang);actions.append(close);body.insertBefore(notice,q('#empty'));
        work.showModal();fill(records,'page',true);
        if(more)notify('limitPage');
      } finally {busy=false;updateOutline()}
    }
    on(picker,'mousedown',event=>{if(event.target===picker)event.preventDefault()});
    on(picker,'click',event=>{
      if(event.target!==picker)return;
      event.stopPropagation();event.preventDefault();aim(under(event.clientX,event.clientY));
    });
    for(const type of ['click','pointerdown','pointerup','mousedown','mouseup','keyup'])on(panel,type,e=>e.stopPropagation());
    on(panel,'keydown',e=>{
      e.stopPropagation();
      if(e.defaultPrevented||work.open)return;
      if(e.key==='Escape'){e.preventDefault();exit()}
      else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        e.preventDefault();
        if(!selected())aim(under(innerWidth/2,innerHeight/2));
        else if(e.key==='ArrowUp')plus.click();
        else minus.click();
      }else if(e.key==='Tab'){
        const buttons=[...rack.querySelectorAll('button:enabled')];
        const offset=buttons.indexOf(root.activeElement)+(e.shiftKey?-1:1);
        buttons[(offset+buttons.length)%buttons.length].focus();e.preventDefault();
      }
    });
    on(work,'cancel',e=>{e.preventDefault();exit()});
    on(window,'pagehide',()=>exit());
    on(window,'scroll',schedule,{capture:true,passive:true});
    on(window,'resize',schedule);
    plus.onclick=()=>{level++;notify();updateOutline();if(plus.disabled)scan.focus({preventScroll:true})};
    minus.onclick=()=>{level--;notify();updateOutline();if(minus.disabled)scan.focus({preventScroll:true})};
    scan.onclick=collect;
    close.onclick=()=>exit();
    q('#again').onclick=choose;
    q('#jump').onclick=()=>{
      const item=ui.selected;
      if(!item || item.image.currentSrc!==item.key || !displayed(item.image)){notify('gone');return}
      exit(item.image);
    };
    on(lang,'click',schedule);
    storageListener=(changes,area)=>{
      if(area==='local' && changes.lang&&changes.lang.newValue!==ui.lang){
        ui.setLanguage(changes.lang.newValue);schedule();
      }
    };
    try{chrome.storage.onChanged.addListener(storageListener)}catch {}
    observer=new MutationObserver(()=>{if(!host.isConnected)exit()});
    document.documentElement.append(host);
    observer.observe(document.documentElement,{childList:true});
    ui.updateLabels();choose();
  } catch(error) {
    exit();throw error;
  }
}
