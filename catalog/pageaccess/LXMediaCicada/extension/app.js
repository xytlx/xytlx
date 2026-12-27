;(async function () {
  'use strict'
  const film=globalThis.LXFilm, ext=!film
  if (ext && globalThis.LXCicada?.resume()) return
  if (ext && !['http:','https:'].includes(location.protocol)) throw Error('Unsupported page')
  const {html,css,messages,icons}=globalThis.LXView, core=globalThis.LXCues
  const key='LXMediaCicada.lang'
  const host=document.createElement('lx-media-cicada')
  const root=ext?host.attachShadow({mode:'closed'}):document.body
  const style=document.createElement('style')
  style.textContent=css
  const ui=document.createElement('div')
  ui.className='lx '+(ext?'panel':'desk')
  // Only packaged, static markup and icons go into HTML sinks.
  ui.innerHTML=html
  const $=id=>ui.querySelector('#'+id)
  const caption=$('caption'),line=caption.firstElementChild
  let lang='en', msg='', video=null, candidates=[], source='', cues=[], offset=0, pairedOffset=0
  let currentName='', sample=false, subsSample=false, objectURL='', visible=true
  let dirty=false, generation=0, mediaGeneration=0, playing=false, seeking=false, frame=0, closed=false
  let cueNodes=[], highlighted=[], pageStart=0, filtered=[], currentIndex=-1
  const abort=new AbortController()
  const t=k=>messages[lang][k]
  const say=k=>{msg=k;$('notice').textContent=k?t(k):''}
  function label(id,k) {
    const b=$(id)
    b.dataset.a=k
    b.setAttribute('aria-label',t(k))
    b.title=t(k)
  }
  function symbol(id,k) {$(id).innerHTML=icons[k]}
  function cleanUp(){
    if(closed)return
    closed=true;generation++;mediaGeneration++
    cancelAnimationFrame(frame)
    abort.abort()
    if(objectURL) URL.revokeObjectURL(objectURL)
    if(ext){
      try{chrome.storage.onChanged.removeListener(changed)}catch{}
      host.remove()
      delete globalThis.LXCicada
    }
  }
  function changed(changes,area){
    if(area==='local' && changes.lang) setLanguage(changes.lang.newValue)
  }
  function setLanguage(code,persist=false){
    lang=code==='zh-CN'?'zh-CN':'en'
    ui.lang=lang
    if(!ext){
      document.documentElement.lang=lang
      document.title='LXMediaCicada · '+t('title')
    }
    ui.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t))
    ui.querySelectorAll('[data-a]').forEach(e=>{
      e.title=t(e.dataset.a);e.setAttribute('aria-label',e.title)
    })
    $('en').setAttribute('aria-pressed',lang==='en')
    $('zh').setAttribute('aria-pressed',lang==='zh-CN')
    $('query').placeholder=t('search')
    $('save').title=t('down')
    if(sample)$('film').textContent=t('film')
    if(subsSample){
      const scroll=$('list').scrollTop
      cues=sampleCues()
      search()
      $('list').scrollTop=scroll
    }
    if(ext)options()
    say(msg)
    displayName()
    if(!filtered.length) renderList()
    updateOffset()
    if(persist){
      try{
        if(ext) chrome.storage.local.set({lang}).catch(()=>{})
        else localStorage.setItem(key,lang)
      }catch{}
    }
  }
  function options(){
    const el=$('videos')
    el.replaceChildren(new Option(t('choose'),''))
    candidates.forEach((v,i)=>{
      const size=v.videoWidth?v.videoWidth+' × '+v.videoHeight:''
      const duration=Number.isFinite(v.duration)?clock(v.duration*1000):''
      const name=[t('video')+' '+(i+1),size,duration].filter(Boolean).join(' · ')
      el.add(new Option(name,String(i)))
    })
    el.selectedIndex=candidates.indexOf(video)+1
  }
  function scan(lost=false) {
    candidates=[...document.querySelectorAll('video')].filter(v=>v.isConnected)
    if(lost || !candidates.includes(video)){ video=null;source='';line.textContent='';sync() }
    options()
    say(lost?'lost':!candidates.length?'none':video?'':'pick')
    controls()
  }
  function controls(){
    const available=!!video, loaded=cues.length>0
    $('play').disabled=!available
    $('load').disabled=!available
    for(const id of ['reset','offset','toggle','save','remove','query','follow']) $(id).disabled=!loaded
    $('earlier').disabled=!loaded||offset<=-10000
    $('later').disabled=!loaded||offset>=10000
    $('toggle').setAttribute('aria-pressed',String(visible))
    label('toggle',visible?'hide':'show')
    const paused=!video||video.paused
    if(playing===paused){
      playing=!paused
      symbol('play',playing?'pause':'play')
      label('play',playing?'pause':'play')
    }
    if(!ext){
      $('volume').disabled=sample
      symbol('volume',sample||video?.muted?'mute':'sound')
      label('volume',sample?'silent':video?.muted?'sound':'mute')
    }
  }
  function displayName(){
    $('file').textContent=currentName||t('emptyTrack')
    $('file').title=currentName
    $('count').textContent=String(cues.length)
    $('format').textContent=currentName.split('.').pop().toUpperCase()
    $('format').hidden=!currentName
  }
  const clock=ms=>core.stamp(ms,'.',false).split('.')[0]
  const stamp=c=>core.stamp(c.start+offset,'.',false)
  const ms=()=>Math.round((video?.currentTime||0)*1000)
  const duration=()=>Number.isFinite(video?.duration)?Math.round(video.duration*1000):0
  function renderList(index=0){
    const list=$('list')
    highlighted=[]
    const start=Math.min(Math.max(0,index-80),Math.max(0,filtered.length-180))
    pageStart=start
    list.replaceChildren()
    if(!filtered.length){
      const empty=document.createElement('p')
      empty.textContent=t(cues.length?'miss':'emptyHint')
      list.append(empty)
    }
    function more(back){
      const el=document.createElement('button')
      el.textContent=back?'↑  …':'…  ↓'
      el.setAttribute('aria-label',t(back?'prev':'next'))
      el.onclick=()=>{
        renderList(back?start-80:start+245)
        $('follow').checked=false
        list.scrollTop=0
        list.querySelector('.cue')?.focus()
        sync()
      }
      list.append(el)
    }
    if(start)more(true)
    cueNodes=filtered.slice(start,start+180).map(c=>{
      const b=document.createElement('button'),tc=document.createElement('span'),text=document.createElement('span')
      tc.className='stamp';tc.textContent=stamp(c)
      text.textContent=c.text
      b.className='cue';b.append(tc,text)
      b.onclick=()=>jump(c.start+offset)
      list.append(b)
      return {b,c}
    })
    if(start+180<filtered.length)more(false)
  }
  function search(){
    const term=$('query').value.trim().toLowerCase()
    filtered=term?cues.filter(c=>c.text.toLowerCase().includes(term)):cues
    currentIndex=-1
    renderList()
    $('list').scrollTop=0
    sync()
  }
  function highlight(live){
    const c=live.at(-1)
    if(c && $('follow').checked && !$('query').value && currentIndex!==c.index){
      currentIndex=c.index
      if(c.index<pageStart||c.index>=pageStart+cueNodes.length)renderList(c.index)
      const selected=cueNodes[c.index-pageStart]?.b,list=$('list')
      if(selected){
        const item=selected.getBoundingClientRect(),bounds=list.getBoundingClientRect()
        if(item.bottom>bounds.bottom-12||item.top<bounds.top+3)
          list.scrollTop+=item.top-bounds.top-list.clientHeight*.32
      }
    }
    const changed=highlighted.length!==live.length||live.some((a,i)=>highlighted[i]!==a)
    if(!changed)return
    highlighted=live
    const active=new Set(live)
    for(const {b,c} of cueNodes) {
      b.classList.toggle('current',active.has(c))
      if(active.has(c)) b.setAttribute('aria-current','true')
      else b.removeAttribute('aria-current')
    }
  }
  function markers(){
    const bar=$('markers'),total=duration()
    bar.replaceChildren()
    if(!total)return
    let last=-2
    for(const c of cues){
      const x=100*(c.start+offset)/total
      if(x<0||x>100||x-last<.7)continue
      const tick=document.createElement('i')
      tick.style.left=x+'%';bar.append(tick);last=x
    }
  }
  function updateOffset(){
    $('offset').value=String(offset)
    $('offset').style.setProperty('--pos',(50+offset/200)+'%')
    $('value').textContent=(offset>0?'+':offset<0?'−':'')+(Math.abs(offset)/1000).toFixed(2)+' '+t('seconds')
    $('offset').setAttribute('aria-valuetext',$('value').textContent)
    for (const {b,c} of cueNodes)b.firstChild.textContent=stamp(c)
    markers()
    controls()
    sync()
  }
  function adjust(value){
    offset=Math.max(-10000,Math.min(10000,value))
    dirty=!ext&&!subsSample&&offset!==pairedOffset
    say('');updateOffset()
  }
  function place(){
    if(!ext)return
    const box=video?.getBoundingClientRect()
    const hide=!box||!box.width||!box.height||box.bottom<0||box.top>innerHeight||!visible||!cues.length
    caption.hidden=hide
    if(hide)return
    const size=Math.min(40,Math.max(12,box.width*.03))
    const css='inset:auto;left:'+box.left+'px;top:'+box.top+'px;width:'+box.width+'px;height:'+box.height+'px;font-size:'+size+'px;padding:0 4px '+Math.min(74,box.height*.14)+'px'
    if(caption.dataset.pos!==css){caption.style.cssText=css;caption.dataset.pos=css}
  }
  function sync(){
    const now=ms(),time=now-offset,total=duration()
    const live=video?core.active(cues,time):[]
    const text=visible?live.slice(-4).map(c=>c.text).join('\n'):''
    if(line.textContent!==text)line.textContent=text
    if(!seeking){
      $('seek').disabled=!total
      $('seek').max=String(total||1)
      $('seek').value=String(now)
      $('seek').style.setProperty('--pos',(total?now/total*100:0)+'%')
      $('seek').setAttribute('aria-valuetext',clock(now))
    }
    $('time').textContent=clock(now)
    $('length').textContent=total?clock(total):'—'
    $('prev').disabled=!video||core.neighbor(cues,time,-1)===undefined
    $('next').disabled=!video||core.neighbor(cues,time,1)===undefined
    highlight(live)
    place()
  }
  let lastTime=-1,lastDur=-1,previousCheck=0
  function tick(now){
    if(closed)return
    if(ext && (!host.isConnected||!chrome.runtime?.id)){cleanUp();return}
    if(ext && video && (!video.isConnected||(source&&source!==(video.currentSrc||video.src)))){
      scan(true);sync()
    }
    if(ext && video && !source)source=video.currentSrc||video.src
    const total=duration()
    if(lastDur!==total){lastDur=total;markers()}
    const stateChanged=video && playing===video.paused
    if(ms()!==lastTime||stateChanged||previousCheck!==total){
      if(stateChanged)controls()
      lastTime=ms();previousCheck=total;sync()
    }else if(ext)place()
    frame=requestAnimationFrame(tick)
  }
  function jump(value){
    if(!video)return say('pick')
    if(value>duration()||!duration())return say('seekError')
    try{video.currentTime=Math.max(0,value)/1000;say('');sync()}
    catch{say('seekError')}
  }
  function navigate(dir){
    const value=core.neighbor(cues,ms()-offset,dir)
    if(value!==undefined)jump(value+offset)
  }
  function confirmDiscard(){return !dirty||confirm(t('discard'))}
  function replace(data,name,isSample=false){
    cues=data;currentName=name;subsSample=isSample
    dirty=false;visible=true;pairedOffset=offset=0
    $('query').value='';$('follow').checked=true
    say('');displayName();search();updateOffset()
  }
  async function loadSubs(file){
    if(!file)return
    const job=++generation
    say('reading')
    try{
      if(file.size>core.limit)throw Error('size')
      const data=core.parse(await file.arrayBuffer(),file.name)
      if(job!==generation)return
      if(confirmDiscard())replace(data,file.name)
      else say('')
    }catch(e){if(job===generation)say(t(e.message)?e.message:'read')}
  }
  function changeFilm(url,name){
    video.pause()
    if(objectURL)URL.revokeObjectURL(objectURL)
    sample=!url;objectURL=url
    $('film').textContent=sample?t('film'):name
    $('film').title=name
    $('sample').hidden=!sample
    video.src=url||film.url
    video.muted=sample
    video.currentTime=sample?12.4:0
    say('');controls();sync()
  }
  function sampleCues(){
    return core.parse(new TextEncoder().encode(film.sample[lang]),'Harbor.vtt')
  }
  function demo(){
    if(!confirmDiscard())return
    generation++;mediaGeneration++
    changeFilm('','')
    replace(sampleCues(),'Harbor.vtt',true)
  }
  function openFilm(file){
    if(!file)return
    const job=++mediaGeneration
    const url=URL.createObjectURL(file),test=document.createElement('video')
    say('reading')
    test.onloadeddata=()=>{
      if(mediaGeneration!==job){URL.revokeObjectURL(url);return}
      if(!test.videoWidth){test.onerror();return}
      changeFilm(url,file.name)
      if(subsSample)replace([],'')
    }
    test.onerror=()=>{URL.revokeObjectURL(url);if(mediaGeneration===job)say('badfilm')}
    test.preload='auto';test.src=url
  }
  function save(){
    try{
      const format=currentName.split('.').pop().toLowerCase()
      const result=core.save(cues,offset,format)
      if(cues[0].start+offset<0&&!confirm(t('clip')))return
      const url=URL.createObjectURL(new Blob([result.data],{type:'text/plain;charset=utf-8'}))
      const a=document.createElement('a')
      a.href=url;a.download=currentName.slice(0,-4)+'.timed.'+format
      a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
      dirty=false;pairedOffset=offset;say('done')
    }catch(e){say(t(e.message)?e.message:'read')}
  }
  const on=(id,fn)=>$(id).onclick=fn
  function choose(button,input,callback){
    on(button,()=>$(input).click())
    $(input).onchange=e=>{const f=e.target.files[0];e.target.value='';callback(f)}
  }
  on('en',()=>setLanguage('en',true));on('zh',()=>setLanguage('zh-CN',true))
  on('play',async()=>{
    if(!video)return
    try{if(video.paused)await video.play();else video.pause();controls();sync()}
    catch{say('blocked')}
  })
  on('prev',()=>navigate(-1));on('next',()=>navigate(1))
  on('earlier',()=>adjust(offset-100));on('later',()=>adjust(offset+100))
  on('reset',()=>{if(confirmDiscard())adjust(0)})
  $('offset').oninput=e=>adjust(Number(e.target.value))
  $('seek').oninput=e=>{seeking=true;jump(Number(e.target.value))}
  $('seek').onchange=$('seek').onblur=()=>{seeking=false;sync()}
  on('toggle',()=>{visible=!visible;controls();sync()})
  on('remove',()=>{if(confirmDiscard()){generation++;replace([],'')}})
  $('query').oninput=search
  $('follow').onchange=()=>{currentIndex=-1;sync()}
  choose('load','subs',loadSubs)
  let preference
  if(ext){
    host.style.cssText='all:initial!important;pointer-events:none!important;position:fixed!important;inset:0!important;z-index:2147483647!important;display:block!important'
    root.append(style,caption,ui)
    globalThis.LXCicada={resume(){
      if(!host.isConnected){cleanUp();return false}
      ui.classList.remove('fold')
      scan();$('videos').focus()
      return true
    }}
    on('move',()=>ui.classList.toggle('left'))
    on('min',()=>{ui.classList.add('fold');$('restore').focus()})
    on('restore',()=>{ui.classList.remove('fold');$('min').focus()})
    on('close',cleanUp)
    on('refresh',()=>scan())
    $('videos').onchange=e=>{
      const v=candidates[e.target.selectedIndex-1]
      if(v&&!v.isConnected){scan(true);return}
      video=v||null;source=video?.currentSrc||video?.src||''
      currentIndex=-1
      say(video?'':'pick');controls();markers();sync()
    }
    try{
      chrome.storage.onChanged.addListener(changed)
      preference=(await chrome.storage.local.get('lang')).lang
    }catch{}
    scan()
    window.addEventListener('pagehide',cleanUp,{once:true,signal:abort.signal})
  }else{
    document.head.append(style)
    root.append(ui)
    video=ui.querySelector('video')
    on('guide',()=>ui.querySelector('dialog').showModal())
    on('ok',()=>ui.querySelector('dialog').close())
    on('demo',demo);on('save',save)
    on('volume',()=>{video.muted=!video.muted;controls()})
    on('full',async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await $('player').requestFullscreen()}
      catch{say('unavailable')}
    })
    video.onclick=()=>$('play').click()
    video.onerror=()=>say('badfilm')
    choose('open','media',openFilm)
    try{preference=localStorage.getItem(key)}catch{}
    window.addEventListener('storage',e=>{if(e.key===key)setLanguage(e.newValue)})
    window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
    demo()
  }
  setLanguage(preference)
  if(ext)document.documentElement.append(host)
  frame=requestAnimationFrame(tick)
})()
