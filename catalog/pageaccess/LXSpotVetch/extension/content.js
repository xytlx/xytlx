(async () => {
  'use strict';
  if (globalThis.lxSpotClose) globalThis.lxSpotClose();
  const api=globalThis.SpotVetch;
  const words={
    en:{
      pick:'Choose a reading spot', held:'Position held', paused:'Paused', visiting:'Reading updates', lost:'Reading spot lost',
      choose:'Click a paragraph or post. Use the buttons below to select without a mouse.',
      none:'Scroll to a paragraph or post, then try again.',
      help:'Scroll freely to pause. Your spot stays marked until you stop.',
      away:'Scroll freely. Resume to return to your saved position.',
      read:'Your original spot is still marked. Return when ready.',
      removed:'The page removed or hid this item. Choose a new spot to continue.',
      new:'New above', jump:'View new', back:'Return to spot', resume:'Resume', pause:'Pause', stop:'Stop',
      use:'Anchor here', next:'Next block', pickAgain:'Choose again', move:'Move panel', page:'Main page', feed:'Scroll area',
      unsaved:'Preference unavailable. Language applies here until closed.', newGone:'New items are no longer available.'
    },
    'zh-CN':{
      pick:'选择阅读位置', held:'已锚定阅读位置', paused:'已暂停', visiting:'正在查看新内容', lost:'锚点已失效',
      choose:'点击一段文字或一条动态。也可以用下方按钮选择。',
      none:'请滚动到有正文或动态的位置再试。',
      help:'自由滚动即可暂停。停用前会保留锚点。',
      away:'可自由滚动。点击“恢复”回到原来的位置。',
      read:'已保留原阅读位置，读完后可随时返回。',
      removed:'网页移除或隐藏了这条内容，请重新选择阅读位置。',
      new:'上方新增', jump:'查看新增', back:'返回锚点', resume:'恢复', pause:'暂停', stop:'停用',
      use:'锚定此处', next:'下一条', pickAgain:'重新选择', move:'移动面板', page:'主页面', feed:'滚动区域',
      unsaved:'无法保存偏好，本次切换仍然有效。', newGone:'新增内容已不可用。'
    }
  };
  let lang='en', volatile=false, control=null, candidate=null, state={mode:'pick'};
  const host=document.createElement('lx-spot-vetch');
  host.style.cssText='all:initial!important;display:block!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important';
  const ui=host.attachShadow({mode:'open'});
  const style=document.createElement('style');
  style.textContent=`
    * {box-sizing:border-box}
    section {position:fixed;top:22px;right:22px;width:min(326px,calc(100vw - 44px));max-height:calc(100vh - 44px);overflow:auto;
      background:#fcfdfe;color:#1b2c40;box-shadow:0 7px 34px #162c4633,0 0 0 1px #142c451c;padding:19px;
      pointer-events:auto;font:15px/1.45 "Segoe UI","Microsoft YaHei",sans-serif;border-radius:9px}
    section.left{right:auto;left:22px}
    header,footer,.row,.count{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    header{justify-content:space-between;border-bottom:1px solid #c4cad1;padding-bottom:10px}
    strong{font:bold 19px Georgia,serif;color:#174ba2}
    h2{font:600 23px/1.25 Georgia,"Microsoft YaHei",serif;margin:17px 0 8px}
    p{margin:0 0 14px;color:#495667}
    button{color:#233852;font:600 14px/1.25 "Segoe UI","Microsoft YaHei",sans-serif;background:transparent;cursor:pointer;
      border-radius:5px;min-height:37px;border:1px solid #a4adba;padding:7px 12px}
    button:hover{background:#e9eff8}button:focus-visible{outline:3px solid #8234dd;outline-offset:2px}
    [aria-pressed=true]{color:#174ba2;text-decoration:underline;text-underline-offset:4px}
    header button,footer button{border:0;min-height:32px;padding:4px;font-size:13px}
    footer{justify-content:space-between;margin-top:12px}
    footer button:last-child{color:#7121cc}
    .count{justify-content:space-between;font-weight:600;margin:16px 0;color:#802be2}
    .count b{font:bold 26px Georgia}
    .row button{flex:auto}
    .row button:first-child{background:#174ba2;color:white;border-color:transparent}
    .row button[data-action=jump]{background:#8534e3}
    .row button:first-child:hover{filter:brightness(.88)}
    small{font-size:13px;color:#526172}
    .mark{position:fixed;pointer-events:none;box-shadow:inset 4px 0 #1959b4,inset 0 0 0 1px #1959b488;
      background:#317be510;border-radius:2px}
    .mark:before{content:'';position:absolute;left:0;top:0;width:19px;height:25px;
      background:#1959b4;clip-path:polygon(0 0,100% 0,100% 100%,50% 77%,0 100%)}
    .mark.new{box-shadow:inset 4px 0 #8534e3;background:#9a56e812}
    .mark.new:before{background:#8534e3}`;
  const panel=document.createElement('section');
  panel.setAttribute('aria-label','LXSpotVetch');
  const mark=document.createElement('div');
  mark.className='mark';
  ui.append(style,mark,panel);
  const signals=new AbortController();
  const on=(target,name,fn,passive=true)=>target.addEventListener(name,fn,{capture:true,passive,signal:signals.signal});
  function close() {
    signals.abort();
    control?.stop();
    host.remove();
    delete globalThis.lxSpotClose;
  }
  globalThis.lxSpotClose=close;
  try { lang=api.language((await chrome.storage.local.get('language')).language); }
  catch { volatile=true; }
  if (signals.signal.aborted) return;
  document.documentElement.append(host);
  function paint() {
    const picking=state.mode==='pick';
    const el=picking?candidate:state.mode==='visiting'?state.first:state.node;
    mark.hidden=!el || !el.isConnected || state.mode==='lost';
    if(mark.hidden) return;
    const r=el.getBoundingClientRect();
    const root=picking?api.rootFor(el):state.root;
    const bound=root===document.scrollingElement?{top:0,left:0,right:innerWidth,bottom:innerHeight}:root.getBoundingClientRect();
    const top=Math.max(r.top,bound.top), left=Math.max(r.left,bound.left);
    const h=Math.min(bound.bottom,r.bottom)-top,w=Math.min(bound.right,r.right)-left;
    mark.hidden=h<=0||w<=0;
    mark.className=state.mode==='visiting'?'mark new':'mark';
    Object.assign(mark.style,{top:top+'px',left:left+'px',width:w+'px',height:h+'px'});
  }
  const selector='article,[role="article"],li,[role="listitem"],p,blockquote,h1,h2,h3,section,div,pre';
  const ignored='input,button,textarea,select,form,[contenteditable]:not([contenteditable=false]),audio,video,nav,lx-spot-vetch,iframe';
  function eligible(el) {
    if (!el || el.closest(ignored)) return false;
    const r=el.getBoundingClientRect();
    return r.width>=70 && r.height>=14 && r.top<innerHeight && r.bottom>0 &&
      !['fixed','sticky'].includes(getComputedStyle(el).position) && el.checkVisibility();
  }
  function find(el) {
    if(!el?.closest || el.closest(ignored)) return null;
    let item=el.closest('article,[role="article"],li,[role="listitem"]');
    if(eligible(item) && item.getBoundingClientRect().height<innerHeight*.95) return item;
    item=el.closest(selector);
    return eligible(item) && item.getBoundingClientRect().height<=innerHeight*2?item:null;
  }
  function cycle() {
    const options=new Set();
    for (const x of [.42,.2,.7,.88]) for(let y=12;y<innerHeight;y+=26) {
      const el=find(document.elementFromPoint(innerWidth*x,y));
      if (el) options.add(el);
    }
    const all=[...options].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);
    candidate=all[(all.indexOf(candidate)+1)%all.length]||null;
    render();
  }
  function anchor() {
    if(!eligible(candidate)) return cycle();
    control?.stop();
    control=api.watch(candidate,update);
  }
  function update(s) {
    const changed=s.mode!==state.mode || s.count!==state.count || s.first!==state.first;
    state=s;
    if (changed) render(); else paint();
  }
  async function language(value) {
    lang=value;
    render();
    try {
      await chrome.storage.local.set({language:value});
      await chrome.runtime.sendMessage({language:value});
    } catch { volatile=true; render(); }
  }
  function render() {
    const w=words[lang], m=state.mode;
    const focused=ui.activeElement?.dataset.action;
    host.lang=lang;
    host.dataset.mode=m;
    host.dataset.count=state.count||0;
    panel.replaceChildren();
    function add(parent,tag,text) {
      const el=document.createElement(tag);
      if (text) el.textContent=text;
      parent.append(el);
      return el;
    }
    function btn(parent,key,fn,label=w[key]) {
      const b=add(parent,'button',label);
      b.dataset.action=key;
      b.onclick=e=>{ if (e.isTrusted) fn(); };
      return b;
    }
    const header=add(panel,'header');
    add(header,'strong','LXSpotVetch');
    const langs=add(header,'div');
    for(const [id,l,name] of [['en','en','English'],['zh','zh-CN','简体中文']]) {
      const b=btn(langs,id,()=>language(l),name);
      b.lang=l;
      b.setAttribute('aria-pressed',l===lang);
    }
    add(panel,'h2',w[m]);
    const text=m==='pick'?(candidate?w.choose:w.none):m==='lost'?w.removed:m==='visiting'?w.read:m==='paused'?w.away:w.help;
    add(panel,'p',text).setAttribute('role','status');
    if (volatile) add(panel,'small',w.unsaved);
    if (!['lost','pick'].includes(m)) {
      add(panel,'small',state.root===document.scrollingElement?w.page:w.feed);
      const count=add(panel,'div');
      count.className='count';
      count.setAttribute('aria-live','polite');
      add(count,'span',w.new);
      add(count,'b',String(state.count));
      if (state.count && !state.first) add(panel,'p',w.newGone);
    }
    const row=add(panel,'div');
    row.className='row';
    if (m==='pick') {
      if(candidate) btn(row,'use',anchor);
      btn(row,'next',cycle);
    } else {
      if (m==='visiting') btn(row,'back',()=>control.back());
      else if (state.first) btn(row,'jump',()=>control.jump());
      if(m==='held') btn(row,'pause',()=>control.pause());
      if(m==='paused') btn(row,'resume',()=>control.resume());
      btn(row,'pick',()=>{control?.stop(); state={mode:'pick'}; candidate=null; cycle();},w.pickAgain);
    }
    const footer=add(panel,'footer');
    btn(footer,'move',()=>{panel.classList.toggle('left');paint()});
    btn(footer,'stop',close);
    paint();
    if(focused) (panel.querySelector('[data-action="'+focused+'"]')||row.querySelector('button'))?.focus({preventScroll:true});
  }
  on(window,'pointermove',e=>{
    if(state.mode!=='pick'||e.target===host) return;
    const el=find(e.target);
    if(el && el!==candidate) {
      const first=!candidate;
      candidate=el;
      if(first) render(); else paint();
    }
  });
  on(window,'click',e=>{
    if(!e.isTrusted || state.mode!=='pick'||e.target===host || e.button!==0) return;
    const el=find(e.target);
    if(!el) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    candidate=el;
    anchor();
  },false);
  on(window,'keydown',e=>{if(e.key==='Escape' && state.mode==='pick') close()});
  on(window,'scroll',paint);
  on(window,'resize',paint);
  on(window,'pagehide',close);
  cycle();
  panel.querySelector('.row button')?.focus({preventScroll:true});
})();
