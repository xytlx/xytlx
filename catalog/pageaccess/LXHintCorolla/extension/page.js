// One reader per explicitly activated top-level document, in Chrome's isolated world.
;(async () => {
  'use strict'
  if (globalThis.LXHintCorollaStop) { globalThis.LXHintCorollaStop(); return }
  const {reader,command,language}=globalThis.LXHintCorollaCore
  const prior=document.activeElement
  const abort=new AbortController()
  const on=(what,name,fn,capture=false)=>what.addEventListener(name,fn,{signal:abort.signal,capture})
  const host=document.createElement('div')
  host.setAttribute('data-lx-corolla','')
  host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;display:block!important'
  const shadow=host.attachShadow({mode:'open'})
  const get=id=>shadow.getElementById(id)
  const dict={
    en:{
      posts:'Articles',list:'List',choose:'Choose list',close:'Close',keys:'Keys',motion:'Key animation',at:'Reading',
      next:'Next',prev:'Previous',first:'First',end:'Last',mark:'Set mark',back:'Return',start:'Start',point:'Return point',
      empty:'No posts. Press G to choose a list or wait for articles.',none:'No posts. Scroll to load more or try another page.',
      lost:'Mark gone. Press M to set another.',noStart:'Starting post gone.',removed:'Post removed. Moved to a nearby post.',
      saved:'Return point saved.',returned:'Back at your mark.',started:'Back at the start.',top:'First post.',bottom:'Last post.',
      ready:'J and K move between posts.',chooseHelp:'Use arrows and Enter. Esc cancels.',position:'Post',of:'of',paused:'Language applies for this session only.'
    },
    'zh-CN':{
      posts:'文章',list:'列表',choose:'选择列表',close:'关闭',keys:'键位',motion:'按键动效',at:'正在阅读',
      next:'下一条',prev:'上一条',first:'首条',end:'末条',mark:'设返回点',back:'回跳',start:'回起点',point:'返回点',
      empty:'未找到帖子。按 G 选择列表或等待文章加载。',none:'未找到帖子。请滚动加载或换个网页。',
      lost:'返回点已消失。按 M 重新标记。',noStart:'起点已消失。',removed:'当前帖已移除，已移至相邻项。',
      saved:'返回点已保存。',returned:'已回到返回点。',started:'已回到起点。',top:'已到首条。',bottom:'已到末条。',
      ready:'按 J、K 切换帖子。',chooseHelp:'方向键选择，回车确认，Esc 取消。',position:'第',of:'条，共',paused:'语言仅在本次阅读生效。'
    }
  }
  let lang='en', nav, selected=null, groups=[], temporary=null, frame=0, scan=false, composing=false
  let message='ready', motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
  const fmt=i=>i<0?'—':String(i+1).padStart(2,'0')
  const t=()=>dict[lang]
  const buttons={next:'J',prev:'K',first:'Home',end:'End',mark:'M',back:'B',start:'S',choose:'G',close:'Esc'}
  function element(parent,name,id,text){
    const el=document.createElement(name)
    if(id)el.id=id
    if(text)el.textContent=text
    parent.append(el)
    return el
  }
  element(shadow,'style',null,STYLES())
  const ring=element(shadow,'div','ring')
  ring.setAttribute('aria-hidden','true')
  const tab=element(ring,'span','number')
  const panel=element(shadow,'section','panel')
  panel.setAttribute('aria-label','LXHintCorolla')
  const header=element(panel,'div','header')
  element(header,'strong',null,'LXHintCorolla')
  element(header,'button','keys')
  const reading=element(panel,'div','reading')
  element(reading,'strong','count')
  element(reading,'span','point')
  const live=element(panel,'div','live')
  live.setAttribute('role','status');live.setAttribute('aria-atomic','true')
  element(live,'span','spoken');element(live,'span','status')
  const controls=element(panel,'div','controls')
  for(const [name,key] of Object.entries(buttons)){
    const b=element(controls,'button',name)
    element(b,'span');element(b,'kbd',null,key)
    b.setAttribute('aria-keyshortcuts',key==='Esc'?'Escape':key)
    on(b,'click',event=>{if(event.isTrusted)doAction(name)})
  }
  const chooser=element(panel,'div','chooser')
  chooser.hidden=true
  const settings=element(panel,'div','settings')
  for(const [id,title] of [['en','English'],['zh','简体中文'],['motion','']]){
    const b=element(settings,'button',id,title)
    if(id!=='motion') b.lang=id==='en'?'en':'zh-CN'
    on(b,'click',async e=>{
      if(!e.isTrusted)return
      if(id==='motion'){motion=!motion;render();return}
      lang=b.lang;render()
      try { await chrome.storage.local.set({language:lang}) }
      catch {message='paused';render()}
    })
  }
  on(get('keys'),'click',()=>{panel.classList.toggle('small');render()})
  const watch=(changes,area)=>{
    if(area==='local'&&changes.language){lang=language(changes.language.newValue);render()}
  }
  const observer=new MutationObserver(()=>schedule(true))
  function restore(){
    if(temporary?.getAttribute('tabindex')==='-1')temporary.removeAttribute('tabindex')
    temporary=null
  }
  function stop(){
    observer.disconnect();resize.disconnect()
    abort.abort();cancelAnimationFrame(frame);restore()
    host.remove()
    try{chrome.storage.onChanged.removeListener(watch)}catch{}
    delete globalThis.LXHintCorollaStop
    if(prior?.isConnected && prior!==document.body)prior.focus({preventScroll:true})
    else if(document.activeElement!==document.body)document.activeElement?.blur()
  }
  globalThis.LXHintCorollaStop=stop
  const resize=new ResizeObserver(()=>schedule(false))
  const articles='article,[role="article"]'
  const lists='ul,ol,[role="list"]'
  function visible(el){
    if(!(el instanceof HTMLElement) || el.closest('[hidden],[inert],[aria-hidden="true"],[contenteditable]:not([contenteditable="false"])'))return false
    const r=el.getBoundingClientRect()
    return r.width>0 && r.height>0 && el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})
  }
  const listItems=group=>Array.from(group.children).filter(el=>el.matches('li,[role="listitem"]')&&visible(el))
  function find(){
    if(selected)return selected.isConnected && selected.matches(lists) ? listItems(selected):[]
    return Array.from(document.querySelectorAll(articles)).filter(el=>!el.parentElement?.closest(articles)&&visible(el))
  }
  function initial(items){
    const focused=items.findIndex(el=>el.contains(document.activeElement))
    if(focused>=0)return focused
    const limit=Math.min(100,innerHeight*.15)
    const i=items.findIndex(el=>{
      const r=el.getBoundingClientRect()
      return r.bottom>limit && r.top<innerHeight && r.left<innerWidth && r.right>0
    })
    return Math.max(0,i)
  }
  function refresh(){
    const items=find()
    if(!nav)nav=reader(items,initial(items))
    else {
      const lost=nav.update(items)
      if(lost){restore();message='removed'}
      else if(message==='empty' && items.length)message='ready'
    }
    if(!items.length)message='empty'
  }
  function schedule(check){
    scan ||= check
    if(!frame)frame=requestAnimationFrame(()=>{
      frame=0
      if(!host.isConnected){stop();return}
      if(scan){scan=false;refresh();render()}
      else position()
    })
  }
  function position(){
    const current=nav.current
    ring.hidden=!current
    if(!current)return
    const r=current.getBoundingClientRect()
    const side=innerWidth-r.right>312?'right':r.left>312?'left':'bottom'
    if(panel.dataset.side!==side)panel.dataset.side=side
    // Near the end of a document the browser cannot scroll the last item any higher.
    // Dock on the side with more vertical room if the lower edge is obstructed.
    const above=side==='bottom' && innerHeight-r.bottom<panel.offsetHeight+24 && r.top>innerHeight-r.bottom
    panel.toggleAttribute('data-above',above)
    const x=Math.max(4,r.left-4), y=r.top-4
    ring.style.cssText='left:'+x+'px;top:'+y+'px;width:'+Math.max(0,Math.min(innerWidth-4,r.right+4)-x)+'px;height:'+(r.height+8)+'px'
    tab.style.left=r.left>58?'-47px':'0px'
    tab.textContent=fmt(nav.index)
  }
  function render(){
    if(!nav)return
    const d=t()
    host.lang=lang
    for(const id of Object.keys(buttons))get(id).firstChild.textContent=d[id]
    get('keys').textContent=d.keys
    get('keys').setAttribute('aria-expanded',String(!panel.classList.contains('small')))
    get('motion').textContent=d.motion
    get('motion').setAttribute('aria-pressed',String(motion))
    for(const id of ['en','zh'])get(id).setAttribute('aria-pressed',String(get(id).lang===lang))
    const count=fmt(nav.index)+' / '+String(nav.size).padStart(2,'0')
    get('count').textContent=count
    get('point').textContent=d.point+'  '+fmt(nav.mark)
    const n=nav.index+1
    const spoken=nav.size?(lang==='en'?'Post '+n+' of '+nav.size+'. ':'第 '+n+' 条，共 '+nav.size+' 条。'):''
    const status=!chooser.hidden?d.chooseHelp:!nav.size?d.empty:(d[message]||d.ready)
    if(get('spoken').textContent!==spoken)get('spoken').textContent=spoken
    if(get('status').textContent!==status)get('status').textContent=status
    if(!chooser.hidden)labels()
    position()
  }
  function go(action){
    refresh()
    message=nav.move(action)
    restore()
    const el=nav.current
    if(el){
      if(!el.hasAttribute('tabindex')){temporary=el;el.setAttribute('tabindex','-1')}
      el.focus({preventScroll:true})
      resize.disconnect();resize.observe(el)
      const r=el.getBoundingClientRect()
      const bottom=innerHeight-(Math.max(r.left,innerWidth-r.right)<312?156:28)
      if(r.top<40||r.bottom>bottom || r.top>innerHeight){
        el.scrollIntoView({behavior:'instant',block:r.height>bottom-60?'start':'center',inline:'nearest'})
      }
    }
    render()
    if(motion && !matchMedia('(prefers-reduced-motion: reduce)').matches && get(action))
      get(action).animate([{background:'#ff8a42',color:'#151613'},{}],{duration:340,easing:'ease-out'})
  }
  function labels(){
    Array.from(chooser.children).forEach((el,i)=>{
      el.textContent=i?t().list+' '+i+' · '+listItems(groups[i]).length:t().posts
      el.setAttribute('aria-pressed',String(groups[i]===selected))
    })
  }
  function choose(){
    groups=[null,...Array.from(document.querySelectorAll(lists)).filter(e=>listItems(e).length>=2)]
    chooser.replaceChildren()
    for(const group of groups){
      const b=element(chooser,'button')
      on(b,'click',e=>{
        if(!e.isTrusted)return
        chooser.hidden=true;selected=group;nav=null;refresh();go(nav.index)
      })
    }
    chooser.hidden=false
    if(groups.length===1&&!nav.size)get('status').textContent=t().none
    render()
    chooser.children[Math.max(0,groups.indexOf(selected))].focus()
  }
  function doAction(name){
    if(name==='close'){stop();return}
    if(name==='choose'){choose();return}
    chooser.hidden=true;go(name)
  }
  function keyboard(e){
    if(!e.isTrusted || composing || e.defaultPrevented || e.isComposing || e.keyCode===229 ||
       e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || document.designMode==='on')return
    const path=e.composedPath()
    if(!path.includes(host) && path.some(el=>el instanceof Element && (el.isContentEditable ||
      el.matches('input,textarea,select,option,button,a[href],summary,video,audio,[role="button"],[role="link"],[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],[role="slider"],[role="menuitem"],[role="listbox"],[role="grid"],[role="switch"],[role="checkbox"],[role="radio"],[aria-multiline]'))))return
    if(!chooser.hidden){
      if(e.key==='Escape'){
        e.preventDefault();e.stopImmediatePropagation()
        chooser.hidden=true;render();get('choose').focus();return
      }
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();e.stopImmediatePropagation()
        const i=Array.from(chooser.children).indexOf(shadow.activeElement)
        chooser.children[(i+(e.key==='ArrowDown'?1:-1)+groups.length)%groups.length].focus()
      }
      return
    }
    const action=e.key.toLowerCase()==='g'&&!e.repeat?'choose':command(e)
    if(!action)return
    e.preventDefault();e.stopImmediatePropagation();doAction(action)
  }
  try{lang=language((await chrome.storage.local.get('language')).language)}catch{}
  if(abort.signal.aborted)return
  try{chrome.storage.onChanged.addListener(watch)}catch{}
  document.documentElement.append(host)
  refresh()
  if(nav.size)go(nav.index)
  else {render();get('choose').focus({preventScroll:true})}
  on(window,'keydown',keyboard,true)
  on(window,'compositionstart',()=>{composing=true},true)
  on(window,'compositionend',()=>{composing=false},true)
  on(window,'scroll',()=>schedule(false),true)
  on(window,'resize',()=>schedule(true))
  on(window,'pagehide',stop)
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,
    attributeFilter:['role','hidden','inert','aria-hidden','style','class','open']})
  function STYLES(){return `
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    #panel,#ring{position:fixed;display:block;direction:ltr;letter-spacing:normal;text-align:left;font:15px/1.4 "Segoe UI","Microsoft YaHei",sans-serif;color:#fcfcf8}
    #panel{pointer-events:auto;top:clamp(12px,14vh,155px);right:22px;background:#191a18;border-radius:15px;width:268px;max-width:calc(100vw - 24px);max-height:80vh;overflow:auto;padding:18px;box-shadow:0 12px 38px #12130f38;color-scheme:dark}
    #panel[data-side=left]{right:auto;left:22px}
    #header,#reading,#settings,button{display:flex;align-items:center;justify-content:space-between;gap:5px}
    #header strong{font-size:17px;letter-spacing:-.4px}
    #header strong:before{content:"";display:inline-block;width:12px;height:14px;background:#ff702b;clip-path:polygon(0 0,100% 50%,0 100%);margin-right:8px;vertical-align:-1px}
    #reading{border-top:1px solid #51524e;padding-top:14px;margin-top:14px}
    #count{font-size:26px;font-weight:650;letter-spacing:-.8px;font-variant-numeric:tabular-nums}
    #point{font-size:13px;color:#ffa773;font-weight:600}
    #live{color:#dedfda;font-size:13px;margin:6px 0 16px}
    #spoken{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
    #controls,#chooser:not([hidden]){display:grid;gap:5px;grid-template-columns:1fr 1fr}
    button{font:600 13px/1.4 "Segoe UI","Microsoft YaHei",sans-serif;cursor:pointer;min-height:34px;min-width:0;padding:5px 8px;border-radius:6px;color:inherit;background:#30312e;border:none}
    #close{grid-column:1/-1}
    kbd{color:#fafaf6;background:#1c1d1b;border:1px solid #70716a;border-radius:4px;min-width:23px;padding:2px 4px;font:600 12px/1.25 "Segoe UI",sans-serif;text-align:center}
    button:hover{background:#504f4a}
    button:focus-visible{outline:3px solid #ff863f;outline-offset:1px}
    button[aria-pressed=true]{background:#ff883f;color:#171815}
    #settings,#chooser:not([hidden]){margin-top:14px;padding-top:12px;border-top:1px solid #50514c}
    #settings button,#keys{padding:4px 7px;font-size:12px;min-height:30px}
    #motion[aria-pressed=true]{background:#393a36;color:white}
    #motion:before{content:"";height:7px;width:7px;border-radius:50%;border:1px solid #fff}
    #motion[aria-pressed=true]:before{background:#ff883f;border-color:#ff883f}
    #ring{outline:4px solid #ec590d;border:2px solid white;border-radius:12px;box-shadow:0 0 0 6px #171916;pointer-events:none}
    #number{position:absolute;top:18px;background:#191a18;color:#fff;width:44px;padding:8px 4px 8px 8px;border-radius:7px 0 0 7px;font-weight:700;border-left:5px solid #ff702b;font-variant-numeric:tabular-nums}
    #panel.small #controls button:not(#close):not(#choose),#panel.small #settings{display:none}
    #panel.small #close{grid-column:auto}
    #panel[data-side=bottom]{position:fixed;top:auto;bottom:10px;right:50%;transform:translateX(50%);width:760px;max-height:43vh;padding:10px 14px}
    #panel[data-side=bottom] #header,#panel[data-side=bottom] #reading,#panel[data-side=bottom] #settings{display:inline-flex;vertical-align:middle;padding:0;border:none;margin:0 14px 0 0;gap:8px}
    #panel[data-side=bottom] #count{font-size:17px}
    #panel[data-side=bottom] #live{margin:5px 0}
    #panel[data-side=bottom] #controls{display:flex;flex-wrap:wrap;gap:4px}
    #panel[data-side=bottom] #controls button{font-size:12px;padding:4px 6px;min-height:28px}
    #panel[data-side=bottom].small #settings{display:none}
    #panel[data-side=bottom][data-above]{top:10px;bottom:auto}
    @media(forced-colors:active){#panel,#ring,button{border:2px solid CanvasText}#ring{outline-color:Highlight}}
  `}
})()
