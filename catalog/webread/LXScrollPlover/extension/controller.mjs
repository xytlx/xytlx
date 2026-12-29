// Serialized by scripting.executeScript. No values or page pixels are sent to the site.
export function install(key,mode,labels){
  if(!/^https?:$/.test(location.protocol)||document.visibilityState!=='visible')return 'restricted'
  if(globalThis.__lxScrollSession)return 'busy'
  globalThis.__lxScrollSession=key
  const root=document.scrollingElement
  const events=new AbortController()
  const undo=[]
  const on=(event,fn)=>window.addEventListener(event,fn,{capture:true,signal:events.signal})
  let port,timer,picker,scroller,initial,original,frame,finished=false,selected
  const fixed=[]
  const arm=ms=>{clearTimeout(timer);timer=setTimeout(()=>end('expired'),ms)}
  function change(el,prop,value){
    const old=el.style.getPropertyValue(prop),priority=el.style.getPropertyPriority(prop)
    const originalStyle=el.getAttribute('style')
    el.style.setProperty(prop,value,'important')
    const applied=el.getAttribute('style')
    let restored=false
    function restore(){
      if(restored)return
      restored=true
      if(el.getAttribute('style')===applied){
        if(originalStyle===null)el.removeAttribute('style')
        else el.setAttribute('style',originalStyle)
      }else if(el.style.getPropertyValue(prop)===value&&el.style.getPropertyPriority(prop)==='important'){
        el.style.setProperty(prop,old,priority)
      }
    }
    undo.push(restore)
    return restore
  }
  function end(error){
    if(finished)return
    finished=true
    clearTimeout(timer)
    events.abort()
    chrome.runtime.onConnect.removeListener(connect)
    picker?.remove()
    if(original){
      scroller.scrollTo({left:original.left,top:original.top,behavior:'instant'})
      if(Math.abs(scroller.scrollTop-original.top)>1)error='restore'
    }
    while(undo.length)undo.pop()()
    delete globalThis.__lxScrollSession
    try{port?.postMessage({type:'end',error})}catch{}
  }
  on('pagehide',()=>end('switched'))
  on('visibilitychange',()=>{if(document.hidden)end('switched')})
  on('keydown',e=>{
    if(e.key==='Escape'&&e.isTrusted){e.preventDefault();e.stopImmediatePropagation();end('cancel')}
  })
  function rect(el){
    if(el===root)return {x:0,y:0,w:document.documentElement.clientWidth,h:document.documentElement.clientHeight}
    const r=el.getBoundingClientRect()
    return {x:r.left+el.clientLeft,y:r.top+el.clientTop,w:el.clientWidth,h:el.clientHeight}
  }
  function visible(el){
    const r=rect(el)
    return r.w>36&&r.h>=80&&r.x>=0&&r.y>=0&&r.x+r.w<=innerWidth&&r.y+r.h<=innerHeight
  }
  function pick(){
    const list=Array.from(document.querySelectorAll('body *')).filter(el=>
      el instanceof HTMLElement && el!==root && el.scrollHeight>el.clientHeight+1 &&
      /auto|scroll|overlay/.test(getComputedStyle(el).overflowY)&&visible(el))
    if(!list.length)return end('noPanel')
    picker=document.createElement('div')
    picker.style.cssText='all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;cursor:crosshair!important'
    const shadow=picker.attachShadow({mode:'closed'})
    const box=document.createElement('div'),help=document.createElement('div')
    box.style.cssText='position:absolute;box-shadow:0 0 0 4px #2359ed,0 0 0 100vmax #001e3544;pointer-events:none'
    help.style.cssText='position:absolute;top:16px;left:50%;transform:translateX(-50%);padding:12px 18px;background:#102456;color:white;border-radius:8px;font:600 15px system-ui;pointer-events:none'
    help.setAttribute('role','status')
    help.textContent=labels
    shadow.append(box,help)
    document.documentElement.append(picker)
    function highlight(el){
      selected=el
      const {x,y,w,h}=rect(el)
      Object.assign(box.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
    }
    function at(e){
      const matches=list.filter(el=>{
        const {x,y,w,h}=rect(el)
        return x<=e.clientX&&y<=e.clientY&&e.clientX<x+w&&e.clientY<y+h
      })
      return matches.at(-1)
    }
    function choose(){
      picker.remove()
      picker=null
      begin(selected)
    }
    highlight(list[0])
    on('pointermove',e=>{if(picker&&at(e))highlight(at(e))})
    on('click',e=>{
      if(!picker||!e.isTrusted)return
      e.preventDefault();e.stopImmediatePropagation()
      const el=at(e)
      if(el){highlight(el);choose()}
    })
    on('keydown',e=>{
      if(!picker||!e.isTrusted||!['Tab','Enter'].includes(e.key))return
      e.preventDefault();e.stopImmediatePropagation()
      if(e.key==='Enter')choose()
      else highlight(list[(list.indexOf(selected)+(e.shiftKey?-1:1)+list.length)%list.length])
    })
    arm(90000)
  }
  function measure(){
    return {...rect(scroller),total:scroller.scrollHeight,ratio:devicePixelRatio,vw:innerWidth,vh:innerHeight}
  }
  function intact(){
    const current=measure()
    return scroller.isConnected && Object.keys(initial).every(k=>initial[k]===current[k])
  }
  function begin(el){
    if(!el||!visible(el))return end('moved')
    scroller=el
    original={top:el.scrollTop,left:el.scrollLeft}
    if(el!==root){
      const r=el.getBoundingClientRect()
      if(Math.abs(r.width-el.offsetWidth)>1||Math.abs(r.height-el.offsetHeight)>1)return end('moved')
    }
    change(el,'scroll-behavior','auto')
    change(el,'scroll-snap-type','none')
    change(el,'overflow-anchor','none')
    for(const node of document.querySelectorAll('body *')){
      if(node===el||node.contains(el)||!(node instanceof HTMLElement))continue
      const style=getComputedStyle(node)
      if(style.position==='sticky' && el.contains(node)){
        change(node,'position','relative')
        for(const side of ['top','bottom','left','right'])change(node,side,'auto')
      }else if(style.position==='fixed' && node.getClientRects().length){
        const bounds=node.getBoundingClientRect()
        fixed.push({node,bottom:bounds.top>innerHeight/2})
      }
    }
    initial=measure()
    if(initial.total/Math.max(1,initial.h-48)>240)return end('large')
    next(0)
  }
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  const paint=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  async function next(top){
    try{
      arm(15000)
      scroller.scrollTo({left:original.left,top,behavior:'instant'})
      await paint()
      if(finished)return
      const y=scroller.scrollTop
      const final=y+initial.h>=initial.total-0.51
      for(const bar of fixed){
        const hide=scroller!==root|| (bar.bottom?!final:y>0)
        if(hide&&!bar.restore)bar.restore=change(bar.node,'opacity','0')
        else if(!hide&&bar.restore){bar.restore();bar.restore=null}
      }
      // Each step starts only after acknowledgement of the previous capture.
      await wait(540)
      await paint()
      if(finished)return
      if(!intact()||Math.abs(y-top)>1||scroller.scrollTop!==y)return end('moved')
      frame={...initial,yOffset:y,final}
      port.postMessage({type:'frame',frame})
    }catch{end('failed')}
  }
  function connect(p){
    if(p.name!==key||port||p.sender?.id!==chrome.runtime.id)return
    port=p
    port.onDisconnect.addListener(()=>end('cancel'))
    port.onMessage.addListener(m=>{
      if(finished)return
      if(m.type==='abort')return end(m.error)
      if(!frame||!intact()||scroller.scrollTop!==frame.yOffset)return end('moved')
      if(frame.final)return end(null)
      const top=Math.min(initial.total-initial.h,frame.yOffset+initial.h-48)
      frame=null
      next(top)
    })
    try{if(mode==='panel')pick();else begin(root)}catch{end('failed')}
  }
  chrome.runtime.onConnect.addListener(connect)
  arm(10000)
  return 'ready'
}
